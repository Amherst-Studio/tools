"""Fault injection on in-memory copies of real packed assets. No file writes."""
import argparse
from copy import deepcopy
from pathlib import Path
import sys
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parent))
import guard63 as g

def main():
    a=argparse.ArgumentParser()
    a.add_argument("--before",type=Path,default=Path(".source-versions/hearth-release-01"))
    a.add_argument("--after",type=Path,default=Path("."))
    a.add_argument("--proposal",type=Path,default=g.HERE if (g.HERE/"setback.json").exists() else Path("scripts/field/ridge"))
    a.add_argument("--details",type=Path)
    args=a.parse_args()
    details=args.details or args.proposal
    masonry=g.detail_mesh(details,"wall")
    border=g.detail_mesh(details,"border")
    site=g.Site(g.survey(args.proposal/"setback.json"),g.read(args.before/g.LOTS)["63"])
    old=g.world(args.before)
    original=g.world(args.after)
    f0=g.distant(args.before)
    f1=g.distant(args.after)
    x,allnear,w=g.extract(old,original,f0,f1,site,masonry)
    ng=args.proposal/"garden.mjs"
    n=g.garden_suffix(ng,allnear)
    g.check_border(n,border,site)
    g.wall_checks(masonry,site,args.before)
    f=g.ridge(args.after)
    m0=g.pages(args.before)[1]
    m1=g.pages(args.after)[1]
    g.check_mask(site,m0,m1)
    g.check_site(args.before,old,site,x,n,f,w,packed=True)
    errors=[]
    def reject(reason,probe):
        try:probe()
        except ValueError as exc:
            g.require(reason in str(exc),f"expected {reason}, got {exc}")
            errors.append(reason)
        else:raise ValueError("accepted mutation: "+reason)
    def scene(label,edit):
        key,meta,ground,mesh=original
        clone=[key,deepcopy(meta),ground,mesh.copy()]
        edit(clone)
        reject(label,lambda:g.extract(old,clone,f0,f1,site,masonry))
    def change_face(scene,i):
        scene[3][0,i,0,0]+=.08
    scene("pre-owner",lambda a:change_face(a,9234))
    scene("curb and neighboring",lambda a:change_face(a,9235+allnear.shape[1]))
    scene("public paths",lambda a:change_face(a,-1))
    scene("prop or parked vehicle",lambda a:a[1][0].append([47,462,-14,-1345,0,1,1,1]))
    scene("unrelated solid",lambda a:a[1][1][-1].__setitem__(0,100))
    scene("signs or routes",lambda a:a[1][2].append([0,0]))
    c=f1[1].copy()
    c[1,4,1,0]+=.05
    reject("neighbor distant mirror",lambda:g.extract(old,original,f0,(f1[0],c),site,masonry))
    for name,edit in [
        ("curb occupancy",(1,1,1)),("public sidewalk",(1,1,3)),
        ("missing new protection",np.argwhere(m1[:,:,1]>m0[:,:,1])[0].tolist()+[1])]:
        c=m1.copy();c[tuple(edit)]^=1
        reject("unexpected mask",lambda:g.check_mask(site,m0,c))
        errors[-1]=name
    c=allnear.copy();c[1,-1,0,1]+=.03
    reject("tree crowns",lambda:g.garden_suffix(ng,c))
    # Use a fixed suffix to locate 1014 independently from the guard's path split.
    w1=original[3].shape[1]-(32460-28848)
    w0=w1-masonry.shape[1]
    scene("wall 1014 emitter mismatch",lambda a:change_face(a,w0))
    scene("wall 1014 emitter mismatch",lambda a:change_face(a,w1-1))
    scene("public paths and neighbors",lambda a:change_face(a,w0-1))
    scene("public paths and neighbors after 1014",lambda a:change_face(a,w1))
    def color(a):a[3][1,w0+4,1,2]+=.01
    scene("wall 1014 emitter mismatch",color)
    # The first five solids become the fitted floor and its nine rear guards.
    scene("unrelated solid",lambda a:a[1][1][len(x)+12-5].__setitem__(2,.03))
    c=list(old);c[3]=old[3].copy();change_face(c,27132)
    reject("original wall 1014",lambda:g.extract(c,original,f0,f1,site,masonry))
    c=n.copy();c[0,-1,2,2]+=.12
    reject("border registration",lambda:g.check_border(c,border,site))
    c=masonry.copy();c[0,:,:,1]+=.75
    reject("wall grade",lambda:g.wall_checks(c,site,args.before))
    c=masonry.copy();c[1,0,1,0]+=.005
    reject("review measured 1014 emitter",lambda:g.wall_checks(c,site,args.before))
    def actor(label,edit):
        q=[deepcopy(x),n.copy(),f.copy(),w.copy()]
        edit(q)
        reject(label,lambda:g.check_site(args.before,old,site,*q,packed=True))
    actor("missing rail contacts",lambda q:q[0].__delitem__(slice(2,None)))
    actor("anchor",lambda q:q[0][0].__setitem__(0,q[0][0][0]+.02))
    def drive(q):q[1][1,np.flatnonzero(q[1][1,:,0,0]==-2)[2],0,1]+=.07
    actor("989 original asphalt",drive)
    def roof(q):q[2][0,np.flatnonzero(q[2][1,:,0,0]==-10)[0],0,1]+=.035
    actor("distant vertex or UV drift",roof)
    def walk(q):q[3][0,-1,0,1]+=.02
    actor("ground gap",walk)
    def tread(q):
        # Same failure at both distances tests geometric coverage, independent of LOD parity.
        for v in q[1:3]:
            hit=np.flatnonzero((v[1,:,0,0]==-30)&(v[0,:,0,1]<site.base-1))
            v[0,hit[v[0,hit,0,1]==v[0,hit,0,1].min()],:,1]+=.1
    actor("rear tread elevations",tread)
    print(f"Verified {len(errors)} rejected in-memory mutations of real game data",errors)

if __name__=="__main__":main()
