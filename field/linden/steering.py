"""Read actual 60 Hz -wheelReplay output, retaining all stock pass conditions.
Usage: python3 steering.py output/hawthorn-release-clean [output/linden-release-clean]
For the standard Cherry corner use output/east-final-wheels [new -wheelReplay].
This compares the same route and unmodified controller, not identical key timings.
"""
import csv
from math import ceil, dist, isfinite
from pathlib import Path
from statistics import mean
import sys


def require(test, why):
    if not test:
        raise ValueError(why)


def sample(folder):
    def rows(name):
        with (folder / name).open() as f:
            return [{k: float(v) for k, v in row.items()} for row in csv.DictReader(f)]
    log = (folder / 'game.log').read_text()
    require('AMHERST wheel replay passed' in log and 'brake=True stop=24' in log,
            'Run the native 60 Hz keyboard wheel test through completion first')
    keys, pose = rows('controls.csv'), rows('replay.csv')
    require(len(keys) == len(pose) >= 600, 'input and motion count')
    require(all(k['update'] == i+1 and abs(p['motion_ms'] - 1000/60) < .001
                and all(map(isfinite, (k['front_deg'], k['progress_m'], k['cross_track_m'],
                                       p['edge_m'], p['speed_mps'], p['yaw_deg'])))
                for i, (k, p) in enumerate(zip(keys, pose))), '60 Hz, ordered, finite trace')
    require(all(k['space'] and abs(p['speed_mps']) < .25
                for k,p in zip(keys[-24:], pose[-24:])), 'held stop')
    require(any(k['gas_key'] < 0 and k['max_brake_nm'] > 1500 for k in keys)
            and any(k['max_motor_nm'] > 100 for k in keys), 'powered drive and braking')
    moving = [i for i in range(1,len(keys)) if pose[i]['speed_mps'] > 3]
    require(len(moving) > 500, 'too few moving samples')
    def delta(i):
        return (pose[i]['yaw_deg'] - pose[i-3]['yaw_deg'] + 180) % 360 - 180
    # Three rendered updates at 60 Hz span five .01 s physics steps. This
    # avoids aliasing between alternating one- and two-step steering updates.
    yaw = [abs(delta(i)-delta(i-3))*400 for i in moving if i >= 6]
    angle = [abs(keys[i]['front_deg']-keys[i-1]['front_deg']) for i in moving]
    def p95(series):
        return sorted(series)[ceil(.95*len(series))-1]
    m = dict(updates=len(keys), progress_m=keys[-1]['progress_m'],
             peak_mps=max(p['speed_mps'] for p in pose), min_edge_m=min(p['edge_m'] for p in pose),
             peak_cross_m=max(abs(k['cross_track_m']) for k in keys),
             full_contact=mean(keys[i]['contacts']==4 for i in moving),
             front_step_mean=mean(angle), front_step_p95=p95(angle), front_step_peak=max(angle),
             steps_over_1deg=sum(a>1 for a in angle), yaw_accel_mean=mean(yaw), yaw_accel_p95=p95(yaw))
    print(folder, {k:round(v,4) for k,v in m.items()})
    return m, [(r['east'],r['south']) for r in (pose[0],pose[-1])]


def main(paths):
    require(1 <= len(paths) <= 2, __doc__)
    a, endpoints = sample(paths[0])
    if len(paths)==1:
        return
    b, other = sample(paths[1])
    require(dist(endpoints[0],other[0]) < .05 and dist(endpoints[1],other[1]) < 1.0,
            'different departure or arrival')
    require(abs(a['progress_m']-b['progress_m']) < 1 and abs(a['peak_mps']-b['peak_mps']) < .5,
            'compare equivalent route and speed')
    require(abs(a['updates']-b['updates']) < .05*a['updates'], 'comparable duration')
    require(b['full_contact'] >= a['full_contact']-.002 and b['min_edge_m'] >= a['min_edge_m']-.2
            and b['peak_cross_m'] <= a['peak_cross_m']+.15, 'contact or line regressed')
    require(b['front_step_mean'] <= .8*a['front_step_mean']
            and b['front_step_p95'] <= .9*a['front_step_p95'], 'insufficient rack smoothing')
    require(b['yaw_accel_mean'] <= a['yaw_accel_mean']*1.05, 'body yaw rougher')
    print('PASS on the native route. Front wheel step mean and p95 reduction (%)',
          *[round(100*(1-b[k]/a[k]),1) for k in ('front_step_mean','front_step_p95')])


if __name__ == '__main__':
    main([Path(p) for p in sys.argv[1:]])
