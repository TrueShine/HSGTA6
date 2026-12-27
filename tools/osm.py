"""Extract local OSM ways, named nodes and important relations from a Korean .pbf."""
from pathlib import Path
import json
import osmium as osm

CACHE = Path(__file__).resolve().parents[1] / '.cache'
bounds = (126.884, 35.009, 127.036, 35.120)


def local(loc):
    return (loc.valid() and bounds[0] <= loc.lon <= bounds[2]
            and bounds[1] <= loc.lat <= bounds[3])


def main():
    src = CACHE / 'korea.osm.pbf'
    data = {'timestamp': osm.io.Reader(str(src)).header().get('osmosis_replication_timestamp'),
            'points': [], 'ways': [], 'relations': []}
    ways = set()
    fp = osm.FileProcessor(str(src)).with_locations('sparse_mem_array')
    fp = fp.with_filter(osm.filter.EmptyTagFilter())
    for item in fp:
        if item.is_node():
            if local(item.location):
                data['points'].append([item.id, dict(item.tags), item.location.lon, item.location.lat])
        elif item.is_way():
            nodes = item.nodes
            if len(nodes) < 2 or not (local(nodes[0].location) or local(nodes[-1].location)
                                      or (len(nodes) > 2 and local(nodes[len(nodes)//2].location))):
                continue
            pts = [[n.lon, n.lat] for n in nodes if n.location.valid()]
            if len(pts) > 1:
                data['ways'].append([item.id, dict(item.tags), pts])
                ways.add(item.id)
        elif item.is_relation() and item.tags.get('type') in ('route', 'multipolygon'):
            parts = [(m.ref, m.role) for m in item.members if m.type == 'w' and m.ref in ways]
            if parts:
                data['relations'].append([item.id, dict(item.tags), parts])
    print(data['timestamp'], 'nodes', len(data['points']), 'ways', len(ways), 'relations', len(data['relations']))
    (CACHE / 'osm.json').write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')))


if __name__ == '__main__':
    main()
