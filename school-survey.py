"""Fit individual wing elevations at Amherst Regional High and Middle.
Run roof-points.py landmarks first. Coordinates below are meters along the
building axes. Plan breaks use OSM, MassGIS 2025 and USGS returns. Heights
are absolute, in meters relative to the game datum. No image is shipped.
"""
from pathlib import Path
import json,numpy as np
source='USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018'
data=np.load(Path('.cache/roof-scan')/source/'landmarks.npy',mmap_mode='r')
# Select the interior of each roof, away from edges, trees and rooftop equipment.
roofs={
 'high': (224.5,1082.2,-.2685,{
    'southHall':(2,-5,38,27),'south':(-62,-22,-8,-3),'sports':(-115,-33,-73,-12),
    'west':(-134,-43,-123,-21),'labs':(-76,-76,-6,-53),'north':(-64,-119,-7,-108),
    'northEdge':(-75,-128,-71,-92),'connector':(-59,-106,-2,-99),
    'eastWing':(11,-128,33,-40),'eastLink':(2,-125,7,-83),'eastEnd':(38,-127,71,-101),
    'annex':(36,-57,45,-40),'eastBridge':(4,-66,7,-43)
 }),
 'middle':(372.6,699.5,-.455,{
    'classrooms':(2,-17,86,-3),'library':(25,-52,45,-26),'entrance':(-7,-47,-3,-31),
    'hall':(26,-176,49,-135),'wings':(7,-173,17,-141),'east':(55,-173,63,-142),
    'northLink':(14.3,-134,15.5,-123),'theater':(19,-112,26,-99),
    'lowEnd':(51,-112,56,-99),'service':(0,-172,4,-161)
 })
}
dest={'source':source,'datum':95}
for name,(x,z,a,patches) in roofs.items():
    samples=data[(np.abs(data[:,0]-x)<180)&(np.abs(data[:,1]-z)<222)&(data[:,3]==1)&(data[:,4]==1)]
    dx=samples[:,0]-x;dz=samples[:,1]-z
    u=dx*np.cos(a)+dz*np.sin(a);v=-dx*np.sin(a)+dz*np.cos(a)
    h=samples[:,2]-95
    fits={}
    for label,(l,t,r,b) in patches.items():
        q=h[(u>=l)&(u<r)&(v>=t)&(v<b)]
        assert len(q)>12,(label,len(q))
        vals=np.round(np.percentile(q,[10,50,90]),2).tolist()
        fits[label]={'height':vals[1],'bounds':[l,t,r,b],'returns':len(q),'p10':vals[0],'p90':vals[2]}
        print(name,label,len(q),vals)
    dest[name]={'origin':[x,z,a],'fits':fits}
Path('src/school-survey.json').write_text(json.dumps(dest,indent=2)+'\n')
