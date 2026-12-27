#!/usr/bin/env python3
"""Match Korean Real Estate Board tower records to Hwasun-eup Overture buildings."""
from collections import Counter, defaultdict
import csv
import json
from pathlib import Path
import re
from urllib.request import urlopen

from shapely import affinity
from shapely.geometry import LineString, Polygon, shape

CACHE = Path(__file__).resolve().parents[2] / ".cache"
# Audited OSM residential area or apartment building → REB street address.
# Street addresses are unique within the Hwasun-eup subset of the 2026-08-31 export.
ADDRESSES = {
    475610592: "진각로 181-19",    # 공간빌리지
    484650813: "광덕로 156",       # 청전
    484650814: "광덕로 170",       # 부영1
    484650815: "광덕로 180",       # 부영3
    484650816: "광덕로 155",       # 부영2
    484650817: "광덕로 165",       # 유창허니문2
    484650818: "광덕로 215",       # 부영6
    484653050: "광덕로 203",       # 금호타운
    484653051: "광덕로 202",       # 부영5
    484653052: "진각로 181-20",    # 서라2
    484653053: "칠충로 83-11",     # 한국하이빌 / 한국아델리움
    484653054: "매화동길 16-1",    # 동신
    484653055: "오성로 558",       # 서라3
    484653056: "칠충로 23",        # 청미래
    484653058: "칠충로 53",        # 대광1
    484653059: "칠충로 44",        # 대광2
    484653062: "쌍충로 14",        # 산이고운
    486546092: "한고을길 12",      # 흥용한고을
    490453626: "광덕로 139",       # 미륭타운
    490517518: "오성로 468",       # 오성2
    490517519: "오성로 463",       # 오성그린
    490517520: "칠충로 61-28",     # 대성베르힐
    537901434: "대리길 41",        # 광신프로그레스
    645297190: "쌍충로 13-20",     # 한양립스
    848312296: "교동길 49",        # 한국아델리움더숲
    848312316: "칠충로 141-7",     # 힐스테이트
    848323925: "오성로 485",       # 삼일파라뷰
    891421628: "알메로 86",        # 서라4
    1338748399: "충의로 85-2",     # 대행주택
    1471084311: "대교로 18",       # 유창허니문1
    1471531226: "칠충로 147-2",    # 부국주택
    1508011232: "진각로 175-15",   # 썬앤문
    1531151201: "진각로 173",      # 신라베스트빌
    1531600812: "진각로 175-6",    # 고려하이츠
    1531600820: "진각로 175-16",   # 라온빌리지
    1531600835: "진각로 185",      # 공간빌라
    1560545421: "유천길 25-2",     # 세종만연가
    1560545422: "유천길 25-4",
    1560545423: "유천길 25-3",
}
# Newly built sites missing individual towers in Overture. East/north offsets
# in metres relative to the OSM parcel centre. These are deliberately modeled.
RECENT = {
    477505820: ("쌍충로 52", [(-28, 22, 0), (-17, -18, 0), (27, -9, 8)]),
    848312314: ("시장길 13", [(-33, -16, -7), (16, -41, -7), (11, 34, -7)]),
}


def csv_rows(name, attachment):
    path = CACHE / f"reb-{name}.csv"
    if not path.exists():
        url = f"https://www.data.go.kr/cmm/cmm/fileDownload.do?atchFileId=FILE_{attachment}&fileDetailSn=1"
        with urlopen(url, timeout=90) as response:
            raw = response.read()
        if not raw.startswith("단지고유번호,".encode("cp949")):
            raise RuntimeError("The REB public CSV address has changed. See tools/buildings/README.md.")
        path.write_bytes(raw)
    with path.open(encoding="cp949", newline="") as source:
        yield from csv.DictReader(source)


def registry():
    addresses = {row["단지고유번호"].strip(): row["도로명주소"]
                 for row in csv_rows("complexes", "000000007644006") if "화순군 화순읍" in row["주소"]}
    floors = defaultdict(dict)
    for row in csv_rows("towers", "000000007644010"):
        address = addresses.get(row["단지고유번호"].strip())
        if not address:
            continue
        label = row["동명_공시가격"].removeprefix("제").removesuffix("동")
        floors[address][label] = int(row["지상층수"])
    return floors


