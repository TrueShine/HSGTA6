"""Clip real source geometries to Hwasun-eup and prepare a metric game map."""
import collections
import heapq
import json
import math
from pathlib import Path
import random
import shapely as geo
from shapely.geometry import shape, LineString, Polygon, Point
from shapely.affinity import affine_transform

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / '.cache'
OUT = ROOT / 'public/data'
ORIGIN = (126.98, 35.06)
SCALE = (91222., 110941.)
WIDE = {'광덕로','중앙로','충의로','대교로','서양로','오성로','쌍충로','칠충로','자치샘로'}
ROADS = {'trunk':5,'primary':4,'secondary':4,'tertiary':3,'unclassified':2,
         'residential':2,'living_street':2,'track':1,'service':1,'pedestrian':0,
         'footway':0,'cycleway':0,'steps':0,'path':0}
LAND = {'wood':'forest','forest':'forest','scrub':'brush','grassland':'grass','meadow':'grass',
        'heath':'brush','water':'lake','residential':'urban','commercial':'urban',
        'retail':'urban','industrial':'works','grass':'grass','farmland':'farm','orchard':'farm',
        'school':'campus','university':'campus','hospital':'campus','cemetery':'grass',
        'park':'park','parking':'lot','pitch':'pitch','playground':'park','flowerbed':'park',
        'railway':'works','sports_centre':'campus','construction':'works','golf_course':'park'}


def read(p):
    return json.loads((CACHE / p).read_text())


def xy(latlon):
    return (round((latlon[0]-ORIGIN[0])*SCALE[0], 1), round((ORIGIN[1]-latlon[1])*SCALE[1], 1))


def project(obj):
    sx, sz = SCALE
    return affine_transform(obj, [sx,0,0,-sz,-sx*ORIGIN[0],sz*ORIGIN[1]])


def flat(coords, close=False):
    out = []
    for x, z in coords:
        p = [round(x,1), round(z,1)]
        if out[-2:] != p:
            out.extend(int(v) if v == int(v) else v for v in p)
    if close and out[:2] == out[-2:]:
        out = out[:-2]
    return out


def parts(g, kind):
    if g.is_empty:
        return
    if g.geom_type == kind:
        yield g
    elif hasattr(g,'geoms'):
        for part in g.geoms:
            yield from parts(part, kind)


def road_schema(tags, center):
    highway = tags['highway']
    kind = ROADS[highway.removesuffix('_link')]
    name = tags.get('name','')
    link = highway.endswith('_link')
    circle = tags.get('junction') in ('roundabout','circular')
    one = tags.get('oneway') in ('yes','1','-1') or circle
    bridge = tags.get('bridge','no') != 'no'
    tunnel = tags.get('tunnel','no') != 'no'
    flag = int(one) + 2*bridge + 4*tunnel + 8*circle + 16*link
    urban = -2300 < center.x < 2200 and -1100 < center.y < 1100
    lanes = 1 if kind < 2 or one or link else 2
    if (kind >= 4 or (kind == 3 and urban and name in WIDE)) and not (link or circle):
        lanes = 2 if one else 4
    if kind == 3 and (not name or name in ('진각로', '안양산로')):
        lanes = 1 if one else 2
    if tags.get('lanes','').isdigit():
        lanes = max(1,min(6,int(tags['lanes'])))
    if kind == 0:
        width = 2.1 if highway != 'pedestrian' else 3.6
    elif kind == 1:
        width = 3.7 if highway == 'track' else 4.35 if tags.get('service') != 'parking_aisle' else 3.5
    elif kind == 2:
        width = 4.2 if one else (6.8 if name else 5.65)
    else:
        width = lanes*(3.55 if kind == 5 else 3.32)+(.9 if kind >= 4 else .55)
        if lanes == 1:
            width = 5.1 if one else 5.8
    try:
        width = float(tags.get('width',width))
    except ValueError:
        pass
    return [name,kind,round(max(1.5,min(24,width)),1),lanes,flag]


