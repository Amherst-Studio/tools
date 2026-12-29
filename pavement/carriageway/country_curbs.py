"""Adjust stone ribbons on a repaired archive, leaving original road data untouched."""
import argparse
import shutil
import os
from collections import defaultdict
import gzip
import heapq
import json
from pathlib import Path
import numpy as np
import shapely as sh
from data import read, roads, rules, survey, tiles, decode, w
from network import A, B, H, L, N, R, U, V, omit
from terrain import height
from curb_inventory import read_codes
from curb_audit import combined, tops

# Positive map z is south. N points right in route order.
WIDTH = .19
OFFSET = .09
RAMP = 3.5


def load_stone(src):
    chunks, keys, indices = [], [], []
    for key, packet, size in tiles(src):
        _, mesh = decode(packet, size)
        ids = np.flatnonzero(mesh[1, :, 0, 0] == -14)
        if ids.size:
            chunks.append(mesh[:, ids])
            keys.extend([key]*len(ids))
            indices.append(ids)
    return np.concatenate(chunks, axis=1), np.array(keys), np.concatenate(indices)


def near(tree, geom, distance):
    result = np.zeros(len(geom), bool)
    selected, _ = tree.query(geom, predicate='dwithin', distance=distance)
    result[selected] = True
    return result


def locked(keep, unknown):
    sites = [sh.Point(x, z).buffer(radius, quad_segs=64) for _, x, z, radius in keep['places']]
    fixed = np.array([i in omit or name in keep['streets'] for i, (name, _, _) in enumerate(roads)])
    # Preserve the full measurement band, including returns at neighbouring junctions.
    mask = fixed[R] | np.isin(R, unknown)
    lines = sh.linestrings(np.stack([A[mask], B[mask]], 1))
    sites.extend(sh.buffer(lines, H[mask].max(1)+1.42, quad_segs=24))
    return sh.STRtree(sites), fixed


def match_panels(t, keys, idx):
    """Recognise only intact four-quad walkways.mjs profiles, never slab walls or cut caps."""
    v = np.rint((t[1, :, :, 2]*4 % 1-.008)*1000/.984).astype(int)
    low, high = v.min(1), v.max(1)
    i = np.flatnonzero((low == 237) & (high == 488))
    i = i[i+7 < len(v)]
    for n, (a, b) in enumerate(zip([237,488,551,878], [488,551,878,985])):
        for k in (2*n, 2*n+1):
            j = i+k
            i = i[(low[j] == a) & (high[j] == b) & (keys[i] == keys[j]) & (idx[j] == idx[i]+k)]
    return i


def remove_wrong(stone, codes, sites, fixed, road_tree):
    t, keys, idx = stone
    starts = match_panels(t, keys, idx)
    # Opposite ends of a long side on the top deck.
    top = t[0, starts+4][:, :, [0, 2]].astype(float)
    mid = (top[:, 0]+top[:, 2])*.5
    along = top[:, 1]-top[:, 0]
    a, j = road_tree.query(sh.points(mid), predicate='dwithin', distance=H.max()+1)
    rel = mid[a]-A[j]
    s = np.clip((rel*U[j]).sum(1)/L[j], 0, 1)
    delta = rel-s[:, None]*V[j]
    side = np.where((delta*N[j]).sum(1) > 0, 2, 1)
    gap = np.linalg.norm(delta, axis=1)-H[j, 0]-s*(H[j, 1]-H[j, 0])
    match = (abs(gap-.234) < .55) & (abs((along[a]*U[j]).sum(1)) > .9*np.linalg.norm(along[a], axis=1))
    protect = fixed[R[j]] | (codes[R[j]] < 0) | ((codes[R[j]] & side) != 0)
    drop = np.zeros(len(starts), bool)
    drop[a[match & ~protect]] = True
    drop[a[match & protect]] = False
    footprint = sh.convex_hull(sh.multipoints(t[0, starts[:, None]+np.arange(8)]
                                           .reshape(-1, 24, 3)[:, :, [0, 2]]))
    drop &= ~near(sites, footprint, .01)
    # A cut abutting retained masonry needs a transition on the *removed*
    # side. Use the original stones so the first cross section stays welded.
    edited = starts[drop]
    remove = (edited[:, None]+np.arange(8)).ravel()
    remaining = np.delete(t, remove, axis=1)
    replacement = taper_existing(t, edited, remaining, keys)
    delete = defaultdict(set)
    for key, index in zip(keys[remove], idx[remove]):
        delete[str(key)].add(int(index))
    return delete, remaining, replacement


