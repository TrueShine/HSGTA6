#!/usr/bin/env python3
"""Fetch Overture roofprints near Hwasun-eup. The world builder clips them to the 읍."""
import argparse
from collections import Counter
import json
from pathlib import Path
from urllib.request import urlopen

from pyarrow import compute as pc, fs, parquet
from shapely import from_wkb
from shapely.geometry import shape

ROOT = Path(__file__).resolve().parents[2]
STAC = "https://stac.overturemaps.org"
ATTRIBUTES = ["height", "num_floors", "subtype", "class", "roof_shape", "roof_color", "facade_color"]


def get_json(url):
    with urlopen(url, timeout=45) as response:
        return json.load(response)


def building_files(release, bounds):
    """The first STAC box is global. Each subsequent one describes one item."""
    catalog = get_json(f"{STAC}/{release}/buildings/building/collection.json")
    boxes = catalog["extent"]["spatial"]["bbox"][1:]
    items = [link["href"] for link in catalog["links"] if link["rel"] == "item"]
    west, south, east, north = bounds
    for (left, bottom, right, top), url in zip(boxes, items, strict=True):
        if left <= east and right >= west and bottom <= north and top >= south:
            item = get_json(url)
            assert item["bbox"] == [left, bottom, right, top], "STAC item order changed"
            yield item["assets"]["aws"]["alternate"]["s3"]["href"].removeprefix("s3://")


def extract(release, bounds):
    west, south, east, north = bounds
    predicate = (
        (pc.field("bbox", "xmin") <= east)
        & (pc.field("bbox", "xmax") >= west)
        & (pc.field("bbox", "ymin") <= north)
        & (pc.field("bbox", "ymax") >= south)
    )
    s3 = fs.S3FileSystem(anonymous=True, region="us-west-2")
    seen = set()
    sources = Counter()
    features = []
    columns = ["geometry", "names.primary", "sources", "is_underground", *ATTRIBUTES]
    for path in building_files(release, bounds):
        print(f"Reading {path}")
        # Push the spatial filter into the Parquet scan to avoid a global download.
        table = parquet.read_table(
            path, filesystem=s3, columns=columns, filters=predicate, partitioning=None
        )
        for row in table.to_pylist():
            if row["is_underground"]:
                continue
            geom = from_wkb(row["geometry"])
            if not geom.is_valid or geom.is_empty or geom.geom_type not in ("Polygon", "MultiPolygon"):
                continue
            key = geom.normalize().wkb
            if key in seen:
                continue
            seen.add(key)
            for source in row["sources"]:
                sources[(source["dataset"], source["version"])] += 1
            props = {k: row[k] for k in ATTRIBUTES if row[k] is not None}
            if row["primary"]:
                props["name"] = row["primary"]
            features.append({"type": "Feature", "properties": props, "geometry": geom.__geo_interface__})
    if not features:
        raise RuntimeError("No Overture buildings found. Check the release and boundary.")
    for source, count in sorted(sources.items()):
        print(f"{source}: {count}")
    return {"type": "FeatureCollection", "name": f"Overture {release} buildings", "features": features}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--boundary", type=Path, default=ROOT / ".cache/eup.geojson")
    parser.add_argument("--output", type=Path, default=ROOT / ".cache/buildings.geojson")
    parser.add_argument("--release", help="Overture release, e.g. 2026-12-16.0 (default: latest)")
    args = parser.parse_args()
    boundary = json.loads(args.boundary.read_text(encoding="utf-8"))
    bounds = shape(boundary["geometry"]).bounds
    release = args.release or get_json(f"{STAC}/catalog.json")["latest"]
    geojson = extract(release, bounds)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(geojson, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Saved {len(geojson['features'])} bounding-box footprints to {args.output}")


if __name__ == "__main__":
    main()