def date_and_area():
    f = read('eup.geojson')
    area = project(shape(f['geometry'])).geoms[0]
    assert len(shape(f['geometry']).geoms)==1 and not area.interiors
    assert area.is_valid and 68e6 < area.area < 71e6
    geo.prepare(area)
    return f['properties'], area


def streets(osm,area):
    roads, land, rivers, rail, points = [], [], [], [], []
    for osm_id, tags, coords in osm['ways']:
        if 'building' in tags:
            continue
        path = LineString([xy(q) for q in coords])
        if not area.intersects(path) and not path.is_ring:
            continue
        if tags.get('highway','').removesuffix('_link') in ROADS and tags.get('area')!='yes':
            schema = road_schema(tags,path.centroid)
            for seg in parts(area.intersection(path),'LineString'):
                if seg.length < .3:
                    continue
                if tags.get('oneway')=='-1':
                    seg=seg.reverse()
                roads.append([*schema,flat(seg.coords)])
        elif tags.get('railway') == 'rail' or (tags.get('railway')=='disused' and tags.get('name')=='화순선'):
            for seg in parts(area.intersection(path),'LineString'):
                row=[int('tunnel' in tags),flat(seg.coords)]
                if tags.get('railway')=='disused':
                    row.append('disused')
                rail.append(row)
        elif tags.get('waterway') in ('stream','river','canal') and 'tunnel' not in tags:
            name=tags.get('name','')
            width = 29 if name=='화순천' else (14 if name=='만연천' else 5)
            for seg in parts(area.intersection(path),'LineString'):
                rivers.append([name,width,flat(seg.coords)])
        elif len(coords)>3 and coords[0]==coords[-1]:
            key = next((LAND[tags[k]] for k in ('natural','leisure','amenity','landuse')
                        if tags.get(k) in LAND),None)
            if key is None:
                continue
            poly = geo.make_valid(Polygon(path))
            for plot in parts(area.intersection(poly),'Polygon'):
                if plot.area>15:
                    land.append([key,flat(plot.simplify(.35).exterior.coords,True)])
    for osm_id, tags, lon, lat in osm['points']:
        p = xy((lon,lat))
        if not area.contains(Point(p)):
            continue
        name = tags.get('name','')
        key = None
        if tags.get('highway') in ('crossing','traffic_signals'):
            key = 'cross' if tags['highway']=='crossing' else 'signal'
        elif tags.get('place')=='village' and name.endswith('리'):
            key='ri'
        elif tags.get('natural')=='peak' and name:
            key='peak'
        elif tags.get('railway')=='station':
            key='station'
        elif name and tags.get('amenity') in ('library','townhall','school','police','hospital','post_office'):
            key='civic'
        elif name and tags.get('amenity')=='fuel':
            key='fuel'
        if key:
            points.append([key,name,*p])
    # BIS 220/228 turn past 도웅리2구 on the narrow frontage road north
    # of the divided highway. Keep its existing OSM path and bridge geometry.
    # Only the part that serves the bus is a routable local road for buses.
    entry=(-3107.8,983.7)
    links={frozenset(pair) for pair in [
        (entry,(-3109.8,994.5)),((-3109.8,994.5),(-3112.5,1009.1)),
        ((-3112.5,1009.1),(-3115.4,1023.9)),((-2747,958.9),(-2729.3,963.1)),
        ((-2729.3,963.1),(-2676.5,968.7))]}
    tails=[]
    for r in roads:
        if r[1]!=1:
            continue
        path=list(zip(r[-1][::2],r[-1][1::2]))
        if path[0]==(-2747,958.9) and entry in path:
            i=path.index(entry)*2
            tails.append([*r[:-1],r[-1][i:]])
            r[-1]=r[-1][:i+2]
        elif frozenset([path[0],path[-1]]) not in links:
            continue
        r[1:4]=[2,5.5,2]
    roads.extend(tails)
    return roads, land, rivers, rail, points