def smooth(u):
    u = np.clip(u, 0, 1)
    return u*u*(3-2*u)


def taper_existing(t, edited, remaining, keys):
    """Propagate along connected original panels only, including cross-tile joins."""
    add = defaultdict(list)
    if not len(edited):
        return add
    deck = t[0, edited+4, :2].astype(float)
    def vertex(xyz):
        x, z = np.rint(xyz[..., [0, 2]]*1000).astype(np.int64).T
        return x*100000000+z

    edges = vertex(deck.reshape(-1, 3)).reshape(-1, 2)
    # Match the upper rail in three dimensions. A wall below a bridge
    # must not anchor a curb on the bridge deck.
    retained = sh.STRtree(sh.points(remaining[0].reshape(-1, 3)[:, [0, 2]]))
    points = deck.reshape(-1, 3)
    a, b = retained.query(sh.points(points[:, [0, 2]]), predicate='dwithin', distance=.001)
    hits = points[a, 1]-remaining[0].reshape(-1, 3)[b, 1]
    anchors = np.unique(edges.ravel()[a[abs(hits) < .002]])
    adjacent = defaultdict(list)
    for (a, b), length in zip(edges, np.linalg.norm(deck[:, 0]-deck[:, 1], axis=1)):
        adjacent[a].append((b, length))
        adjacent[b].append((a, length))
    dist = defaultdict(lambda: RAMP)
    queue = [(0., a) for a in anchors]
    heapq.heapify(queue)
    while queue:
        d, a = heapq.heappop(queue)
        if d >= dist[a]:
            continue
        dist[a] = d
        for b, length in adjacent[a]:
            if d+length < dist[b]:
                heapq.heappush(queue, (d+length, b))
    scale = smooth(1-np.array([[dist[a], dist[b]] for a, b in edges])/RAMP)
    selected = np.flatnonzero(scale.max(1) > 0)
    rise = deck[selected, :, 1]-height(deck[selected][:, :, [0, 2]], False)
    for i, delta in zip(selected, rise*(1-scale[selected])):
        first = edited[i]
        piece = t[:, first:first+8].copy()
        at_end = piece[1, :, :, 1] > piece[1, 0, :, 1].mean()
        piece[0, :, :, 1] -= np.where(at_end, delta[1], delta[0])
        add[str(keys[first])].append(piece)
    return add


def access(streets):
    """Access mouths from the drive survey, service lines and the fitted house approaches."""
    with gzip.open(w.parent/'town/streets/data/survey.json.gz') as f:
        drives = [sh.Polygon(np.reshape(p, (-1, 2))) for _, p, _ in json.load(f)['drive']]
    drives.extend(sh.LineString(np.reshape(p, (-1, 2))).buffer(1.8)
                  for _, kind, p in read(w/'map.json')['roads'] if kind == -1 and len(p) >= 4)
    for square in read(streets/'streets.json')['squares']:
        for row in read(streets/square['file'])['walks']:
            if row.get('kind') == 'drive':
                drives.append(sh.Polygon(np.reshape(row['p'], (-1, 2))))
    return sh.STRtree(drives)


def sections(selected, side):
    """Interpolate the released half-width, mitering consecutive segment offsets."""
    start, end = N.copy(), N.copy()
    i = np.flatnonzero((R[:-1] == R[1:]) & (B[:-1] == A[1:]).all(1))
    denom = 1+(U[i]*U[i+1]).sum(1)
    join = (N[i]+N[i+1])/np.maximum(denom[:, None], .75)
    start[i+1] = end[i] = join
    # Interpolate in steps of at most 1.6 m along the centre line.
    count = np.ceil(L[selected]/1.6).astype(int)
    j = np.repeat(selected, count)
    k = np.arange(len(j))-np.repeat(count.cumsum()-count, count)
    s = (k[:, None]+np.arange(2))/np.repeat(count, count)[:, None]
    rails = []
    for offset in [OFFSET, OFFSET+WIDTH]:
        a = A[j]+side*start[j]*(H[j, :1]+offset)
        b = B[j]+side*end[j]*(H[j, 1:]+offset)
        rails.append(a[:, None]+(b-a)[:, None]*s[:, :, None])
    return j, np.stack(rails, axis=2)


