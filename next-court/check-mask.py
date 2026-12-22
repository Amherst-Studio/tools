"""From project root run .cache/alignment/tools/bin/python -B scripts/next-court/check-mask.py.
Use --stage with a survey directory to test against the Courtyard snapshot."""
import argparse,json,subprocess
from pathlib import Path
import numpy as np
import shapely as sh
ap=argparse.ArgumentParser()
ap.add_argument('--stage',action='store_true')
ap.add_argument('--grove',action='store_true')
ap.add_argument('--after',type=Path,help='Grove Assets directory for whole-file preservation checks')
ap.add_argument('--survey',type=Path,default=Path('scripts/next-court'))
args=ap.parse_args()
source=Path('scripts/next-court')
cmd=['node',str(Path(__file__).with_name('check-mask.mjs'))]
if args.stage:cmd.append('--stage')
if args.grove:
 assert not args.stage
 cmd.append('--grove')
if args.after:
 assert args.grove and not args.stage
 cmd.extend(['--after',str(args.after)])
x,z,changed,substrate=np.array(json.loads(subprocess.check_output(cmd))).T
assert len(x)==829
def read(path):return json.loads(path.read_bytes())
# A 0.5 m bilinear kernel plus GroundMix's maximum UV displacement of
# .00093*144/2 covers both native 1024 and 512 render-texture pages.
support=.5+.00093*144/2
shapes=[read(source/(s+'.json'))for s in ('lot-east','east')]
shapes.extend(read(args.survey/(s+'.json'))for s in ('lot-exit','throat'))
pieces=[sh.union_all(sh.polygons(o['triangles']))for o in shapes]
for o in shapes[2:]:
    pieces.append(sh.LineString(o['nodes']).buffer(o['halfWidth']+.002,quad_segs=32))
cover=sh.union_all(pieces,grid_size=.00001).buffer(.00005)
exposed=~sh.contains_xy(cover,x,z)
footprint=sh.box(x-support,z-support,x+support,z+support)
fringe=~sh.covers(cover,footprint)
# Never replace antialiased pixels belonging to the retained main road.
retained=fringe & ~substrate.astype(bool)
assert set(zip(x[retained],z[retained]))=={(186.75,-435.75),(187.25,-435.75)}
assert exposed.sum()==71
assert np.array_equal(changed.astype(bool),fringe & ~retained)
assert np.all(changed[exposed])
assert np.all(changed[z>=-432]==0)
# Sample the entire original 5510 line, including both endpoints, exactly
# where its single tan graphic previously crossed the new surfaces.
track=sh.LineString([(161.7,-406.1),(165.9,-435.3),(191.7,-433.6)])
assert track.difference(cover).is_empty
print(dict(mode='stage'if args.stage else 'live',affected=len(x),exposed=int(exposed.sum()),
           edge=int(changed.sum()-exposed.sum()),roadBlendKept=int(retained.sum()),
           coveredLength=round(track.length,3),changed=int(changed.sum())))
