"""Reconstruct the bends leading to Puffer’s Pond. Run after pine-survey.mjs.
Positions are in east/south metres. Restrict adjustments to the local normal
and keep shared graph nodes. Bright stripes and historic edges are separate
measurements with different meanings and uncertainty.
"""
import hashlib, json, subprocess
from pathlib import Path
import numpy as np
import shapely as s
import pyogrio, pyproj
root=Path('.cache/pine')
lpk=Path('.cache/alignment/Amherst_MA_Basemap_2009.lpk')
if not lpk.exists():
    lpk.parent.mkdir(parents=True,exist_ok=True)
    subprocess.run(['curl','-fsSL','--max-time','90','--retry','2',
        'https://www.arcgis.com/sharing/rest/content/items/8ac63f8b93674729b2c7c0a3bb53ac39/data','-o',str(lpk)],check=True)
if hashlib.sha256(lpk.read_bytes()).hexdigest()!='dbdfffcfd5fcc1ce58caefc97fc2507ff32768a7c45d53a5861395543f1a68ff':raise ValueError('Review changed Amherst data')
file='/vsizip/{'+str(lpk.absolute())+'}/data/TOA_2009_Landbase.gdb'
proj=pyproj.Transformer.from_crs(2249,4326,always_xy=True)
def local(a):
    x,z=proj.transform(a[:,0],a[:,1])
    return np.column_stack(((x+72.515)*82350,(42.39-z)*111090))
def feet(x,z):return proj.transform(x/82350-72.515,42.39-z/111090,direction='INVERSE')
def read(name):
    bbox=(*feet(-1450,-2060),*feet(836,-3370))
    meta,ids,records,(types,)=pyogrio.raw.read(file,layer='TOA09_'+name,columns=['TYPE'],bbox=bbox,return_fids=True,force_2d=True)
    assert 'Massachusetts Mainland (ftUS)' in meta['crs']
    for i,t,g in zip(ids,types,s.transform(s.from_wkb(records),local)):
        yield int(i),t,g
surf=s.union_all([s.make_valid(g) for _,t,g in read("ROAD") if t=='RD-PAV'])
def get(i):
    q=json.loads((root/f'{i}.json').read_text())
    return np.reshape(q['p'],(-1,2)),np.array(q['d']),np.array(q['grid']),np.fromfile(root/f'{i}.rgb',dtype='u1').reshape(q['H'],q['W'],3).astype(float)

def mark(rgb,j,i):
    # Each station uses only its own one metre window. Prefer the yellow
    # pair. Accept corroborating white edges where the middle is faint.
    a=np.median(rgb[:,j-2:j+3],axis=1)
    Y=a.mean(axis=1)
    C=a[:,0]+a[:,1]-2*a[:,2]
    k=np.arange(56,125)
    diff=Y[k]-np.maximum(Y[k-4],Y[k+4])
    ok=(Y[k]>133)&(diff>10)
    def peak(mask,score):
        if not np.any(mask):return None
        m=k[mask][np.argmax(score[mask])]
        weights=np.maximum(Y[m-2:m+3]-max(Y[m-4],Y[m+4]),0)
        return .2*(m-90+np.average(np.arange(-2,3),weights=weights))
    # Strong white edges can look yellow in a JPEG. Drop the edge if
    # there is no plausible opposite lane on its outside. Require symmetry
    # about the painted pair on the wider section near Harris.
    if i==4854 or (i==723 and j>860*5):
        centers=[]
        for m in k[ok&(k>=90)&(k<=102)&(C[k]>12)]:
            near=[max(Y[m+side*np.arange(16,21)]) for side in [-1,1]]
            centers.append((min(near)+.62*C[m]+.2*Y[m],m))
        if centers and max(centers)[0]>170:return peak(k==max(centers)[1],diff),0
        return None
    y=peak(ok&(abs(k-90)<=(13 if i==2755 else 10))&(C[k]>13),diff+.65*C[k])
    left=peak(ok&(k<=79),diff)
    right=peak(ok&(k>=101),diff)
    if left is not None and right is not None and 6.42<right-left<7.35:
        mid=(left+right)/2
        if y is not None and abs(y-mid)>.5:return None
        if y is None:return mid,1
    if y is not None:return y,0

def historic(x,z,u,v):
    cut=s.LineString([(x-u*9,z-v*9),(x+u*9,z+v*9)])
    pieces=[g for g in s.get_parts(cut.intersection(surf)) if 4.5<g.length<7.05 and g.distance(s.Point(x,z))<.02]
    if len(pieces)!=1:return
    q=pieces[0].centroid
    return (q.x-x)*u+(q.y-z)*v,2