def road_clear(j, p, road_tree, codes):
    # Test the entire footprint against neighbouring segments. A linear
    # radius takes its maximum at one of the projected panel extremes.
    ok = np.ones(len(j), bool)
    footprints = sh.polygons(p.reshape(-1, 4, 2)[:, [0, 2, 3, 1]])
    for first in range(0, len(j), 15000):
        a, b = road_tree.query(footprints[first:first+15000], predicate='dwithin', distance=H.max()+2)
        a += first
        rel = p[a].reshape(-1, 4, 2)-A[b, None]
        proj = np.clip((rel*U[b, None]).sum(2)/L[b, None], 0, 1)
        radii = H[b, :1]+proj*(H[b, 1:]-H[b, :1])
        distance = sh.distance(footprints[a], road_tree.geometries[b])
        margin = np.where(R[j[a]] == R[b], -.03, np.where(codes[R[b]] <= 0, 1.4, .2))
        ok[a[distance < radii.max(1)+margin]] = False
    return ok


def ramps(j, p, good):
    """Distance from each end of an uninterrupted run. No vertical terminal face."""
    ids = np.flatnonzero(good)
    if not len(ids):
        return ids, np.empty((0, 2))
    lengths = np.linalg.norm(p[ids, 1]-p[ids, 0], axis=2).mean(1)
    split = (np.diff(ids) != 1) | (np.diff(R[j[ids]]) != 0)
    split |= (np.abs(p[ids[1:], 0]-p[ids[:-1], 1]) > .0001).any((1, 2))
    start = np.flatnonzero(np.r_[True, split])
    end = np.r_[start[1:], len(ids)]
    cumulative = np.r_[0, lengths.cumsum()]
    position = np.column_stack([cumulative[:-1], cumulative[1:]])
    left = position-np.repeat(cumulative[start], end-start)[:, None]
    right = np.repeat(cumulative[end], end-start)[:, None]-position
    long_enough = np.repeat(cumulative[end]-cumulative[start], end-start) >= RAMP
    return ids[long_enough], smooth(np.minimum(left, right)[long_enough]/RAMP)


