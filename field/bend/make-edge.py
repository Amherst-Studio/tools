"""Copy ONLY the visual grass strip into the color page upload."""
import json, struct, sys, runpy
from pathlib import Path
here=Path(__file__).resolve().parent
d=json.loads((here/'1094.json').read_text())
a=runpy.run_path(str(here/'edge.py'))
assert list(a['targets'])==d['indices'] and list(a['donors'])==d['donors']
assert a['sha'](a['rgb'].tobytes())==d['before'] and a['sha'](a['after'].tobytes())==d['after']
assert len(d['indices'])==133 and d['key']==[4,-8]
record=b'BE01'+b''.join(struct.pack('<HH',k,v)for k,v in zip(d['indices'],d['donors']))
dest=Path('Unity/Assets/Resources/BendEdge.bytes')
if '--create' in sys.argv:
    with dest.open('xb') as f:f.write(record)
assert dest.read_bytes()==record
print('BendEdge 1094',d['after'])
