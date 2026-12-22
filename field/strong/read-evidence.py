"""Check local town and laser measurements. Called by check-evidence.mjs."""
from pathlib import Path
import hashlib
import io
import json
import sys

import numpy as np
import pyproj

packet = json.loads(Path(__file__).with_name("evidence.json").read_bytes())
cache = Path(".cache")


def verified(path, digest):
    payload = path.read_bytes()
    if hashlib.sha256(payload).hexdigest() != digest:
        raise ValueError(f"Unexpected SHA-256 for {path}")
    return payload


def town():
    import pyogrio
    import shapely as shapes
    src = packet["town"]
    archive = cache / "alignment" / "Amherst_MA_Basemap_2009.lpk"
    verified(archive, src["sha256"])
    gdb = "/vsizip/{" + str(archive.resolve()) + "}/data/TOA_2009_Landbase.gdb"
    tr = pyproj.Transformer.from_crs(2249, 4326, always_xy=True)
    for name, rows in src["layers"].items():
        _, ids, geometries, (types,) = pyogrio.raw.read(
            gdb, layer="TOA09_" + name, columns=["TYPE"], force_2d=True,
            fids=[row[0] for row in rows], return_fids=True)
        result = {}
        for i, kind, geom in zip(ids, types, geometries):
            uv = shapes.get_coordinates(shapes.from_wkb(geom))
            lon, lat = tr.transform(*uv.T)
            result[i] = (kind, np.column_stack(((lon+72.515)*82350, (42.39-lat)*111090)))
        for i, kind, *expected in rows:
            actual, coords = result[i]
            if actual != kind:
                raise ValueError(f"Unexpected type at {name} {i}")
            np.testing.assert_allclose(coords, expected, atol=.000051, rtol=0, err_msg=f"{name} {i}")
    print("Verified six 2009 town features and their projected coordinates.")


def laser():
    import laspy
    src = packet["laser"]
    base = cache / "roof-scan" / src["project"]
    ep = json.loads(verified(base / "ept.json", src["eptSHA256"]))
    if ep["dataType"] != "laszip" or str(ep["srs"]["horizontal"]) != "3857":
        raise ValueError("Unexpected USGS projection or format")
    tr = pyproj.Transformer.from_crs(4326, 3857, always_xy=True)
    west, north, east, south = src["bounds"]
    xmin, ymin = tr.transform(west/82350-72.515, 42.39-south/111090)
    xmax, ymax = tr.transform(east/82350-72.515, 42.39-north/111090)
    points = []
    for filename, count, digest, kept in src["blocks"]:
        payload = verified(base / "ept-data" / filename, digest)
        data = laspy.read(io.BytesIO(payload), laz_backend=laspy.LazBackend.Lazrs)
        xx, yy = np.asarray(data.x), np.asarray(data.y)
        in_box = (xx >= xmin) & (xx <= xmax) & (yy >= ymin) & (yy <= ymax) & (data.withheld == 0)
        if len(xx) != count or in_box.sum() != kept:
            raise ValueError(f"Unexpected point count for {filename}")
        lon, lat = tr.transform(xx[in_box], yy[in_box], direction="INVERSE")
        points.append(np.column_stack(((lon+72.515)*82350, (42.39-lat)*111090,
                                       np.asarray(data.z)[in_box], np.asarray(data.classification)[in_box])))
    x, z, h, cls = np.concatenate(points).T
    if len(x) != src["points"]:
        raise ValueError("Unexpected total point count")
    anchors = {f"INFRA{i}": np.round(p, 2) for i, _, p in packet["town"]["layers"]["INFRA"]}
    for key, expected in src["support"].items():
        x0, z0 = anchors[key]
        np.testing.assert_allclose([x0, z0], expected["anchor"], atol=1e-6, rtol=0)
        distance = np.hypot(x-x0, z-z0)
        near = distance < expected["searchRadius"]
        obj = near & (cls != 2)
        ground = np.median(h[near & (cls == 2)])
        rise = h[obj] - ground
        stem = obj & (distance < .31)
        actual = dict(returns=obj.sum(), centroid=[x[obj].mean(), z[obj].mean()],
                      medianGround=ground, meanAboveGround=rise.mean(),
                      Xrange=[x[obj].min(), x[obj].max()], Zrange=[z[obj].min(), z[obj].max()],
                      aboveGround=[rise.min(), rise.max()],
                      verticalSamples=np.column_stack((x[stem], z[stem], h[stem]-ground)))
        for name, value in actual.items():
            np.testing.assert_allclose(value, expected[name], atol=.00051, rtol=0, err_msg=f"{key} {name}")
    print(f"Verified {len(src['blocks'])} USGS blocks, {len(x)} retained points and two support samples.")


if __name__ == "__main__":
    {"town": town, "laser": laser}[sys.argv[1]]()
