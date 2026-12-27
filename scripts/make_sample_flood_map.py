"""Make the sample of the map page, public/data/sample-flood-map.*, from a run of the pilot.

The pilot is pilots/illinois-watts of rffm-simulation-engine. Install and run it as its README
says, then give this script the pilot's folder, its data and the run:

    python scripts/make_sample_flood_map.py ../rffm-simulation-engine/pilots/illinois-watts data run
"""

import argparse
import json
import sys
from pathlib import Path

import numpy as np
import rasterio
from netCDF4 import Dataset, chartostring
from rasterio.features import shapes, sieve
from rasterio.transform import array_bounds, from_origin
from rasterio.warp import Resampling, calculate_default_transform, reproject, transform, transform_geom
from scipy import ndimage

FLOOD = "2022-05"
OUTPUT = Path(__file__).parent.parent / "public" / "data"
STEP = 0.05  # m of depth per grey value; 255 stands for 12.75 m and more
LOWEST = 0.1  # m, thinner water is left out, as in the picture of the pilot
PIXEL = 4  # m in web mercator, about 3.2 m on the ground here
PLACES = {
    "siloam": ("Siloam Springs", "USGS 07195430"),
    "frances": ("Lake Frances", "USGS 07195495"),
    "watts": ("Watts", "USGS 07195500"),
}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("pilot", type=Path, help="folder pilots/illinois-watts")
    parser.add_argument("data", type=Path, help="folder that fetch.py of the pilot filled")
    parser.add_argument("run", type=Path, help="folder of a finished run of the flood of May 2022")
    options = parser.parse_args()
    sys.path.insert(0, str(options.pilot))
    from fetch import CELL, EPSG, FLOODS, NORTH, WEST
    from pilot import GAUGES, NOT_JUDGED, measured, river

    ground = np.load(options.data / "ground.npy")  # northern row first
    with Dataset(options.run / "sfincs_map.nc") as file:
        level = np.ma.filled(file["zsmax"][-1], np.nan)[::-1]
    size = ground.shape[1] // level.shape[1]
    depth = np.nan_to_num(level.repeat(size, 0).repeat(size, 1) - ground, nan=0.0)
    depth[depth < LOWEST] = 0

    grid = from_origin(WEST, NORTH, CELL, CELL)
    bounds = array_bounds(*ground.shape, grid)
    target, width, height = calculate_default_transform(
        f"EPSG:{EPSG}", "EPSG:3857", ground.shape[1], ground.shape[0], *bounds, resolution=PIXEL
    )
    warped = np.zeros((height, width), "f4")
    reproject(
        depth.astype("f4"),
        warped,
        src_transform=grid,
        src_crs=f"EPSG:{EPSG}",
        dst_transform=target,
        dst_crs="EPSG:3857",
        resampling=Resampling.nearest,
    )
    # Only the part of the picture with water
    rows, columns = np.flatnonzero(warped.any(1)), np.flatnonzero(warped.any(0))
    top, left = rows[0], columns[0]
    warped = warped[top : rows[-1] + 1, left : columns[-1] + 1]
    values = np.clip(np.round(warped / STEP), 0, 255).astype("u1")
    west, north = target * (left, top)
    east, south = target * (left + values.shape[1], top + values.shape[0])
    (lon_west, lon_east), (lat_north, lat_south) = transform(
        "EPSG:3857", "EPSG:4326", [west, east], [north, south]
    )

    height, width = values.shape
    picture = OUTPUT / "sample-flood-map.png"
    with rasterio.open(
        picture, "w", driver="PNG", height=height, width=width, count=1, dtype="uint8", ZLEVEL=9
    ) as file:
        file.write(values, 1)
    Path(f"{picture}.aux.xml").unlink(missing_ok=True)

    # The river at its usual flow, as found in the elevation map
    mask = sieve(ndimage.binary_opening(river(ground)).astype("u1"), 2000)
    mask = sieve(1 - mask, 500) == 0
    coarse = mask[::2, ::2].astype("u1")
    coarse_grid = from_origin(WEST, NORTH, 2 * CELL, 2 * CELL)
    outlines = [
        transform_geom(f"EPSG:{EPSG}", "EPSG:4326", outline, precision=6)["coordinates"]
        for shape, _ in shapes(coarse, coarse > 0, transform=coarse_grid)
        if (outline := simple(shape))["coordinates"]
    ]

    with Dataset(options.run / "sfincs_his.nc") as file:
        late = np.asarray(file["time"][:], "f8") >= NOT_JUDGED
        names = [str(name).strip() for name in chartostring(file["station_name"][:])]
        levels = np.ma.filled(file["point_zs"][:], np.nan)[late]
    start, stop = FLOODS[FLOOD]
    gauges = []
    for key, (x, y, _) in GAUGES.items():
        time, values_measured = measured(options.data, FLOOD, key, "stage_ft")
        during = (time >= NOT_JUDGED) & (time <= (stop - start).total_seconds())
        (lon,), (lat,) = transform(f"EPSG:{EPSG}", "EPSG:4326", [x], [y])
        gauges.append(
            {
                "name": PLACES[key][0],
                "source": PLACES[key][1],
                "lon": round(lon, 6),
                "lat": round(lat, 6),
                "peak_measured_m": round(float(values_measured[during].max()), 2),
                "peak_simulated_m": round(float(np.nanmax(levels[:, names.index(key)])), 2),
            }
        )

    result = {
        "format": "rffm-flood-map",
        "schema": 1,
        "title": "Illinois River, flood of 5 May 2022",
        "model": "SFINCS",
        "vertical_datum": "NAVD88",
        "depth": {
            "image": picture.name,
            "step_m": STEP,
            "lowest_m": LOWEST,
            "west": round(lon_west, 7),
            "east": round(lon_east, 7),
            "north": round(lat_north, 7),
            "south": round(lat_south, 7),
        },
        "river": {"type": "MultiPolygon", "coordinates": outlines},
        "gauges": gauges,
    }
    text = json.dumps(result, separators=(",", ":"))
    (OUTPUT / "sample-flood-map.json").write_text(text + "\n")
    print(f"{width} x {height} pixels, {picture.stat().st_size / 1e6:.2f} MB, deepest {warped.max():.2f} m")
    print(f"{len(text) / 1e3:.0f} kB of outlines and gauges")
    for gauge in gauges:
        print(gauge)


def simple(shape: dict, tolerance: float = 3.0) -> dict:
    """The outline with fewer corners (Douglas and Peucker), at most this many m beside it."""

    def thin(line: np.ndarray) -> np.ndarray:
        if len(line) < 3:
            return line
        way = line[-1] - line[0]
        beside = line - line[0]
        length = np.hypot(*way)
        away = (
            np.abs(way[0] * beside[:, 1] - way[1] * beside[:, 0]) / length
            if length
            else np.hypot(beside[:, 0], beside[:, 1])
        )
        far = int(away.argmax())
        if away[far] <= tolerance:
            return line[[0, -1]]
        return np.vstack([thin(line[: far + 1])[:-1], thin(line[far:])])

    rings = [thin(np.array(ring)) for ring in shape["coordinates"]]
    return {"type": "Polygon", "coordinates": [ring.tolist() for ring in rings if len(ring) > 3]}


if __name__ == "__main__":
    main()