def blocks(p, ramp, side):
    # Match the existing curb atlas. The top is about 11 cm after Kerb17.
    ground = height(p, False)
    xz = p[:, :, [0, 0, 1, 1]]
    y = ground[:, :, [0, 0, 1, 1]] + np.stack(
        [-.065+0*ramp, .065*ramp, .065*ramp, -.065+0*ramp], axis=2)
    pos = np.stack([xz[..., 0], y, xz[..., 1]], axis=-1)
    tex = np.empty_like(pos)
    tex[..., 0] = -14
    panel = np.floor(p[:, 0, 0]).astype(int) @ [7, 17] % 8
    tex[..., 1] = ((panel % 2)[:, None, None]+np.array([.004, .996])[None, :, None])/2
    tex[..., 2] = ((panel//2)[:, None, None]+.008+.984*np.array([.237, .551, .878, .985]))/4
    # Each successive quad follows the cross-section. Reverse the winding on the right.
    order = np.array([[0,4,5], [5,1,0]])
    if side > 0:
        order = order[:, ::-1]
    triangles = np.concatenate([order+n for n in range(3)])
    return np.stack([pos, tex]).reshape(2, len(p), 8, 3)[:, :, triangles].astype('<f4')


def fit_runs(j, p, footprint, ok, previous):
    """Reserve the panels emitted on the first side before tapering the second."""
    # A road can loop back into its own junction. Left and right are local
    # to each segment, so their ribbons can meet even on the same route.
    # Leave 1 cm for rounding when the mesh is packed to float32.
    ok = ok & ~near(previous, footprint, .01)
    a, b = sh.STRtree(footprint).query(footprint, predicate='intersects')
    clash = (a < b) & ok[a] & ok[b] & ((b-a > 1) | (R[j[a]] != R[j[b]]))
    ok[a[clash]] = ok[b[clash]] = False
    return ramps(j, p, ok)


def plan(stone, codes, sites, fixed, streets):
    road_tree = sh.STRtree(sh.linestrings(np.stack([A, B], 1)))
    delete, existing, add = remove_wrong(stone, codes, sites, fixed, road_tree)
    if add:
        existing = np.concatenate([existing, *(m for parts in add.values() for m in parts)], axis=1)
    _, top = tops(existing)
    old = sh.STRtree(sh.polygons(top))
    # A retained end may bound a drive or a custom walk. Reserve a full
    # ramp length for it, so the two different profiles never butt together.
    from panels3 import ends
    terminals = sh.STRtree([sh.LineString(end[:, [0, 2]])
                           for end in ends(existing, np.arange(existing.shape[1]), True)])
    drives = access(streets)
    crossings = sh.STRtree([sh.Point(x, z) for _, x, z, tags in survey['points']
                            if tags.get('highway') == 'crossing'])
    previous = sh.STRtree([])
    for side, flag in [(-1, 1), (1, 2)]:
        selected = np.flatnonzero((codes[R] > 0) & ((codes[R] & flag) != 0) & ~fixed[R])
        if not len(selected):
            continue
        j, p = sections(selected, side)
        span = p[:, 1]-p[:, 0]
        ok = ((span*U[j, None]).sum(2) > .005).all(1) & (np.linalg.norm(span, axis=2).max(1) < 2.5)
        footprint = sh.polygons(p.reshape(-1, 4, 2)[:, [0, 2, 3, 1]])
        ok &= sh.is_valid(footprint)
        for tree, distance in [(sites, .05), (old, .1), (terminals, RAMP), (drives, .18), (crossings, 2.)]:
            ok &= ~near(tree, footprint, distance)
        ok &= road_clear(j, p, road_tree, codes)
        ids, ramp = fit_runs(j, p, footprint, ok, previous)
        if not len(ids):
            continue
        if side == -1:
            previous = sh.STRtree(footprint[ids])
        mesh = blocks(p[ids], ramp, side)
        cells = np.floor(p[ids].mean((1, 2))/144).astype(int)
        keys, which = np.unique(cells, axis=0, return_inverse=True)
        order = np.argsort(which, kind='stable')
        for (x, z), part in zip(keys, np.split(order, np.cumsum(np.bincount(which))[:-1])):
            add[f'{x},{z}'].append(mesh[:, part].reshape(2, -1, 3, 3))
        print('side', side, 'new panels', len(ids), flush=True)
    return delete, add


def stage(src, dst, workspace, step=.5):
    """Write to a new, unpublished directory. Refuse a stale survey or a double pass."""
    from build3 import repack
    from curb_strips import bands, flatten
    from verify3 import verify_stage
    from complete3 import pass3
    src, dst = src.resolve(), dst.resolve()
    if not __debug__:
        raise RuntimeError('Run with assertions enabled')
    if dst == src or (dst.exists() and any(dst.iterdir())) or (src/'curb-report.npz').exists():
        raise ValueError('Use a fresh output directory and the original repaired input')
    if read(src/'RoadRules.json')['profile'] != rules['profile']:
        raise ValueError('Road profile differs from the game')
    codes = read_codes(roads)
    unknown = read(Path(__file__).with_name('curbs.json'))['unrecorded']
    sites, fixed = locked(read(workspace/'src/street-keep.json'), unknown)
    streets = workspace/'town/streets/out'
    dst.mkdir(parents=True, exist_ok=True)
    audit_codes = codes.copy()
    audit_codes[unknown] = 0  # Measure these stations separately, never assign geometry.
    stone = load_stone(src)
    print('BEFORE (including preservation controls)', flush=True)
    before = combined(stone[0], bands(src)[0], audit_codes, step)
    delete, add = plan(stone, codes, sites, fixed, streets)
    repack(src, dst, (delete, add))
    del delete, add, stone
    for name in ('RoadRules.json', 'NightLamps.txt', 'paint.bin'):
        shutil.copyfile(src/name, dst/name)
    flatten(src, dst, codes, sites, fixed)
    print('AFTER (including preservation controls)', flush=True)
    after = combined(load_stone(dst)[0], bands(dst)[0], audit_codes, step)
    r, weight = after[:2]
    known = codes[r] >= 0
    from curb_audit import report
    for label, (_, _, masonry, strip) in [('BEFORE', before), ('AFTER', after)]:
        print(label, 'recorded roads only', flush=True)
        for kind, obs in [('stone', masonry), ('strip', strip), ('either', masonry | strip)]:
            print(kind)
            report((r[known], weight[known], obs[known]), codes)
    if not all(np.array_equal(a[~known], b[~known]) for a, b in zip(before, after)):
        raise ValueError('Unrecorded edge changed')
    np.savez(dst/'curb-report.npz', road=r, length=weight, before=before[2], after=after[2],
             strip_before=before[3], strip_after=after[3])
    for obs in (after[2], after[2] | after[3]):
        if weight[known & (obs == codes[r])].sum() < .95*weight[known].sum():
            raise ValueError('Below 95 percent agreement')
    verify_stage(src, dst)
    cwd = Path.cwd()
    try:
        os.chdir(dst)
        pass3(dst, dst, only=True)
    finally:
        os.chdir(cwd)
    print('Curb readback passed', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--workspace', type=Path, default=w.parent)
    args = parser.parse_args()
    stage(args.archive, args.out, args.workspace.resolve())
