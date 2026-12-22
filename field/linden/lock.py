"""Read-only S-brake audit of native 60 Hz -wheelReplay traces.
Run with zero arguments for three reference drives or pass output directories.
--fail-on-lock exits 1 on any grounded ordinary stop with all wheels <1 rpm
and forward speed >1 m/s. max_rpm cannot diagnose a single slipping wheel.
"""
from argparse import ArgumentParser
from csv import DictReader
from itertools import groupby
from math import isfinite
from pathlib import Path


def read(path, keys):
    with path.open() as f:
        return [{k: float(r[k]) for k in keys.split()} for r in DictReader(f)]


def audit(folder):
    a = read(folder/'controls.csv', 'update gas_key space contacts progress_m max_rpm max_motor_nm max_brake_nm')
    b = read(folder/'replay.csv', 'speed_mps motion_ms')
    if len(a) != len(b) or not a or 'AMHERST wheel replay passed' not in (folder/'game.log').read_text():
        raise ValueError(f'{folder}: incomplete wheel replay')
    for i, (r,p) in enumerate(zip(a,b),1):
        r.update(p)
        if (r['update'] != i or abs(r['motion_ms']-1000/60) > .001 or not all(map(isfinite,r.values()))):
            raise ValueError(f'{folder}: unmatched input / timing at update {i}')

    def phase(r):
        if r['space']:
            return 'Space'
        if r['gas_key'] < 0 and r['speed_mps'] > .12 and r['max_brake_nm'] > 0:
            if r['contacts']==4 and r['max_rpm'] < 1:
                return 'S-lock'
            return 'S-brake'
        return 'other'

    print(folder)
    total = 0
    lock = 0
    for tag, segment in groupby(a, key=phase):
        if tag=='other':
            continue
        rows=list(segment)
        start, end=rows[0],rows[-1]
        active=[r for r in rows if r['speed_mps'] > 1]
        if tag.startswith('S-'):
            total+=len(active)
            if tag=='S-lock':
                lock+=len(active)
        print(f"  {tag:7} {int(start['update'])}..{int(end['update'])}  {len(rows)} samples "
              f"({len(active)} above 1 m/s)  {start['speed_mps']:.3f}→{end['speed_mps']:.3f} m/s  "
              f"progress Δ {end['progress_m']-start['progress_m']:.3f} m  "
              f"max RPM {max(r['max_rpm'] for r in rows):.2f}  "
              f"brake {max(r['max_brake_nm'] for r in rows):g} Nm  "
              f"motor {max(r['max_motor_nm'] for r in rows):g} Nm")
    if not total:
        raise ValueError(f'{folder}: no moving service-brake samples')
    print(f'  S-lock above 1 m/s: {lock}/{total} moving service-brake samples')
    return lock


if __name__=='__main__':
    p=ArgumentParser(description=__doc__)
    p.add_argument('folders', type=Path, nargs='*')
    p.add_argument('--fail-on-lock', action='store_true')
    args=p.parse_args()
    paths=args.folders or [Path('output')/run for run in (
        'hawthorn-release-clean','linden-pond-clean','linden-pond-warm')]
    counts=[audit(path) for path in paths]
    raise SystemExit(int(args.fail_on_lock and any(counts)))
