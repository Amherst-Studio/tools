"""Retire elevated outer shoulder strips replaced by ground or modelled stone."""
import struct
import numpy as np
import shapely as sh

from network import A, B, H, L, R, U, V
from roads3 import active, offsets


def bands(src):
    packets = [(points[k == 3], ix[k == 3]) for _, _, k, points, ix in active(src)
               if (k == 3).any()]
    if not packets:
        return np.empty((0, 3, 2)), np.array([], int)
    return tuple(np.concatenate(arrays) for arrays in zip(*packets))


def retire(points, codes, sites, fixed):
    """Select only type 3 on matched ground roads. Preserve ambiguous ties."""
    tree = sh.STRtree(sh.linestrings(np.stack([A, B], 1)))
    suppress = np.zeros(len(points), bool)
    for at in range(0, len(points), 40000):
        p = points[at:at+40000]
        center = p.mean(1)
        k, j = tree.query(sh.points(center), predicate='dwithin', distance=H.max()+1.)
        rel = center[k]-A[j]
        s = np.clip((rel*U[j]).sum(1)/L[j], 0, 1)
        # The outer strip is centred 16 mm inside the released half width.
        error = abs(np.linalg.norm(rel-s[:, None]*V[j], axis=1)
                    -H[j, 0]-s*(H[j, 1]-H[j, 0])+.016)
        protect = fixed[R[j]] | (codes[R[j]] < 0)
        mask = np.zeros(len(p), bool)
        mask[k[(error < .45) & ~protect]] = True
        mask[k[(error < .5) & protect]] = False
        candidates = np.flatnonzero(mask)
        hit, _ = sites.query(sh.polygons(p[candidates]), predicate='intersects')
        mask[candidates[hit]] = False
        suppress[at:at+len(p)] = mask
    return suppress


def flatten(src, dst, codes, sites, fixed):
    # Leave the lane records and 9 mm inner pavement edging byte-identical.
    # PaintClean consumes the suppression list at tile load.
    p, ix = bands(src)
    mask = retire(p, codes, sites, fixed)
    old = np.array(sorted(offsets(src/'paintfix.bin')), dtype=np.int64)
    all_ids = np.union1d(old, ix[mask])
    if len(all_ids) != len(old)+mask.sum():
        raise ValueError('Active paint overlaps suppression list')
    size = (src/'paint.bin').stat().st_size
    header = struct.pack('<IqI', 0x31584650, size, len(all_ids))
    tmp = dst/'paintfix-next.bin'
    tmp.write_bytes(header+all_ids.astype('<i4').tobytes())
    tmp.replace(dst/'paintfix.bin')
    print('retired outer triangles', mask.sum(), flush=True)
