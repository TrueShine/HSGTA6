"""Check the generated game polygons and the actual, full-width road surfaces."""
import json
from collections import Counter
from pathlib import Path
from shapely.geometry import Polygon, LineString, Point
from shapely import STRtree, make_valid

ROOT = Path(__file__).resolve().parents[1]
data = json.loads((ROOT/'public/data/hwasun.json').read_text())


def pairs(coords):
    return list(zip(coords[::2],coords[1::2]))


def check():
    bounds=Polygon(pairs(data['boundary'])).buffer(.17)
    buildings=[Polygon(pairs(b[-1])) for b in data['buildings']]
    invalid=[i for i,b in enumerate(buildings) if not b.is_valid]
    bad_b=[i for i,b in enumerate(buildings) if not bounds.covers(b)]
    print('Building footprints',len(buildings),'invalid',len(invalid),'outside boundary',len(bad_b))
    tree=STRtree(buildings)
    conflicts=Counter()
    road_count=0
    examples=[]
    outside=0
    for index,(name,kind,width,lanes,flags,path) in enumerate(data['roads']):
        center=LineString(pairs(path))
        if not bounds.covers(center):
            outside+=1
        if not kind:
            continue
        road_count+=1
        surface=center.buffer(width/2,quad_segs=16)
        for i in tree.query(surface,predicate='intersects'):
            overlap=surface.intersection(make_valid(buildings[i])).area
            if overlap>.001:
                conflicts[kind]+=1
                if len(examples)<10:
                    examples.append((index,name,kind,int(i),round(overlap,3)))
    print('Motor road ways',road_count,'outside',outside,'overlaps by kind',dict(conflicts),examples)
    bad_stops=[n for n,x,z in data['stops'].values() if not bounds.covers(Point(x,z))]
    bad_routes=[target for _,target,_,path in data['lines'] if not bounds.covers(LineString(pairs(path)))]
    print('Bus stops outside',bad_stops,'routes outside',bad_routes)
    assert not any([invalid,bad_b,outside,conflicts,bad_stops,bad_routes]),'Geometry validation failed'


if __name__=='__main__':
    check()
