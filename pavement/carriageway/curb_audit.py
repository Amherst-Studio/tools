"""Count both edges together at equally weighted sub-metre cross sections."""
import numpy as np
import shapely as sh
from network import A, H, L, N, R, U
from terrain import height


def sections(codes, step=.5):
    selected = np.flatnonzero(codes[R] >= 0)
    count = np.ceil(L[selected] / step).astype(int)
    j = np.repeat(selected, count)
    weight = L[j] / np.repeat(count, count)
    distance = (np.arange(len(j)) + .5 - np.repeat(count.cumsum()-count, count))*weight
    radius = H[j, 0] + (H[j, 1]-H[j, 0])*distance/L[j]
    return j, A[j]+distance[:, None]*U[j], radius, weight


def tops(mesh):
    """Upward stone, excluding vertical skirts and stones below grade."""
    v = mesh[0].astype(float)
    n = np.cross(v[:, 1]-v[:, 0], v[:, 2]-v[:, 0])
    ids = np.flatnonzero((mesh[1, :, 0, 0] == -14) & (n[:, 1] > .7*np.linalg.norm(n, axis=1)))
    xy = v[ids][:, :, [0, 2]]
    rise = v[ids, :, 1]-height(xy, False)
    # In the full Kerb17 band, 16 mm baked projects to over 30 mm.
    ok = (rise.max(1) > .016) & (rise.min(1) <= .25)
    return ids[ok], xy[ok]


def raised(triangles, normal, edge, y):
    """Test the middle of each positive-length chord after clipping to the edge band."""
    d = triangles-edge[:, None]
    a = d[:, :, 0]*normal[:, 1:]-d[:, :, 1]*normal[:, :1]
    b = (d*normal[:, None]).sum(2)
    # Intersections with the two edges straddling the transverse plane.
    cross = (a < 0) != (np.roll(a, -1, axis=1) < 0)
    valid = np.flatnonzero(cross.sum(1) == 2)
    i, k = np.where(cross[valid])
    i = valid[i]
    l = (k+1) % 3
    f = a[i, k]/(a[i, k]-a[i, l])
    x = (b[i, k]+f*(b[i, l]-b[i, k])).reshape(-1, 2)
    lo = np.maximum(-.4, x.min(1))
    hi = np.minimum(1.35, x.max(1))
    keep = hi-lo > 1.e-5
    if y is None:
        return valid[keep]
    u = (y[i, k]+f*(y[i, l]-y[i, k])).reshape(-1, 2)[keep]
    x, result = x[keep], valid[keep]
    mid = ((lo+hi)*.5)[keep]
    surface = u[:, 0]+(u[:, 1]-u[:, 0])*(mid-x[:, 0])/(x[:, 1]-x[:, 0])
    rise = surface-height(edge[result]+mid[:, None]*normal[result], False)
    return result[(rise >= .03) & (rise <= .25)]


def measure(mesh, codes, step=.5, band=None):
    """Stone and raised rendering strips are counted separately at identical stations."""
    if band is None:
        ids, xy = tops(mesh)
        y = mesh[0, ids, :, 1].astype(float)
        up = y-height(xy, False)
        y += np.where((up > .015) & (up < .24), up*(1-up/.24), 0)
    else:
        # RoadFurniture places the outer band at exactly +50 mm.
        xy, y = band, None
    tree = sh.STRtree(sh.polygons(xy))
    j, p, h, weight = sections(codes, step)
    seen = np.zeros(len(j), np.int8)
    for start in range(0, len(j), 40000):
        k = slice(start, start+40000)
        for flag, side in [(1, -1), (2, 1)]:
            normal = N[j[k]]*side
            edge = p[k]+normal*h[k, None]
            lines = sh.linestrings(np.stack([edge-.4*normal, edge+1.35*normal], 1))
            hit, shape = tree.query(lines, predicate='intersects')
            if len(hit):
                ok = raised(xy[shape], normal[hit], edge[hit], None if y is None else y[shape])
                seen[start+hit[ok]] |= flag
    return R[j], weight, seen


def combined(mesh, band, codes, step=.5):
    roads, length, stone = measure(mesh, codes, step)
    _, _, outer = measure(None, codes, step, band)
    for label, observed in [('stone', stone), ('strip', outer), ('either', stone | outer)]:
        print(label, flush=True)
        report((roads, length, observed), codes)
    return roads, length, stone, outer


def report(result, codes):
    road, weight, seen = result
    want = codes[road]
    correct = seen == want
    for code in [0, 1, 2, 3, None]:
        mask = want == code if code is not None else np.ones(len(seen), bool)
        length = weight[mask].sum()
        if not length:
            continue
        bad = mask & ~correct
        print(code, 'km', round(length/1000, 3), 'mismatch km', round(weight[bad].sum()/1000, 3),
              'agreement', round(100*weight[mask & correct].sum()/length, 3),
              'affected roads', len(np.unique(road[bad])), 'of', len(np.unique(road[mask])))
