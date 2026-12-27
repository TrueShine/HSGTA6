"""Cache sources for the Hwasun-eup game map. Run from the repository root."""
import argparse
import json
import os
from pathlib import Path
from urllib.request import Request, urlopen
from shutil import copyfileobj

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / '.cache'
CACHE.mkdir(exist_ok=True)
ADM = 'https://raw.githubusercontent.com/vuski/admdongkor/master/ver20261001/HangJeongDong_ver20261001.geojson'
OSM = 'https://download.geofabrik.de/asia/south-korea-latest.osm.pbf'
BIS = 'https://bis.hwasun.go.kr/busmap/lineDetailStationList'
LINES = [2009, 2008, 807, 857, 102, 152, 501]


def fetch(name, url, data=None, refresh=False):
    dest = CACHE / name
    if not dest.exists() or refresh:
        print('Retrieving', name, flush=True)
        req = Request(url, data=data, headers={'User-Agent': 'HwasunDrive/1.0 (+https://github.com/TrueShine/HSGTA6)'})
        with urlopen(req, timeout=120) as source, dest.with_suffix('.part').open('wb') as out:
            copyfileobj(source, out)
        os.replace(out.name, dest)
    return dest


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--refresh', action='store_true', help='Replace cached raw downloads')
    args = parser.parse_args()
    adm = fetch('adm.geojson', ADM, refresh=args.refresh)
    area, = [f for f in json.loads(adm.read_text())['features']
             if f['properties']['adm_nm'].endswith('화순군 화순읍')]
    (CACHE / 'eup.geojson').write_text(json.dumps(area, ensure_ascii=False))
    print(area['properties'])
    for line in LINES:
        fetch(f'stops-{line}.json', BIS, f'LINE_ID={line}'.encode(), args.refresh)
    fetch('korea.osm.pbf', OSM, refresh=args.refresh)


if __name__ == '__main__':
    main()
