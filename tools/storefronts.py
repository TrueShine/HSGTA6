"""Associate public-facing shop signs with Hwasun-eup building footprints."""
import csv
import io
import re
import zipfile
from collections import defaultdict
from pathlib import Path

import shapely as geom
from shapely.geometry import LineString, Point, Polygon

# SEMAS 상가(상권)정보 2026-09-30, https://www.data.go.kr/data/15083033/fileData.do
CACHE = Path(__file__).resolve().parents[1] / '.cache'
URL = 'https://www.data.go.kr/cmm/cmm/fileDownload.do?atchFileId=FILE_000000007751774&fileDetailSn=1'
REGION = '_전남광주_202609.csv'
EXCLUDE = re.compile(r'유흥|방문판매|전자상거래|통신판매|출장|대행|사무지원|다단계|무도장')
# A frontage is inferred only in the central business district, along a named street.
FRONTAGES = {'광덕로','중앙로','자치샘로','대교로','칠충로','만연로','쌍충로','화순로','진각로','시장길','동헌길','충의로'}


def read_stores(area, xy):
    groups = defaultdict(list)
    with zipfile.ZipFile(CACHE / 'stores.zip') as z:
        member, = [f for f in z.namelist() if f.endswith(REGION)]
        with z.open(member) as stream:
            for row in csv.DictReader(io.TextIOWrapper(stream, encoding='utf-8-sig')):
                if row['시군구명'] != '화순군' or row['행정동명'] != '화순읍':
                    continue
                if row['상권업종대분류코드'] not in ('G2','I2','S2','L1','Q1','P1','R1'):
                    continue
                category = row['상권업종소분류명']
                name = re.sub(r'^주식회사|^\(주\)|^㈜', '', row['상호명'].strip())
                if EXCLUDE.search(category) or len(name) > 18 or not name or any(x in name for x in '*○@<>'):
                    continue
                floor = row['층정보']
                if floor and (not floor.isdigit() or not 1 <= int(floor) <= 6):
                    continue
                x, z = xy((float(row['경도']), float(row['위도'])))
                if not area.contains(Point(x,z)):
                    continue
                address = row['도로명주소'].split('화순읍 ')[-1].strip()
                if not re.fullmatch(r'[가-힣0-9·.]+ [0-9]+(?:-[0-9]+)?', address):
                    continue
                # No original IDs, apartment/unit numbers or contact information are exported.
                groups[x,z,address].append((name, category, int(floor or 1)))
    return groups


def label_set(rows):
    def prefer(item):
        name, cat, floor = item
        rank = 0 if cat in ('편의점','약국','치킨','카페','슈퍼마켓','백반/한정식','빵/도넛') else 1
        return floor,rank,len(name),name
    rows = sorted(set(rows), key=prefer)
    return [r for r in rows if r[2]==1][:3]+[r for r in rows if r[2]>1][:2]


def apply(buildings, roads, area, land, rails, rivers, xy, flat):
    groups = read_stores(area,xy)
    def coords(path):
        return list(zip(path[::2],path[1::2]))
    bodies = [Polygon(coords(b[-1])) for b in buildings]
    by_building = geom.STRtree(bodies)
    named = defaultdict(list)
    blocked = [p.buffer(.47) for p in bodies]
    avoid = []
    for name,k,width,_,_,points in roads:
        line = LineString(coords(points))
        if name and k>=2:
            named[name].append((line,width))
        blocked.append(line.buffer(width/2 + (2.72 if k>=3 else 1.22 if k==2 else .73)))
        if k>0:
            avoid.append(line.buffer(width/2))
    blocked += [Polygon(coords(r)).buffer(.4) for t,r in land if t in ('lake','lot','pitch','park')]
    blocked += [LineString(coords(r)).buffer(4) for tunnel,r,*_ in rails if not tunnel]
    blocked += [LineString(coords(r)).buffer(w/2+2) for _,w,r in rivers]
    blocked_tree = geom.STRtree(blocked)
    road_tree = geom.STRtree(avoid)
    extra = []
    assigned = {}
    unresolved = []
    # A shop point on or next to a mapped footprint is much stronger evidence than
    # a parcel centroid at a mall or apartment complex. Never relabel a tower.
    for (x,z,address),rows in sorted(groups.items()):
        p=Point(x,z)
        i=int(by_building.nearest(p))
        d=bodies[i].distance(p)
        if d<=2.15:
            if buildings[i][0] not in ('house','shop') or bodies[i].area<25:
                continue
            if i not in assigned or d<assigned[i][0]:
                assigned[i]=(d,address,label_set(rows))
        else:
            unresolved.append((x,z,address,d,rows))

    # Some roofprints are absent from the remote-sensing survey. Shape a modest
    # estimated frontage around the commercial address and clip it to vacant land.
    for x,z,address,d,rows in unresolved:
        street=address.split(' ')[0]
        if street not in FRONTAGES or d<4.7 or not (-1850<x<1880 and -960<z<970):
            continue
        if len(rows)<2 and street!='광덕로':
            continue
        p=Point(x,z)
        if not named[street]:
            continue
        axis,width=min(named[street],key=lambda v:v[0].distance(p))
        gap=axis.distance(p)-width*.5
        if gap<5.0 or gap>21:
            continue
        t=axis.project(p)
        a,b=axis.interpolate(max(0,t-1)),axis.interpolate(t+1)
        length=a.distance(b)
        if length<.02:
            continue
        dx,dz=(b.x-a.x)/length,(b.y-a.y)/length
        half=min(9.0,5.35+len(rows)*.63)
        depth=min(7.9,gap-1.65)
        poly=Polygon([(x+dx*u-dz*v,z+dz*u+dx*v)
                      for u,v in [(-half,-depth),(half,-depth),(half,depth),(-half,depth)]])
        obstacles=[blocked[k] for k in blocked_tree.query(poly,predicate='intersects')]
        obstacles += [g for g in extra if poly.intersects(g)]
        if obstacles:
            poly=poly.difference(geom.union_all(obstacles))
        if poly.geom_type!='Polygon' or poly.interiors or not poly.contains(p) or poly.area<41:
            continue
        if not area.covers(poly) or poly.minimum_clearance<.05:
            continue
        shape=geom.orient_polygons(poly.simplify(.15))
        ring=flat(shape.exterior.coords,True)
        rounded=Polygon(coords(ring))
        if not rounded.is_valid or len(ring)>38:
            continue
        i=len(buildings)
        clearance=round(min(4,rounded.distance(avoid[road_tree.nearest(rounded)])),2)
        if clearance<.56:
            continue
        floors=max(2 if len(rows)<4 else 3, max(r[2] for r in rows))
        buildings.append(['shop',floors,round(3.28*floors+.4,1),'',8,clearance,ring])
        extra.append(rounded.buffer(.55))
        assigned[i]=(0,address,label_set(rows))
    shops={}
    for i,(_,address,items) in sorted(assigned.items()):
        b=buildings[i]
        b[0]='shop'
        if not b[4]&1:
            b[1]=max(b[1],max(row[2] for row in items))
            b[2]=round(b[1]*3.28+.4,1)
        shops[i]=[address,[item for item in items if item[2]<=b[1]]]
    return shops


if __name__=='__main__':
    from sources import fetch
    print(fetch('stores.zip',URL))
