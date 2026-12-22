"""East Pleasant registration. Use pleasant-ortho.mjs and the town landbase.
Fit to two different observations. A painted lane and a paved edge need
not be symmetric. Leave alternate stations out for a separate check.
"""
from amherst_2009 import *
import json,collections,subprocess
from pathlib import Path
root=Path('.cache/east-street')
roads=[a for a in json.load(open('src/map.json'))['roads'] if a[1]>=0]
line=s.LineString(np.array(roads[2529][2]+roads[565][2][2:]).reshape((-1,2)))
def subset(kind,d=45):
 for i,t,p in read(kind,(-180,-908,163,-1842)):
  if p.distance(line)<=d:yield i,t,p
paved=s.union_all([s.make_valid(p) for i,t,p in subset('ROAD') if t=='RD-PAV'])
crossings={id:line.project(s.Point(*roads[id][2][j:j+2])) for id,j in [(717,0),(684,0),(691,len(roads[691][2])-2),(697,len(roads[697][2])-2),(2899,len(roads[2899][2])-2),(2926,0)]}
print('ties',crossings)
dist=np.arange(0,np.floor(line.length),.25)
def pts(t):return s.get_coordinates(s.line_interpolate_point(line,t))
track=pts(dist)
direction=pts(dist+1.5)-pts(np.maximum(0,dist-1.5))
direction/=np.linalg.norm(direction,axis=1)[:,None]
norm=direction[:,::-1]*[-1,1]
aerial=np.frombuffer(subprocess.check_output(['ffmpeg','-loglevel','error','-i',str(root/'survey.jpg'),'-f','rawvideo','-pix_fmt','rgb24','-']),dtype='u1').reshape(4700,1600,3)
offsets=np.arange(-8,8,.1)
uv=track[:,None]+norm[:,None]*offsets[None,:,None]
pix=((uv+[175,1820])*5).astype(int)
rgb=aerial[np.clip(pix[:,:,1],0,4699),pix[:,:,0]].astype(float)
# Each run must show both light stripes, a plausible separation and a
# yellow median between them. Windowed medians limit car and tree shadows.
knots=np.array(line.coords)
along=np.r_[0,np.cumsum(np.linalg.norm(np.diff(knots,axis=0),axis=1))]
train=[]; hold=[]
for k in range(92,len(dist)-156,8):
    m=dist[k]
    if min(abs(m-v) for v in crossings.values())<11:continue
    img=np.median(rgb[k-5:k+6],axis=0)
    light=img.mean(axis=1); chroma=img[:,0]-img[:,2]
    def peak(a,b,channel):
        ind=np.flatnonzero((offsets>=a-.015)&(offsets<=b+.015))
        i=ind[np.argmax(channel[ind])]
        h=np.median(channel[ind])
        v=np.maximum(.0,channel[i-1:i+2]-h)
        return offsets[i]+.1*(v[-1]-v[0])/max(.01,v.sum()),channel[i]-h
    l,lc=peak(-5.4,-3.05,light);r,rc=peak(1.7,3.46,light)
    mid=(l+r)*.5
    # Chroma is broader than a painted stripe in the 15 cm imagery.
    # Estimate its centroid against asphalt either side of the yellow pair.
    radial=np.abs(offsets-mid)
    base=np.median(chroma[(radial>1.12)&(radial<2.18)])
    buff=(radial<.78)*np.clip(chroma-base-3,0,24)
    yc=buff.max()
    y=offsets@buff/max(.001,buff.sum())
    if min(lc,rc)<11 or not 6.25<r-l<7.24 or yc<5 or abs(y-mid)>.43:continue
    x,z=track[k]
    cut=paved.intersection(s.LineString([track[k]-norm[k]*9,track[k]+norm[k]*9]))
    u,v=((s.get_coordinates(cut)-track[k])@norm[k])[[0,-1]]
    if not 8.55<v-u<10.66 or abs(.5*(u+v)-mid)>.63:continue
    (train if (k-92)//8%2 else hold).append([m,x,z,*norm[k],u,v,l,r,y])
assert len(train)>100 and len(hold)>100
A=[];B=[]
def push(row,b,w):
    A.append(row*w);B.append(b*w)
I=np.eye(len(along))
for m,x,z,nx,nz,u,v,l,r,y in train:
    i=np.searchsorted(along,m)-1
    t=(m-along[i])/(along[i+1]-along[i])
    push(I[i]*(1-t)+I[i+1]*t,.32*(u+v)/2+.48*(l+r)/2+.2*y,1)
# Preserve both signal and north-end joins, then regularise the lateral
# offset and its derivatives so very short ways do not make a zigzag.
push(I[0],0,1e4);push(I[-1],0,1e4)
J=np.diff(I,axis=0)/np.diff(along)[:,None]
for p in J:push(p,0,13)
for p in np.diff(J,axis=0):push(p,0,52)
amount=np.linalg.lstsq(A,B,rcond=None)[0]
steps=[]; new=knots.copy()
for i,[x,z] in enumerate(knots):
    if i==0 or i==len(knots)-1:continue
    dx,dz=knots[i+1]-knots[i-1]
    if [x,z]==[-28.5,-1371.1]:
        # Slide along the outgoing leg of Sheerman to preserve the fitted side street.
        du,dv=37.117-x,-1361.157-z
        normal=np.array([du,dv])/np.hypot(du,dv)
    else:normal=np.array([-dz,dx])/np.hypot(dx,dz)
    new[i]=np.round(knots[i]+normal*amount[i],3)
    steps.append([x,z,*new[i]])
assert abs(amount).max()<1.8
def report(rows):
    rows=np.array(rows); m=rows[:,0]
    u,v,l,r,y=rows[:,5:].T
    mid=(l+r)/2
    for k,a in [('aerial',mid),('landbase',(u+v)/2),('yellow',y)]:
        before=np.abs(a);after=np.abs(a-np.interp(m,along,amount))
        print(k,len(a),np.round(np.percentile(before,[50,95,100]),3),np.round(np.percentile(after,[50,95,100]),3))
report(hold)
print('kept',len(train),len(hold),'west shifts',np.round(amount,2))
widths=[]
for m in along:
    bands=[.5*(q[8]-q[7]) for q in train if abs(m-q[0])<40]
    widths.append(round(float(np.median(bands)),3) if bands else 3.48)
widths[0]=widths[-1]=3.48
def rnd(q):return np.round(q,4).tolist()
result=dict(roads=[2529,565],steps=steps,halfTravel=widths,fit=rnd(train),check=rnd(hold),
            fields='station,x,z,nx,nz,west edge,east edge,white west,white east,yellow')
Path('src/pleasant-registration.json').write_text(json.dumps(result,separators=(',',':'))+'\n')
