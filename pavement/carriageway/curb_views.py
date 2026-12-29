"""Draw paired top views of actual archived triangles, in a road-local frame."""
from pathlib import Path
import argparse

import numpy as np
import shapely as sh
from data import decode, read, roads
from network import R, U, N, A, B, H, L
from roads3 import active
from curb_audit import sections, tops
from curb_inventory import read_codes
from terrain import height


def polygon(points, colour):
    coords = ' '.join(f'{x:.1f},{y:.1f}' for x, y in points)
    return f'<polygon points="{coords}" fill="{colour}" stroke="{colour}" stroke-width=".4"/>'


def frame(src, center, axis, scale):
    """Only decode this view and the neighbouring cells that could own seam faces."""
    directory = read(src/'index.bin')
    cell = np.floor(center/144).astype(int)
    cells = {(cell[0]+i, cell[1]+j) for i in range(-1, 2) for j in range(-1, 2)}
    view = [[], [], [], [], []]
    window = sh.box(-1, -1, 501, 293)

    def draw(p, layer, colour):
        q = (p-center) @ axis * scale+[250, 146]
        keep = ((q.max(1) > [0, 0]) & (q.min(1) < [500, 292])).all(1)
        for a in q[keep]:
            clip = sh.Polygon(a).intersection(window)
            if clip.area > .01:
                view[layer].append(polygon(clip.exterior.coords[:-1], colour))

    # The neutral background is the released carriageway outline. No invented scenery.
    ok = np.nonzero((np.minimum(A, B) < center+36).all(1) & (np.maximum(A, B) > center-36).all(1))[0]
    for j in ok:
        ends = np.array([A[j], B[j]])
        vector = N[j]*H[j, :, None]
        draw(np.vstack([ends+vector, (ends-vector)[::-1]])[None], 0, '#374659')
    for _, _, kinds, triangles, _ in active(src, cells):
        for kind, colour in [(0, '#e8e8df'), (1, '#f4ce73'), (2, '#54667a'), (3, '#ff9557')]:
            draw(triangles[kinds == kind], 2 if kind == 3 else 1, colour)
    with (src/'world.bin').open('rb') as f:
        for x, z in sorted(cells):
            item = directory.get(f'{x},{z}')
            if not item:
                continue
            offset, length, size = item
            f.seek(offset)
            _, t = decode(f.read(length), size)
            stone = t[:, t[1, :, 0, 0] == -14]
            if not stone.shape[1]:
                continue
            ids, xy = tops(stone)
            rise = (stone[0, ids, :, 1]-height(xy, False)).mean(1)
            draw(xy[rise < .045], 3, '#8daad0')
            draw(xy[rise >= .045], 4, '#3be1c9')
    return '\n'.join(el for layer in view for el in layer)


def label(x, y, text, size=16, weight=500, colour='#1b3042'):
    return f'<text x="{x}" y="{y}" fill="{colour}" font-size="{size}" font-weight="{weight}">{text}</text>'


def draw_pair(before, after, road, center, direction, code, number, folder):
    side = ['Flat edges', 'Left curb', 'Right curb', 'Both curbs'][code]
    axis = np.stack([direction, [-direction[1], direction[0]]], 1)
    scale = 13
    svg = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 506" width="1080" height="506">',
           '<rect width="1080" height="506" fill="#f3f4ee"/>',
           '<g font-family="Arial, sans-serif">',
           label(30, 40, f'{number:02}    Road {road}   /   {side}', 26, 700),
           label(769, 38, 'Route order runs left to right  →', 17)]
    for src, x, heading in [(before, 30, 'Before'), (after, 550, 'After')]:
        svg.extend([label(x, 79, heading, 19, 700),
                    f'<g transform="translate({x} 96)">',
                    '<rect width="500" height="292" fill="#8fa58d"/>',
                    frame(src, center, axis, scale),
                    '<path d="M18 263v6h65v-6" fill="none" stroke="#fff" stroke-width="3"/>',
                    label(18, 255, '5 m', 14, 700, '#fff'), '</g>'])
    for x, name, colour in [(30, 'Raised strip (+5 cm)', '#ff9557'), (277, 'Stone', '#3be1c9'),
                             (408, 'Lowered stone', '#8daad0'), (611, 'Road', '#374659'),
                             (751, 'Outside road', '#8fa58d')]:
        svg.append(f'<rect x="{x}" y="415" width="20" height="15" fill="{colour}"/>')
        svg.append(label(x+29, 429, name))
    svg.extend([label(30, 477, 'Map readback   /   Plan view of the same 38.5 m window. Ground textures, traffic and buildings omitted.', 16),
                '</g></svg>'])
    (folder/f'road-{road}.svg').write_text('\n'.join(svg)+'\n')


def render(before, after, folder):
    folder.mkdir(exist_ok=True, parents=True)
    codes = read_codes(roads)
    codes[read(Path(__file__).with_name('curbs.json'))['unrecorded']] = 0
    j, positions, _, _ = sections(codes)
    rows = np.load(after/'curb-report.npz')
    if not np.array_equal(R[j], rows['road']):
        raise ValueError('Mismatched section spacing')
    for n, i in enumerate((92, 1335, 251, 723, 612, 525), 1):
        ix = np.where(R[j] == i)[0]
        old = rows['before'][ix] | rows['strip_before'][ix]
        new = rows['after'][ix] | rows['strip_after'][ix]
        # Show a representative changed window. Prefer a transition on the last view.
        changed = ((new == codes[i]) & (old != new)).astype(int)
        score = np.convolve(changed, np.ones(66), mode='same')
        if i == 525:
            score += 22*(np.convolve(new != 3, np.ones(48), mode='same') >= 7)
        a = ix[np.argmax(score-.001*abs(np.arange(len(ix))-len(ix)/2))]
        draw_pair(before, after, i, positions[a], U[j[a]], codes[i], n, folder)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    for arg in ('before', 'after', 'out'):
        cli.add_argument(arg, type=Path)
    args = cli.parse_args()
    render(args.before, args.after, args.out)
