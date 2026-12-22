"""Optional read-only check of the original Amherst layer package."""
from pathlib import Path
import hashlib
import json
import sys

import numpy as np
import pyogrio
import pyproj
import shapely

source = json.loads(Path(__file__).with_name("harvard.json").read_bytes())["source"]
town = source["landbase"]
archive = Path(".cache/alignment", town["archive"])
assert hashlib.sha256(archive.read_bytes()).hexdigest() == town["sha256"]
file = "/vsizip/{" + str(archive.resolve()) + "}/data/TOA_2009_Landbase.gdb"
tr = pyproj.Transformer.from_crs(2249, 4326, always_xy=True)
x, y = tr.transform(599 / 82350 - 72.515, 42.39 - 1050.2 / 111090, direction="INVERSE")
for layer, kind in (("TOA09_INFRA", "TRAFFIC_SIGN"), ("TOA09_PAVE_MARK", "CROSSWALK")):
    _, ids, geom, (types,) = pyogrio.raw.read(
        file, layer=layer, force_2d=True, columns=["TYPE"], return_fids=True,
        bbox=(x - 69, y - 52, x + 69, y + 52))
    found = {}
    for i, t, g in zip(ids, types, geom):
        if t != kind:
            continue
        p = shapely.get_coordinates(shapely.from_wkb(g))
        lon, lat = tr.transform(*p.T)
        found[i] = np.stack(((lon + 72.515) * 82350, (42.39 - lat) * 111090), 1)
    assert sorted(found) == sorted(r[0] for r in town[layer])
    for fid, label, *points in town[layer]:
        assert label == kind
        np.testing.assert_allclose(found[fid], points, rtol=0, atol=.00051)
        print(layer, fid, label, found[fid].round(3).tolist())

tiles = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(".cache/strong-town")
for row in source["aerial"]["stripes"]:
    filename = tiles / f'{row["column"]}-193876.jpg'
    assert hashlib.sha256(filename.read_bytes()).hexdigest() == row["sha256"]
    print("Verified 2025 orthophoto source", filename)
