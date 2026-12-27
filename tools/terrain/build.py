#!/usr/bin/env python3
"""Build a browser-ready height grid from the OpenTopography GLO-30 raster mirror."""
import argparse
from array import array
from functools import lru_cache
import hashlib
import json
import math
from pathlib import Path
import struct
import sys
import tempfile
from urllib.request import urlretrieve
import zlib

ROOT = Path(__file__).resolve().parents[2]
SOURCE = "https://opentopography.s3.sdsc.edu/raster/COP30/COP30_hh/"
CATALOG = "https://portal.opentopography.org/datasetMetadata?otCollectionID=OT.032021.4326.1"
PROVIDER = "https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM"
LICENSE = "https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf"
NOTICE = "produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved"
LIABILITY = "The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30."


class CopernicusTile:
    """Read native 1-arcsecond samples from this source's DEFLATE float32 GeoTIFFs."""

    def __init__(self, cache, lon, lat):
        name = f"Copernicus_DSM_10_N{lat:02}_00_E{lon:03}_00_DEM.tif"
        self.url = SOURCE + name
        path = cache / name
        if not path.exists():
            with tempfile.NamedTemporaryFile(dir=cache, delete=False) as part:
                temp = Path(part.name)
            try:
                urlretrieve(self.url, temp)
                temp.replace(path)
            finally:
                temp.unlink(missing_ok=True)
        with path.open("rb") as source:
            self.source_hash = hashlib.file_digest(source, "sha256").hexdigest()
        self.file = path.open("rb")
        header = self.file.read(8)
        if header[:4] != b"II*\0":
            raise ValueError(f"Unexpected TIFF encoding in {name}")
        self.file.seek(struct.unpack_from("<I", header, 4)[0])
        count = struct.unpack("<H", self.file.read(2))[0]
        directory = self.file.read(count * 12)
        self.tags = {}
        # Read only the baseline full-resolution directory, ignoring overview images.
        for tag, kind, n, value in struct.iter_unpack("<HHI4s", directory):
            if kind not in {3, 4, 12}:
                continue
            fmt = {3: "H", 4: "I", 12: "d"}[kind]
            size = struct.calcsize("<" + fmt) * n
            if size > 4:
                self.file.seek(struct.unpack("<I", value)[0])
                value = self.file.read(size)
            self.tags[tag] = struct.unpack_from(f"<{n}{fmt}", value)
        expected = {256: 3601, 257: 3601, 258: 32, 259: 8, 277: 1, 317: 1, 339: 3}
        if any(self.tags.get(tag) != (value,) for tag, value in expected.items()):
            raise ValueError(f"Unexpected sample format or raster size in {name}")
        if self.tags[33922][3:5] != (lon, lat+1) or not all(
            math.isclose(step, 1/3600, rel_tol=1e-9) for step in self.tags[33550][:2]
        ):
            raise ValueError(f"Unexpected georeferencing in {name}")
        self.block_width, = self.tags[322]
        self.block_height, = self.tags[323]
        self.blocks_across = math.ceil(3601 / self.block_width)

    @lru_cache(maxsize=24)
    def block(self, index):
        self.file.seek(self.tags[324][index])
        values = array("f")
        values.frombytes(zlib.decompress(self.file.read(self.tags[325][index])))
        if sys.byteorder != "little":
            values.byteswap()
        if len(values) != self.block_width * self.block_height:
            raise ValueError("Truncated raster block")
        return values

    def sample(self, x, y):
        block = self.block((y // self.block_height) * self.blocks_across + x // self.block_width)
        height = block[(y % self.block_height) * self.block_width + x % self.block_width]
        if not math.isfinite(height) or not 0 < height < 2000:
            raise ValueError(f"Unexpected Hwasun sample {height} at {x}, {y}")
        return round(height)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path(tempfile.gettempdir()) / "hwasun-dem")
    parser.add_argument("--bounds", type=float, nargs=4, metavar=("WEST","SOUTH","EAST","NORTH"),
                        default=(126.8875, 35.013, 127.032, 35.1145))
    parser.add_argument("--output", type=Path, default=ROOT / "public/data")
    args = parser.parse_args()
    # Snap requested extents outwards to the source's inclusive integer arcsecond grid.
    west, south, east, north = [int(fn(v * 3600)) for v, fn in zip(
        args.bounds, (math.floor, math.floor, math.ceil, math.ceil)
    )]
    width, height = east - west + 1, north - south + 1
    if width <= 1 or height <= 1 or width*height > 10_000_000:
        parser.error("Expected a local, non-empty extent")
    args.cache.mkdir(exist_ok=True, parents=True)
    args.output.mkdir(exist_ok=True, parents=True)
    tiles = {}

    def sample(x, y):
        lon, lat = x // 3600, y // 3600
        key = (lon, lat)
        if key not in tiles:
            tiles[key] = CopernicusTile(args.cache, lon, lat)
        return tiles[key].sample(x - lon * 3600, (lat+1) * 3600 - y)

    try:
        data = array("h", (sample(x, y) for y in range(north, south-1, -1) for x in range(west, east+1)))
    finally:
        for tile in tiles.values():
            tile.file.close()
    metadata = {
        "west": west/3600, "south": south/3600, "east": east/3600, "north": north/3600,
        "width": width, "height": height, "stepDegrees": 1/3600,
        "type": "int16-le", "units": "metres", "horizontalCRS": "EPSG:4326",
        "verticalCRS": "EGM2008 (EPSG:3855)", "ordering": "row-major, northwest first",
        "extentMeaning": "inclusive sample centres",
        "minElevation": min(data), "maxElevation": max(data),
        "source": "Copernicus DEM GLO-30 DGED 2023_1 via OpenTopography",
        "catalog": CATALOG, "provider": PROVIDER, "license": LICENSE,
        "attribution": NOTICE, "liability": LIABILITY,
        "sourceFiles": [{"url": t.url, "sha256": t.source_hash} for _, t in sorted(tiles.items())],
    }
    if sys.byteorder != "little":
        data.byteswap()
    raw = data.tobytes()
    metadata["sha256"] = hashlib.sha256(raw).hexdigest()
    (args.output / "elevation.bin").write_bytes(raw)
    (args.output / "elevation-meta.json").write_text(
        json.dumps(metadata, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"{width} × {height} samples, {len(raw):,} bytes, elevations {metadata['minElevation']}–{metadata['maxElevation']} m")


if __name__ == "__main__":
    main()
