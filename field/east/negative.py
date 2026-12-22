"""After a positive audit, inject individual faults in memory. No file writes."""
from pathlib import Path
from copy import deepcopy
import sys
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parent))
import guard as g

def main():
    args=g.arguments()
    g.require(not args.baseline,'negative probes require a candidate')
    lot,old,current,c0,c1,a,b,meta,owner,runs=g.audit(args)
    passed=[]
    def reject(name,why,fn):
        try:fn()
        except ValueError as ex:
            g.require(why in str(ex),f'unexpected failure for {name} {str(ex)[:180]}')
            passed.append(name)
            return
        raise AssertionError('undetected '+name)
    n=owner.shape[1]
    # Offset relative to the unaffected suffix so count changes cannot
    # accidentally place these faults into freshly appended house detail.
    alt=current[1].copy()
    for j,label in [(13594,'next parcel'),(236501,'detached flowers'),(249021,'wall 1294'),(261173,'mailbox or bed')]:
        i=n+j-g.PREFIX
        alt[0,i,0,0]+=.1
        reject(label,'other eight homes',lambda:g.changed(old,(current[0],alt)))
        alt[0,i]=current[1][0,i]
    corrupt=bytearray(runs);corrupt[-4]^=1
    reject('packet boundary','packet ownership',lambda:g.check_packets(*current,corrupt))
    for j,k,why in [(0,4,'wall orientation'),(1,0,'front railing'),(6,0,'175 garage')]:
        m=deepcopy(c1)
        m[0][1][j][k]+=.03
        reject('collider '+str(j),why,lambda:lot.cell(c0,m))
    for key,j,k,why in [('cars',1,1,'unchanged cars'),('plantings',3,1,'plant 3 measured'),('plantings',2,1,'other plantings')]:
        m=deepcopy(b);m[key][j][k]+=.01
        reject(key+' '+str(j),why,lambda:g.plant_checks(lot,a,m,meta))
    for key,j,k,why in [('floors',4,5,'6009 contacts'),('rails',7,0,'6009 contacts'),('floors',5,0,'another deck')]:
        m=deepcopy(b);m['lots'][key][j][k]+=.1
        reject(key+' '+str(j),why,lambda:g.plant_checks(lot,a,m,meta))
    for slot,y,why,check in [(-2,.01,'surface grade',g.paving),(-17,.01,'surface grade',g.paving),
                              (-30,.01,'entry step level',g.paving),(-10,.01,'lidar slope',g.roof)]:
        m=owner.copy()
        i=np.flatnonzero(m[1,:,0,0]==slot)[0];m[0,i,0,1]+=y
        reject('lift '+str(slot),why,lambda:check(lot,m))
    _,deck,end,_,_=meta['ranges']
    floors=b['lots']['floors'][:5]
    dt=owner[0,deck:end].copy()
    dt[np.max(abs(dt[:,:,1]-floors[4][5]),axis=1)<.0001,:,1]-=.02
    reject('missing bottom tread','missing stair',lambda:g.deck_checks(lot,dt,floors))
    m=owner.copy();m[0,deck-11664,0,0]+=.05
    reject('lost border','unrelated border',lambda:g.gardens(old[1],m,meta['ranges']))
    m=owner.copy();m[1,deck-11664+2922,0,0]+=.05
    reject('recoloured stem','stone or stem palette',lambda:g.gardens(old[1],m,meta['ranges']))
    m=owner.copy();m[0,deck-11664+2921,0,0]+=.05
    reject('dislodged stone','stone or stem placement',lambda:g.gardens(old[1],m,meta['ranges']))
    print(f'East Cherry. Rejected {len(passed)} independent faults in memory.')
if __name__=='__main__':main()
