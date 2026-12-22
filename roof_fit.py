"""Shared local-coordinate decomposition and lidar plane fitting."""
from itertools import combinations
import numpy as np
from shapely import contains_xy

survey=np.memmap('native/data/survey.bin',dtype='<i2',mode='r',shape=(3900,5500))
def ground(x,z):
    u,v=(x+10800)/6,(z+9300)/6
    i,j=int(u),int(v)
    return float(np.array([1-v+j,v-j])@survey[j:j+2,i:i+2]@np.array([1-u+i,u-i])*.05)
def round2(v):return round(float(v),2)
def intervals(points):
    out=[]
    for p in sorted(points):
        if not out or p-out[-1][0]>.68:out.append([p])
        else:out[-1].append(p)
    return np.array([round2(np.mean(g)) for g in out])
def decompose(poly):
    # Snap successive course edges to the principal directions and choose
    # broad, non-overlapping rectangles, leaving tiny bay offsets as trim.
    x,z=map(intervals,poly.exterior.coords.xy)
    a,b=np.meshgrid((x[1:]+x[:-1])*.5,(z[1:]+z[:-1])*.5)
    occupied=contains_xy(poly,a,b)
    result=[]
    for i in range(7):
        best=0
        for l,r in combinations(range(len(x)),2):
            for t,b in combinations(range(len(z)),2):
                if not occupied[t:b,l:r].all():continue
                w,d=x[r]-x[l],z[b]-z[t]
                score=w*d*min(1,min(w,d)/4.0)
                if score>best:best=score;region=l,r,t,b
        if best<1:break
        l,r,t,b=region
        occupied[t:b,l:r]=False
        result.append([float(x[l]),float(z[t]),float(x[r]),float(z[b])])
    return result
def fit(p,pts,q,ref):
    l,t,r,b=p
    u,v,h=pts.T
    mask=(u>l+.15)&(u<r-.15)&(v>t+.15)&(v<b-.15)&(h>1.5)&(h<13.9)
    mask&=q
    u,v,h=pts[mask].T
    # Ten independent cross sections per metre would overweight the scan
    # direction. Clip large deviations (canopy, chimneys and stray returns).
    candidates=[]
    n=len(h)
    if n>=12:
        for axis,coord,left,right in [(0,v,t,b),(1,u,l,r)]:
            span=right-left
            if span>18:continue
            shift=np.linspace(-min(.18*span,1.3),min(.18*span,1.3),9)+.5*(left+right)
            pitches=np.arange(.12,.99,.06)
            D=np.abs(coord[None,None,:]-shift[:,None,None])
            pitch=pitches[None,:,None]
            vals=h[None,None,:]+pitch*D
            peak=np.median(vals,axis=2)
            delta=np.abs(vals-peak[:,:,None])
            cost=np.minimum(delta,.74).mean(axis=2)+.012*abs(shift[:,None]-(left+right)/2)+.004*span
            cost+=np.maximum(0,2.6+pitch[:,:,0]*span/2-peak)*.6
            k,j=np.unravel_index(cost.argmin(),cost.shape)
            # Median absolute residual resists outliers from mature street trees.
            candidates.append((float(cost[k,j]),axis,round2(shift[k]),round2(peak[k,j]),round2(pitches[j]),round2(np.median(delta[k,j]))))
    if candidates:
        _,axis,mid,peak,pitch,error=min(candidates)
        if error<=.55 and 2.55<=peak<=12.25 and peak-pitch*(max(abs(mid-l),abs(mid-r)) if axis else max(abs(mid-t),abs(mid-b)))>1.85:
            return [axis,mid,peak,pitch,n,error]
    axis=int(r-l<b-t)
    span=min(r-l,b-t)
    pitch=.38
    if n>=12:
        ref=np.clip(np.median(h)-span*pitch/4,2.8,8.65)
    return [axis,round2((r+l if axis else b+t)/2),round2(ref+span*pitch/2),pitch,n,None]

def paired(p,pts,train):
    """Search for an extra wing only with training returns.
    A second ridge must explain both sections. Reject very thin strips,
    near-flat surfaces and joints supported by only a few samples.
    """
    l,t,r,b=p
    u,v,y=pts.T
    q=train&(u>l+.15)&(u<r-.15)&(v>t+.15)&(v<b-.15)&(y>1.5)&(y<13.9)
    if q.sum()<108:return
    keep=pts[q]
    a,c,h=keep.T
    options=[]
    for d,axis in enumerate([a,c]):
        span=p[d+2]-p[d]
        if span<7.6:continue
        for f in [.27,.36,.43,.5,.57,.64,.73]:
            cut=round2(p[d]+span*f)
            if min(cut-p[d],p[d+2]-cut)<3.6:continue
            A=p.copy();B=p.copy()
            A[d+2]=B[d]=cut
            score=[]
            for sec,which in [(A,axis<=cut),(B,axis>cut)]:
                if which.sum()<48:break
                fit1=fit(sec,keep,which,4.9)
                orient,m,ridge,slope,n,err=fit1
                if err is None or err>.28 or slope<.17 or n<45:break
                dist=np.abs(h-ridge+slope*np.abs((a if orient else c)-m))
                score.append(np.minimum(dist[which],.9).mean())
            if len(score)==2 and max(score)<.351:
                shapes=sorted([A,B],key=lambda p:-(p[2]-p[0])*(p[3]-p[1]))
                options.append((sum(score)+abs(f-.5)*.12,shapes))
    return min(options)[1] if options else None