# The image contains mixed tree shadows, leaf litter and vehicles. Avoid
# extrapolating the paint detector across unmarked roads or curb returns.
def observations(i,d,grid,rgb):
    for st in range(4,int(d[-1])-3):
        if i==4853 and st<66:continue # skewed T and canopy
        if i==723 and (st<38 or 422<st<441 or 628<st<675):continue
        if i==4854 and st>148:continue # downtown channelization
        if i==4863 and st>314:continue # flare
        if i==2528 and (st<36 or 170<st<284):continue
        if i==2755 and not 6<st<226:continue
        if i==975 and (st<14 or st>488):continue
        if i==651 and (st<18 or st>579):continue
        j=st*5
        x,z,u,v=grid[j]
        point=historic(x,z,u,v) if i in (975,651) or i==2755 and not 83<st<201 else mark(rgb,j,i)
        if point is None:continue
        offset,kind=point
        if i==2755 and kind!=2 and (kind!=0 or offset>-.7):continue
        yield st,x+u*offset,z+v*offset,kind

def sample_at(S,V,x):
    return np.column_stack([np.interp(x,S,col)for col in V.T])
def fit(i,start,end,locks):
    p,d,grid,rgb=get(i)
    obs=np.array(list(observations(i,d,grid,rgb)))
    fixed=obs[:,0]%5==0
    # Add samples in long straight chords. Never change the identity or
    # order of the source vertices. Short extra segments on the tighter
    # unmarked turns allow a continuous bend instead of steering impulses.
    ds=[];anchors=[];extra={}
    for k,(a,b) in enumerate(zip(d,d[1:])):
        anchors.append(len(ds))
        pitch=4.8 if i in (975,651,2755) else 9.5
        n=max(1,round((b-a)/pitch))
        if (i==4853 and k==0) or i in (4863,975) and k==len(d)-2 or i==4854 and k>=5:n=1
        if i==651 and k<4:n=max(1,round((b-a)/1.24))
        if i==2755 and k>=7:n=max(1,round((b-a)/3.1))
        if i==2528 and k<=2:n=max(1,round((b-a)/4.5))
        ds.extend(np.linspace(a,b,n,endpoint=False))
    anchors.append(len(ds));ds.append(d[-1])
    ds=np.array(ds);x=sample_at(d,p,ds);ids=np.arange(len(ds))
    h=np.diff(ds)
    g=np.diff(x,axis=0)/h[:,None]
    tangents=np.vstack([g[0],g[1:]+g[:-1],g[-1]])
    normals=tangents[:,::-1]*[-1,1]/np.linalg.norm(tangents,axis=1)[:,None]
    # Solve a robust, nonuniform smoothing spline in world space. Penalize
    # curvature of the finished road, not curvature of the correction.
    D=np.diff(np.eye(len(ds)),axis=0)/h[:,None]
    curvature=np.diff(D,axis=0)/np.sqrt((h[1:]+h[:-1])[:,None]*.5)
    if i in (651,2755):
        # A road joining from an angle must retain that angle at its mouth.
        left,right={651:(d[3],d[-2]),2755:(d[0],d[8])}[i]
        curvature[(ds[1:-1]<=left)|(ds[1:-1]>=right)]=0
    smooth={975:2300,2755:380,651:2300}.get(i,6700)
    E=np.vstack([curvature*n for n in normals.T])
    b=-(curvature@x).T.reshape(-1)
    M=np.column_stack([np.interp(obs[:,0],ds,row)for row in np.eye(len(ds))])
    base=M@x
    B=(M@normals)
    distance=np.sum((obs[:,1:3]-base)*B,axis=1)
    hard={0:start,len(ds)-1:end}
    for k in locks:hard[anchors[k]]=0.
    if i==4854:
        for j in ids[ds>=d[5]]:hard[j]=0.
    if i==975:
        for j in ids[ds>=d[-2]]:hard[j]=0.
    v=np.zeros(len(ds))
    for j,f in hard.items():v[j]=f
    free=np.array([j for j in ids if j not in hard])
    A=M[~fixed];Y=distance[~fixed]
    reg=np.eye(len(ds))*.09+smooth*E.T@E
    rhs=smooth*E.T@b
    for _ in range(18):
        w=np.minimum(1,.15/np.maximum(.001,abs(A@v-Y)))
        system=A.T@(A*w[:,None])+reg
        total=A.T@(Y*w)+rhs
        v[free]=0
        v[free]=np.linalg.solve(system[np.ix_(free,free)],(total-system@v)[free])
    world=np.round(x+normals*v[:,None],3)
    if i==4854:world[0]=ties[723]
    # Tangents at the offset crossings, and painted bends at the two
    # ends of State. Redistribute the *intermediate* samples over a cubic
    # by distance. Keep named junctions and the State crossing fixed.
    def arc(left,right,b,c):
        t=((ds[left:right+1]-ds[left])/(ds[right]-ds[left]))[:,None]
        a=world[left].copy();e=world[right].copy()
        world[left:right+1]=np.round((1-t)**3*a+3*(1-t)**2*t*b+3*(1-t)*t**2*c+t**3*e,3)
    if i==651:
        cross=anchors[2]
        arc(0,cross,[-720.19,-2299.71],[-719.59,-2302.15])
        arc(cross,anchors[3]+4,[-717.14,-2306.24],[-714.99,-2307.64])
    if i==2528:
        # The westbound throat straightens just before the long bend.
        arc(0,anchors[2]+3,[478.7,-2558.31],[467.9,-2557.50])
    if i==2755:
        # The visible centre paint runs north of the historic midline.
        # Terminate at the white bar, then tie into the OSM intersection.
        end=anchors[10]-1
        world[end]=[572.89,-3207.91]
        arc(anchors[7]-3,end,[546.2,-3200.08],[557.83,-3208.76])
        world[end+1]=[576.95,-3207.60]
        if end+2<len(ds)-1:world[end+2:-1]=np.round(sample_at([ds[end+1],ds[-1]],world[[end+1,-1]],ds[end+2:-1]),3)
    if i==4853:world[ds<=d[1]]=x[ds<=d[1]].round(3)
    assert abs(v).max()<3.7
    before=s.LineString(p);after=s.LineString(world)
    selected=obs[fixed]
    check=s.points(selected[:,1:3])
    delta=s.distance(after,check)
    print(i,len(obs),len(check),'peak shift %.2f'%abs(v).max(),'median p95 max',np.round(np.quantile(s.distance(before,check),[.5,.95,1]),3),'->',np.round(np.quantile(delta,[.5,.95,1]),3),selected[np.argmax(delta),0])
    for k,(j,q) in enumerate(zip(anchors,anchors[1:])):
        if q-j>1:extra[k]=world[j+1:q].tolist()
    moves=np.any(world[anchors]!=p,axis=1)
    steps=np.column_stack([p[moves],world[np.array(anchors)[moves]]]).tolist()
    ties[i]=world[-1]
    return dict(id=i,steps=steps,extra=extra,train=int((~fixed).sum()),check=selected.round(3).tolist())

