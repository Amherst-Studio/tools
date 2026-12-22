"""Counterfactual first-substep limits on observed dry, forward Cherry samples.
No vehicle dynamics are replayed. For the 1-2-2 step cadence, only rows followed
by a single physics tick permit direct comparison with the next logged torque.
"""
import csv
import math
from pathlib import Path


def rows(folder, name):
    with (folder/name).open() as f:
        return [{key:float(v) for key,v in row.items()} for row in csv.DictReader(f)]


def forecast(wheel):
    # Frozen Brookside tire mass, gravity, profile and dry pavement.
    r=wheel['radius_m']
    tread=wheel['rpm']*math.pi*r/30
    slip=1-tread/max(.65,abs(wheel['road_mps']))
    b=max(0,min(1,(slip-.33*.9)/(.85-.33*.9)))
    capacity=r*(max(0,wheel['load_n'])*1.19+14*9.81)
    old=min(1930,capacity)*(1-b*b*(3-2*b))
    cap=.75*14*r*max(0,tread)*6/.01
    return old,min(old,cap)


def study(folder):
    controls=rows(folder,'controls.csv')
    wheels=rows(folder,'wheels.csv')
    assert len(wheels)==4*len(controls)
    print(folder,'pre-tick speed, projected old→new Nm for FR/FL/RR/RL')
    changed=[0]*4
    fits=[]
    active=hold=0
    for i,key in enumerate(controls[1:],1):
        group=wheels[4*(i-1):4*i]
        current=wheels[4*i:4*(i+1)]
        speed=group[0]['speed_mps']
        if key['space'] or key['gas_key']!=-1 or not 0<speed<1.5: continue
        if speed<=.65:
            hold+=1
            continue
        active+=1
        substeps=(i+1)*100//60-i*100//60
        pairs=[]
        for j,w in enumerate(group):
            assert w['grounded']==w['hit']==1 and w['road_mps']>0 and w['wheel']==j
            a,b=forecast(w)
            if substeps==1: fits.append(abs(current[j]['brake_nm']-a))
            changed[j]+=int(b<a-.01)
            pairs.append(f'{a:.1f}→{b:.1f}' if b<a-.01 else f'{a:.1f}')
        print(f"  after {i}, {speed:.4f} m/s, next {substeps} ticks: "+' | '.join(pairs))
    print('  measured states in service band',active,'limited wheel samples',changed,
          'direct-hold states',hold,'single-tick force checks',len(fits),
          'maximum original torque error (Nm)',round(max(fits),4))
    assert max(fits)<.05, 'Mismatch against original controller in a one-tick interval'


if __name__=='__main__':
    for side in ('detail','crawl'):
        study(Path('output/brookside-release-'+side))
