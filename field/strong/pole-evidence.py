"""Read-only Strong Street support and span estimates from cached public data.

Run from the repository root with .cache/roof-scan/venv/bin/python -IB.
The ten blocks pinned by scripts/field/strong/evidence.json also cover this
larger window at levels 0–9. All measurements stay in memory.
"""
from pathlib import Path
import hashlib
import io
import json
import subprocess

import laspy
import numpy as np
import pyproj


def anchors():
    # amherst_2009 verifies the SHA-256 of the archive before reading.
    return json.loads(subprocess.check_output([
        ".cache/alignment/tools/bin/python", "-IB", "-c", """
import sys, json
sys.path.insert(0, "scripts")
from amherst_2009 import read
a = [[i,t,list(g.coords[0])[:2]] for i,t,g in read("INFRA", (-10,224,112,165))
     if i in (11677,11672,11586)]
print(json.dumps(sorted(a,key=lambda row:row[2][0])))
"""]))


def cloud():
    info = json.loads(Path("scripts/field/strong/evidence.json").read_bytes())["laser"]
    root = Path(".cache/roof-scan") / info["project"]
    tr = pyproj.Transformer.from_crs(3857, 4326, always_xy=True)
    rows = []
    for name, count, digest, _ in info["blocks"]:
        raw = (root / "ept-data" / name).read_bytes()
        if hashlib.sha256(raw).hexdigest() != digest:
            raise ValueError(f"Unexpected source hash for {name}")
        data = laspy.read(io.BytesIO(raw), laz_backend=laspy.LazBackend.Lazrs)
        if len(data.points) != count:
            raise ValueError(f"Unexpected point count for {name}")
        lon, lat = tr.transform(np.asarray(data.x), np.asarray(data.y))
        x, z = (lon+72.515)*82350, (42.39-lat)*111090
        mask = (x >= -10) & (x <= 112) & (z >= 165) & (z <= 224) & (data.withheld == 0)
        rows.append(np.column_stack((x[mask], z[mask], np.asarray(data.z)[mask],
                                     np.asarray(data.classification)[mask], np.asarray(data.point_source_id)[mask])))
    return np.concatenate(rows).T


def m(v):
    return np.round(np.asarray(v, dtype=float), 3).tolist()


def interval(y):
    return m([min(y), max(y)])


x, z, h, cls, source = cloud()
town = anchors()
if [a[0] for a in town] != [11677,11672,11586] or len(h) != 53060:
    raise ValueError("Unexpected survey records or point count")
bases = np.round([a[2] for a in town], 3)
ground = []
poles = []
for (i, kind, _), (x0, z0), (low, high) in zip(town, bases, [(9.9,10.5),(9.5,10.0),(10.9,11.9)]):
    d = np.hypot(x-x0, z-z0)
    g = np.median(h[(d < 1.5) & (cls == 2)])
    ground.append(g)
    dy = h - g
    shaft = (d < .65) & (dy > 1) & (dy < low)
    top = (d < 1.6) & (dy >= low) & (dy <= high)
    pole = dict(infra=i, kind=kind, eastSouth=m([x0,z0]), medianGround=m(g),
                nearAxisHeights=m(np.sort(dy[shaft])), topCandidates=int(top.sum()),
                topBand=interval(dy[top]), topMedian=m(np.median(dy[top])))
    if i == 11672:
        # Small cluster north of the 2009 lamp pole. The arm identity and
        # angle are inferred. No fixture geometry is identifiable in LAS.
        head = (z-z0 < -1.4) & (z-z0 > -2.5) & (abs(x-x0) < .6) & (dy > 7) & (dy < 8)
        offset = np.array([x[head].mean()-x0, z[head].mean()-z0])
        reach = np.linalg.norm(offset)
        pole["candidateHead"] = dict(n=int(head.sum()), eastSouthOffset=m(offset),
             unit=m(offset/reach), reach=m(reach), meanAboveGround=m(dy[head].mean()),
             returns=m(np.column_stack([x[head]-x0,z[head]-z0,dy[head]])))
    poles.append(pole)

spans = []
for j, (a,b) in enumerate(zip(bases, bases[1:])):
    length = np.linalg.norm(b-a)
    tx,tz = (b-a)/length
    u, v = (x-a[0])*tx+(z-a[1])*tz, (z-a[1])*tx-(x-a[0])*tz
    # Isolate narrow returns along the span, excluding supports, the
    # overhanging canopy and lower vegetation. Estimate one bundle center.
    band = (u > 1.8) & (u < length-1.8) & (abs(v) < .34) & (h > 110.1) & (h < 112.6)
    t = u[band]/length
    heights = h[band] - ((1-t)*ground[j]+t*ground[j+1])
    design = np.column_stack([1-t, t, -4*t*(1-t)])
    params = np.linalg.lstsq(design, heights, rcond=None)[0]
    rms = np.sqrt(np.mean((heights-design@params)**2))
    spans.append(dict(infra=[town[j][0],town[j+1][0]], length=m(length), n=int(band.sum()),
                      samplesAlong=interval(u[band]), flightlines=np.unique(source[band]).astype(int).tolist(),
                      attachA=m(params[0]), attachB=m(params[1]), sag=m(params[2]), rms=m(rms)))
print(json.dumps(dict(scope="Evidence only, heights in metres above each local ground except medianGround.",
                      points=len(h), poles=poles, spans=spans), indent=2))
