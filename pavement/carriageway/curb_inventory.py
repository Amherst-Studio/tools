"""Import the road inventory matched to the original survey. No road labels in output."""
import argparse
from collections import Counter
import hashlib
import json
import math
from pathlib import Path

import numpy as np


def identity(roads):
    return hashlib.sha256(json.dumps(roads, separators=(',', ':')).encode()).hexdigest()


def read_codes(roads, path=Path(__file__).with_name('curbs.json')):
    data = json.loads(path.read_bytes())
    if data['routes'] != identity(roads):
        raise ValueError('Route geometry changed. Reconcile the inventory before baking.')
    codes = np.full(len(roads), -1, np.int8)
    for flag, key in enumerate(('none', 'left', 'right', 'both')):
        ids = data[key]
        if len(set(ids)) != len(ids) or any(i < 0 or i >= len(roads) for i in ids) or (codes[ids] != -1).any():
            raise ValueError('Invalid or overlapping road ids')
        codes[ids] = flag
    if np.any(codes[data['unrecorded']] != -1):
        raise ValueError('Unrecorded roads cannot be assigned a side')
    return codes


def canonical(name):
    terms = dict(STREET='ST', ROAD='RD', LANE='LN', AVENUE='AVE', DRIVE='DR',
                 CIRCLE='CIR', PLACE='PL', COURT='CT', TERRACE='TER',
                 NORTH='N', SOUTH='S', EAST='E', WEST='W')
    return ' '.join(terms.get(w, w) for w in str(name or '').upper().replace('.', '').split())


def match_side(road, tree, names, curbs, code):
    """Repeat the width match, retaining the winning arc's direction."""
    from shapely import Point
    points = np.array(road[2]).reshape(-1, 2)
    hits = []
    for a, b in zip(points, points[1:]):
        length = math.dist(a, b)
        if length < .5:
            continue
        tangent = (b-a)/length
        for d in np.arange(min(8, length/2), length, 16):
            point = Point(a+tangent*d)
            best = None
            for j in tree.query(point.buffer(12)):
                line = tree.geometries[j]
                gap = line.distance(point)
                if gap > 12:
                    continue
                for part in getattr(line, 'geoms', [line]):
                    if part.distance(point) > gap+.01:
                        continue
                    s = part.project(point)
                    p = part.interpolate(max(0, s-4))
                    q = part.interpolate(min(part.length, s+4))
                    dot = tangent @ [q.x-p.x, q.y-p.y]
                    if not dot or abs(dot) < .85*p.distance(q):
                        continue
                    score = gap - (6 if road[0] and canonical(road[0]) == canonical(names[j]) else 0)
                    if best is None or score < best[0]:
                        best = score, j, dot < 0
            if best:
                hits.append(best)
    arc = Counter(j for _, j, _ in hits).most_common(1)[0][0]
    orientation = {back for _, j, back in hits if j == arc}
    if len(orientation) != 1 or curbs[arc] != code:
        raise ValueError('Ambiguous direction or different matched arc')
    return orientation.pop()


def convert(original, current, state, database):
    import pyogrio
    import pyproj
    import shapely as sh
    to = pyproj.Transformer.from_crs(26986, 4326, always_xy=True)
    points = np.concatenate([np.array(r[2]).reshape(-1, 2) for r in original])
    x, y = to.transform(points[:, 0]/82350-72.515, 42.39-points[:, 1]/111090,
                        direction='INVERSE')
    box = x.min()-300, y.min()-300, x.max()+300, y.max()+300
    meta, _, geometry, cols = pyogrio.raw.read(database, layer='EOTROADS_ARC',
        columns=['STREET_NAME', 'CURB'], bbox=box, force_2d=True)
    if pyproj.CRS(meta['crs']).to_epsg() != 26986:
        raise ValueError('Expected state plane coordinates')
    values = dict(zip(meta['fields'], cols))

    def local(coords):
        lon, lat = to.transform(coords[:, 0], coords[:, 1])
        return np.column_stack(((lon+72.515)*82350, (42.39-lat)*111090))

    tree = sh.STRtree(sh.transform(sh.from_wkb(geometry), local))
    groups = [[], [], [], []]
    unknown = []
    flipped = 0
    for key, record in state.items():
        i = int(key)
        if i < 0 or i >= min(len(original), len(current)):
            raise ValueError('Missing route')
        if record['curb'] == 'nan':
            unknown.append(i)
            continue
        code = float(record['curb'])
        if code not in (0, 1, 2, 3):
            raise ValueError(f'Unsupported code for {i}')
        code = int(code)
        old, new = original[i], current[i]
        a = sh.LineString(np.reshape(old[2], (-1, 2)))
        b = sh.LineString(np.reshape(new[2], (-1, 2)))
        if old[:2] != new[:2] or sh.frechet_distance(a, b) > 3:
            raise ValueError(f'Reconcile road {i}')
        if code in (1, 2):
            try:
                reverse = match_side(old, tree, values['STREET_NAME'], values['CURB'], code)
            except ValueError as error:
                raise ValueError(f'Check road {i}') from error
            if reverse:
                code = 3-code
                flipped += 1
        groups[code].append(i)
    print('reversed', flipped, 'counts', list(map(len, groups)))
    return dict(routes=identity(current), unrecorded=sorted(unknown), **dict(zip(('none','left','right','both'), map(sorted, groups))))


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    for name in ('original', 'current', 'state', 'database', 'output'):
        cli.add_argument(name, type=Path)
    args = cli.parse_args()
    result = convert(json.loads(args.original.read_bytes())['roads'],
                     json.loads(args.current.read_bytes())['roads'],
                     json.loads(args.state.read_bytes()), args.database)
    args.output.write_text(json.dumps(result, indent=1)+'\n')
