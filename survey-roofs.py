"""Classify downtown roof planes and find compact clusters above them.
Input is the cached USGS cloud from roof-points.py plus spring MassGIS
imagery. Save small, reproducible observations. Equipment types are inferred.
"""
import json
from pathlib import Path
from subprocess import check_output
from collections import Counter
import numpy as np
from shapely import union_all, Polygon, box, contains_xy, MultiPoint, affinity

project = 'USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018'
cloud = np.load(Path('.cache/roof-scan') / project / 'downtown.npy', mmap_mode='r')
planes = json.loads(check_output(['node', 'scripts/roof-samples.mjs']))
data = cloud[(cloud[:, 3] == 1) & (cloud[:, 4] == 1)]
data = data[(data[:, 0] > -795) & (data[:, 0] < -75) & (data[:, 1] > 1077) & (data[:, 1] < 2091)]
x, z, h = data[:, :3].T
out = []
tones = Counter()
for roof in planes:
    p = Polygon(np.array(roof['p']).reshape(-1, 2))
    # Orient to the longest facade. Preserve the separate rear roof datum.
    coords = np.array(p.exterior.coords)
    edges = np.diff(coords, axis=0)
    ux, uz = edges[np.argmax(np.linalg.norm(edges, axis=1))]
    yaw = np.arctan2(uz, ux) % np.pi
    cs, sn = np.cos(yaw), np.sin(yaw)
    k = roof['k']
    parts = [p]
    if k is not None:
        clip = {'x': box(k, 0, 0, 2000), '-x': box(-500, 0, -k, 2000),
                'z': box(-500, k, 0, 2000)}[roof['axis']]
        parts = [p.intersection(clip), p.difference(clip)]
    levels = []
    elevations = [roof['t'], roof['y']]
    if 'sections' in roof:
        parts = [Polygon(q['p']) for q in roof['sections']]
        elevations = [q['y'] for q in roof['sections']]
        assert all(q.is_valid for q in parts) and p.symmetric_difference(union_all(parts)).area < .00001
        assert abs(sum(q.area for q in parts)-p.area) < .00001
    for j, patch in enumerate(parts):
        y = elevations[j]
        tone = roof['tones'][j] or roof['tones'][0] or 'zinc'
        tones[tone] += 1
        fitted = []
        candidate = contains_xy(patch.buffer(-.91), x, z)
        pts = data[candidate, :3].astype(float)
        pts[:, 2] -= y + 95
        confidence = float(np.mean(abs(pts[:, 2]) < .51)) if len(pts) else 0
        # Large departures from a known horizontal roof can be trees,
        # pitched surfaces, remodels or distinct wings. Exclude those.
        if confidence > .51 and len(pts) >= 50:
            raised = pts[(pts[:, 2] > .49) & (pts[:, 2] < 2.55)]
            if len(raised):
                groups = MultiPoint(raised[:, :2]).buffer(.423, quad_segs=3)
                for g in getattr(groups, 'geoms', [groups]):
                    q = raised[contains_xy(g, *raised[:, :2].T)]
                    if len(q) < 4:
                        continue
                    local = q[:, :2] @ [[cs, -sn], [sn, cs]]
                    a, b = np.min(local, axis=0)
                    A, B = np.max(local, axis=0)
                    w, d = max(.57, A-a+.2), max(.57, B-b+.2)
                    top = np.percentile(q[:, 2], .73*100)
                    if max(w, d) > 6.3 or w*d > 17 or len(q)/(w*d) < 1.15:
                        continue
                    u, v = (a+A)*.5, (b+B)*.5
                    X, Z = u*cs-v*sn, v*cs+u*sn
                    bounds = affinity.rotate(box(X-w/2-.15, Z-d/2-.15, X+w/2+.15, Z+d/2+.15),
                                             yaw, origin=(X, Z), use_radians=True)
                    if not patch.buffer(-.44).contains(bounds):
                        continue
                    # Separate nearby clusters with overlapping bounding boxes.
                    if any(bounds.intersects(prev) for prev, obs in fitted):
                        continue
                    fitted.append((bounds, [round(float(val), 2) for val in [X, Z, w, d, top]] + [len(q)]))
        levels.append(dict(tone=tone, inliers=round(confidence, 3), samples=len(pts),
                           features=sorted([r for _, r in fitted])))
    out.append(dict(x=roof['x'], z=roof['z'], yaw=round(float(yaw), 6), planes=levels))
Path('src/market-roofs.json').write_text(json.dumps(dict(source=project,
    aerial='MassGIS 2025 a3bbd504c80746ac9aedc7b5ca4e0d00',
    dimensions=['x', 'z', 'width', 'depth', 'rise', 'returns'], sites=out), indent=2)+'\n')
print(len(out), 'buildings', sum(len(p['features']) for site in out for p in site['planes']), 'raised clusters', tones)