def structures(area, roads):
    enriched = (CACHE / 'buildings-enriched.geojson').exists()
    data=read('buildings-enriched.geojson' if enriched else 'buildings.geojson')
    features=data['features']
    if enriched and (CACHE / 'buildings-recent.geojson').exists():
        features.extend(read('buildings-recent.geojson')['features'])
    axes = [LineString(list(zip(r[-1][::2],r[-1][1::2]))) for r in roads if r[1]>=3]
    tree = geo.STRtree(axes)
    # Survey and rooftop outlines can be offset relative to a road centreline.
    # Reserve the carriageway + a small clearance so walls cannot block through lanes.
    rights=[LineString(list(zip(r[-1][::2],r[-1][1::2]))).buffer(
                r[2]/2+(2.64 if r[1]>=3 else 1.18 if r[1]==2 else .65),quad_segs=8)
            for r in roads if r[1]>0]
    right_tree=geo.STRtree(rights)
    road_area=geo.STRtree([LineString(list(zip(r[-1][::2],r[-1][1::2]))).buffer(r[2]*.5,quad_segs=12) for r in roads if r[1]])
    buildings=[]
    for f in features:
        geom = project(shape(f['geometry']))
        if not area.intersects(geom):
            continue
        t=f['properties']
        name=t.get('name','')
        typ=t.get('class') or t.get('subtype') or ''
        if typ=='train_station' and not name:
            name='화순역'
        if name in ('화순 고인돌시장','하니움문화스포츠센터','개미산전망대'):
            typ='civic'
        if typ in ('shelter','roof','parking'):
            continue
        original=geom.intersection(area)
        conflicts=right_tree.query(original,predicate='intersects')
        if len(conflicts):
            original=original.difference(geo.union_all([rights[i] for i in conflicts]))
        for poly in parts(original,'Polygon'):
            p=poly.simplify(.13)
            if p.area<13 or not p.is_valid:
                continue
            ring = flat(geo.orient_polygons(p).exterior.coords,True)
            if len(ring)<6:
                continue
            x,z=p.centroid.coords[0]
            rnd=random.Random(int(x*2371+z*821))
            core=(-2100<x<2170 and -1000<z<880)
            near=axes[tree.nearest(p)].distance(p)
            if typ=='apartments' or '아파트' in name:
                usage='apt'
                levels=rnd.choice([9,12,13,15,15,15,17,18]) if p.area>=300 else 4
                if 366<x<430 and -367<z<-302:
                    levels=24
            elif typ in ('school','university','hospital','medical','public','post_office','civic','train_station','transportation','dormitory','kindergarten'):
                usage='civic'
                levels=4 if p.area>580 else 2
                if '전남대학교병원' in name or '병동부' in name:
                    levels=8
                if name in ('화순시외버스공용정류장','화순군내버스터미널','화순 고인돌시장'):
                    levels=2
                if name=='본관' and -600<z<-420 and 490<x<650:
                    name='화순군청'
            elif typ in ('warehouse','industrial','greenhouse','cowshed') or (p.area>1300 and not name and not core):
                usage='shed'
                levels=1 if p.area<340 else 2
            elif typ in ('commercial','retail','office') or (core and near<20 and p.area>48 and typ not in ('residential','house')):
                usage='shop'
                levels=rnd.choices([1,2,3,4,5],[1,3,5,3,1])[0]
                if p.area>480:
                    levels=max(3,levels)
            else:
                usage='house'
                levels=1 if rnd.random()<(.3 if core else .73) else 2
                if core and p.area>195:
                    levels=rnd.choice([2,3,3,4])
            if typ in ('church','religious'):
                usage='civic';levels=3
            measured=bool(t.get('height') or t.get('num_floors'))
            levels=max(1,min(60,int(t.get('num_floors') or levels)))
            height=t.get('height') or (levels*2.96+.9 if usage=='apt' else levels*3.28+.4)
            if usage=='shed':
                height=max(4.7,height)
            flags=(int(measured)+int(t.get('modeled_footprint',False))*2
                   +4*int(t.get('floor_source') in ('reb-complex-estimate','reb-complex-profile')))
            clearance=round(min(4,p.distance(road_area.geometries[road_area.nearest(p)])),2)
            buildings.append([usage,levels,round(height,1),name,flags,clearance,ring])
    return buildings