def assign_floors(buildings, levels, area_id):
    """Keep exact identifiers distinct from anonymous towers in the same complex."""
    ranked = sorted(buildings, key=lambda item: (item[0].centroid.y, item[0].centroid.x))
    uniform = len(set(levels.values())) == 1
    if not levels or (len(ranked) != len(levels) and not uniform):
        raise ValueError(f"Review tower count for OSM way {area_id}")
    remaining = levels.copy()
    anonymous = []
    for _, props in ranked:
        label = re.search(r"(\d+)(?:동)?$", props.get("name", ""))
        number = label.group(1) if label else None
        if area_id == 490453626 and number:  # 미륭타운 101–103 = REB 1–3
            number = str(int(number) - 100)
        if number in levels:
            if number not in remaining:
                raise ValueError(f"Duplicate tower {number} for OSM way {area_id}")
            props.update(num_floors=remaining.pop(number), floor_source="reb-tower")
        elif uniform:
            props.update(num_floors=next(iter(levels.values())), floor_source="reb-uniform")
        else:
            anonymous.append(props)
    # Preserve the published mix of heights after matching all known tower IDs.
    if not uniform:
        for props, number in zip(anonymous, sorted(remaining), strict=True):
            props.update(num_floors=remaining[number], floor_source="reb-complex-estimate")


def new_towers(site, name, offsets, levels):
    base = Polygon([(-15, -9), (-3, -9), (-3, -7), (3, -7), (3, -9), (15, -9),
                    (15, 7), (6, 7), (6, 11), (-6, 11), (-6, 7), (-15, 7)])
    centre = site.centroid
    for (east, north, angle), key in zip(offsets, sorted(levels), strict=True):
        local = affinity.translate(affinity.rotate(base, angle, origin=(0, 0)), east, north)
        geom = affinity.translate(affinity.scale(local, 1 / 91200, 1 / 110940, origin=(0, 0)),
                                  centre.x, centre.y)
        if not site.contains(geom):
            raise ValueError(f"Check updated layout of {name}")
        yield {"type": "Feature", "geometry": geom.__geo_interface__,
               "properties": {"class": "apartments", "subtype": "residential", "name": name,
                              "num_floors": levels[key], "modeled_footprint": True,
                              "floor_source": "reb-complex-profile"}}


def main():
    raw = json.loads((CACHE / "buildings.geojson").read_text(encoding="utf-8"))
    osm = json.loads((CACHE / "osm.json").read_text(encoding="utf-8"))
    levels = registry()
    sites = {i: (Polygon(coords), tags["name"]) for i, tags, coords in osm["ways"]
             if i in ADDRESSES or i in RECENT}
    footprints = [(shape(f["geometry"]), f["properties"]) for f in raw["features"]]
    apartments = [(g, p) for g, p in footprints if p.get("class") == "apartments"]
    for way_id, address in ADDRESSES.items():
        zone, _ = sites[way_id]
        members = [(g, p) for g, p in apartments if zone.covers(g.representative_point())]
        if not members or not levels[address] or any("floor_source" in p for _, p in members):
            raise ValueError(f"Review OSM area or apartment match for {address}")
        assign_floors(members, levels[address], way_id)

    recent = []
    stale = set()
    for way_id, (address, offsets) in RECENT.items():
        zone, name = sites[way_id]
        for index, (geom, props) in enumerate(footprints):
            if zone.covers(geom.representative_point()):
                if props:
                    raise ValueError(f"Check newer Overture coverage for {name}")
                stale.add(index)
        recent.extend(new_towers(zone, name, offsets, levels[address]))
    raw["features"] = [f for i, f in enumerate(raw["features"]) if i not in stale]
    print("Matched", Counter(p["floor_source"] for _, p in apartments if "floor_source" in p))
    print(f"Replaced {len(stale)} old roofprints with {len(recent)} modeled towers in two OSM sites")

    roads = [LineString(coords) for _, tags, coords in osm["ways"] if "highway" in tags]
    obstacles = [g for i, (g, _) in enumerate(footprints) if i not in stale] + roads
    for feature in recent:
        tower = shape(feature["geometry"])
        if any(tower.distance(g) < 0.000045 for g in obstacles):
            raise ValueError(f"Road or building conflict at {feature['properties']['name']}")
        obstacles.append(tower)
    for filename, data in [("buildings-enriched", raw),
                           ("buildings-recent", {"type": "FeatureCollection", "features": recent})]:
        (CACHE / f"{filename}.geojson").write_text(
            json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    main()