ties={}
# Only the joins between 723/4854 and 871/4863 move with the fitted section.
# Pine/Sand Hill and Pine/East Pleasant tie into authored stop geometry.
fits=[fit(*args) for args in [(4853,0,0,[1]),(723,0,1.49,[15]),(4854,1.49,0,[]),
    (4863,-1.02,0,[-2]),(2528,0,0,[1]),(975,0,0,[]),(651,0,0,[1,2,3,-2]),(2755,0,0,[8,9,10])]]
Path('src/pine-registration.json').write_text(json.dumps(fits,separators=(',',':'))+'\n')

# Convert the older town inventory into stations on the reconstruction.
# Keep source feature IDs and geometry relative to each road. The player
# will resolve conflicts with authored lots, crossings and other roads.
tables={layer:list(read(layer)) for layer in ('DRIVEWAY','WALL','INFRA')}
fronts=[]
for fitrow in fits:
    i=fitrow['id']
    if i==4863:continue # The existing East Pleasant house survey covers this.
    p,*_=get(i)
    path=[]
    steps={tuple(r[:2]):r[2:]for r in fitrow['steps']}
    for k,pt in enumerate(p):
        path.extend([steps.get(tuple(pt),pt),*fitrow['extra'].get(k,[])])
    line=s.LineString(path)
    lineEnd=min(line.length,126 if i==4854 else 1e6)
    def project(a):
        t=line.project(a)
        x,z=line.interpolate(t).coords[0]
        (u,v),(e,f)=[line.interpolate(max(0,t+j)).coords[0]for j in (-.4,.4)]
        sign=1 if (e-u)*(a.y-z)>(f-v)*(a.x-x) else -1
        return round(t,2),sign,round(a.distance(line),2)
    drives=[];posts=[];walls=[]
    ranges=[6.3,10.9,14.4,18,22,26,30]
    cuts={(k,r):s.offset_curve(line,k*r)for k in (-1,1) for r in ranges}
    for fid,t,poly in tables['DRIVEWAY']:
        if line.distance(poly)>6.28 or poly.area<16:continue
        _,side,_=project(poly.centroid)
        rows=[]
        for r in ranges:
            spans=s.get_parts(cuts[side,r].intersection(poly))
            if not len(spans):break
            q=max(spans,key=lambda p:p.length)
            if q.length<1.87 or q.length>13:break
            at,sign,_=project(q.centroid)
            if at<6 or at>lineEnd-6 or side!=sign:break
            if rows and abs(rows[-1][0]-at)>4.3:break
            rows.append([at,round(min(q.length,7),2),r])
        if rows:drives.append([fid,side,rows,t=='DRIVE-UNP'])
    for fid,t,pt in tables['INFRA']:
        if not t.startswith('POLE') or line.distance(pt)>11:continue
        at,side,rad=project(pt.centroid)
        if 4<at<lineEnd-4:posts.append([at,side,rad,fid,t])
    for fid,t,g in tables['WALL']:
        if g.distance(line)>13 or g.length<3:continue
        for part in s.get_parts(g):
            a=[project(s.Point(pt)) for pt in part.coords]
            if all(0<t<lineEnd and w>4.3 and w<23 for t,sign,w in a):walls.append([fid,t,a])
    print(i,len(drives),'aprons',len(posts),'posts',len(walls),'walls')
    fronts.append(dict(id=i,drives=drives,posts=sorted(posts),walls=walls))
Path('src/pine-fronts.json').write_text(json.dumps(fronts,separators=(',',':'))+'\n')