# Match BIS stops in sequence to the road graph. Intermediate paths are reconstructed,
# not the original transit provider's route polylines or timetables.
def buses(area, roads):
    adj=collections.defaultdict(list)
    segments=[]
    for idx,(name,kind,width,lanes,flag,path) in enumerate(roads):
        if kind<2:
            continue
        pts=list(zip(path[::2],path[1::2]))
        for a,b in zip(pts,pts[1:]):
            length=math.dist(a,b)
            if length<.05:
                continue
            weight=length*({2:1.82,3:1,4:1,5:1.07}[kind])
            if flag&16:
                weight*=1.1
            adj[a].append((b,weight))
            if not flag&1:
                adj[b].append((a,weight))
            segments.append((a,b,kind,flag,weight))
    shapes=[LineString((a,b)) for a,b,k,flag,w in segments]
    tree=geo.STRtree(shapes)
    def snaps(p):
        choices=[]
        for i in tree.query(p.buffer(60)):
            a,b,k,flag,weight=segments[i]
            s=shapes[i]
            at=s.interpolate(s.project(p))
            d=at.distance(p)+(8 if k==2 else 0)
            choices.append((d,i,at))
        if not choices:
            return None
        _,i,at=min(choices,key=lambda c:c[0])
        a,b,kind,flag,weight=segments[i]
        pt=tuple(round(v,2) for v in at.coords[0])
        if pt not in adj:
            for prev in [a,b]:
                length=math.dist(prev,pt)*weight/math.dist(a,b)
                if prev==a or not flag&1:
                    adj[prev].append((pt,length))
                if prev==b or not flag&1:
                    adj[pt].append((prev,length))
        return pt,at
    def route(a,b,previous=None):
        if a==b:
            return [a]
        order=[(0,a)]
        cost={a:0}
        parent={}
        while order:
            _,p=heapq.heappop(order)
            if p==b:
                seq=[p]
                while p!=a:
                    p=parent[p]
                    seq.append(p)
                return seq[::-1]
            for nxt,w in adj[p]:
                if p==a and previous and nxt==previous:
                    w+=500
                if cost[p]+w<cost.get(nxt,1e20):
                    cost[nxt]=cost[p]+w
                    parent[nxt]=p
                    heapq.heappush(order,(cost[nxt]+math.dist(nxt,b),nxt))
        return []
    stops={}
    lines=[]
    for lid,number,dest,back in [(2009,'1003','화순전남대병원','세하동'),(2008,'228','도웅리1구','동림삼익아파트'),
                                 (807,'220','주도리',''),(857,'220','삼천리',''),(102,'217','사평',''),
                                 (152,'217','광주',''),(501,'200','천암','')]:
        rows=read(f'stops-{lid}.json')['list']
        runs=[[]]
        for r in rows:
            p=Point(xy((r['LONGITUDE'],r['LATITUDE'])))
            if not area.contains(p):
                continue
            sid=str(r['BUSSTOP_ID'])
            snap=snaps(p)
            if not snap:
                continue
            pt,at=snap
            stops[sid]=[r['BUSSTOP_NAME'],p.x,p.y]
            if back and runs[-1] and r['BUSSTOP_NAME']==runs[-1][-1][1] and r['BUSSTOP_NAME'] in ('화순전남대병원','도웅리1구'):
                runs.append([])
            runs[-1].append((sid,r['BUSSTOP_NAME'],pt,at))
        for seq,target in zip(runs,[dest,back]):
            if len(seq)<2:
                continue
            path=[seq[0][2]]
            order=[seq[0][0]]
            def flush():
                if len(order)>1 and len(path)>1 and LineString(path).length>130:
                    lines.append([number,target,order,flat(path)])
            for sid,name,pt,at in seq[1:]:
                part=route(path[-1],pt,path[-2] if len(path)>1 else None)
                # The express skips stops between Gwangdeok-ro and the hospital.
                # Route past the school junction without adding a passenger stop.
                if number=='1003' and (sid=='842' or order[-1]=='843'):
                    via=snaps(Point(1352,551))[0]
                    part=route(path[-1],via)[:-1]+route(via,pt)
                if not part or (len(part)>1 and LineString(part).length>max(850,math.dist(path[-1],pt)*3.5)):
                    flush()
                    path=[pt]
                    order=[sid]
                else:
                    path.extend(part[1:])
                    order.append(sid)
            flush()
    return stops,lines


def add_nanum(buildings, roads, land):
    # 2016, 충의로 8-12. The source inventory has no outline for this church.
    # Approximate the 3-storey, 932 m² hall and include the outside stair in collisions.
    ring=[-171.3,627.2, -155.8,627.2, -155.8,640.3, -150.5,640.3,
          -150.5,645.7, -151.8,647.3, -171.3,647.3]
    polygon=Polygon(list(zip(ring[::2],ring[1::2])))
    clearance=min(polygon.distance(LineString(list(zip(line[::2],line[1::2]))))-width/2
                  for _,kind,width,_,_,line in roads if kind)
    if clearance<.55 or any(polygon.intersects(Polygon(list(zip(row[-1][::2],row[-1][1::2])))) for row in buildings):
        raise ValueError('Recheck the Nanum Church footprint against the updated map')
    buildings.append(['civic',3,14.2,'나눔의교회',16,round(min(4,clearance),2),ring])
    land.append(['urban',[-181,611,-144,611,-144,644,-152,651,-180,660]])


def main():
    props,area=date_and_area()
    osm=read('osm.json')
    roads,land,rivers,rail,points=streets(osm,area)
    buildings=structures(area,roads)
    add_nanum(buildings,roads,land)
    import storefronts
    shops=storefronts.apply(buildings,roads,area,land,rail,rivers,xy,flat)
    stops,lines=buses(area,roads)
    stats={
        'areaKm2':round(area.area/1e6,2),
        'roadKm':round(sum(LineString(list(zip(r[-1][::2],r[-1][1::2]))).length for r in roads if r[1]>0)/1000,1),
        'buildings':len(buildings),
        'withHeightData':sum(b[4]&1 for b in buildings),
        'modeledTowers':sum(bool(b[4]&2) for b in buildings),
        'stops':len(stops),
        'shopBuildings':len(shops),
        'shopRecords':sum(len(items) for _,items in shops.values()),
        'estimatedShops':sum(bool(b[4]&8) for b in buildings),
    }
    data={'name':props['adm_nm'],'code':props['adm_cd2'],'origin':ORIGIN,'scale':SCALE,
          'osmDate':osm['timestamp'],'stats':stats,'boundary':flat(area.exterior.coords,True),
          'roads':roads,'land':land,'rivers':rivers,'rail':rail,'points':points,
          'buildings':buildings,'storefronts':shops,'stops':stops,'lines':lines}
    print(stats)
    print(collections.Counter(z[0] for z in buildings))
    print('Roads',len(roads),'land',len(land),'rivers',len(rivers),'rail',len(rail),'points',len(points))
    for number,dest,ids,path in lines:
        print(number,dest,len(ids),'stops',stops[ids[0]][0],'-',stops[ids[-1]][0],round(LineString(list(zip(path[::2],path[1::2]))).length),'m')
    (OUT/'hwasun.json').write_text(json.dumps(data,separators=(',',':'),ensure_ascii=False))


if __name__=='__main__':
    main()
