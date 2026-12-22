"""Read-only 4,-8 diagnostic, run from project root with .cache/alignment/tools/bin/python -IB."""
from pathlib import Path
import sys,csv,subprocess,struct,zlib,math
import numpy as np
import shapely as sh
sys.path[:0]=['scripts/park','scripts/field/ridge']
from packed import readjson,readchunk,unpack,material,triples
from guard63 import projected_heights
root=Path('Unity/Assets/StreamingAssets/Amherst')
res=Path('Unity/Assets/Resources')
source=Path(sys.argv[1]) if len(sys.argv)>1 else Path('output/stroll-release-throat')
w=1920;h=1080
def rgb(name):
    js="""import{createCanvas,loadImage}from'@napi-rs/canvas'
    const image=await loadImage(process.argv[1])
    if(image.width!==1920||image.height!==1080)throw Error('not 1080p')
    const ctx=createCanvas(1920,1080).getContext('2d')
    ctx.drawImage(image,0,0)
    process.stdout.write(Buffer.from(ctx.getImageData(0,0,1920,1080).data))"""
    buf=subprocess.check_output(['node','--input-type=module','-e',js,str(source/(name+'.png'))])
    return np.frombuffer(buf,dtype='u1').reshape(h,w,4)[:,:,:3]
def field():
    with (root/'surface.bin').open('rb') as f:
        assert f.read(4)==b'PCI2'
        while header:=f.read(16):
            i,j,n,tri,lot=struct.unpack('<hhIII',header)
            if (i,j)==(4,-8):
                payload=zlib.decompress(f.read(n),-15)
                assert len(payload)==146*146*4+lot+tri
                return np.frombuffer(payload,dtype='<u2',offset=146**2*4+lot).reshape(-1,3,4)[:,:,:2]/450+[576,-1152]
            f.seek(n,1)
    raise RuntimeError('missing condition page')
def height_ridge(x,z,dx,dz):
    a=math.floor(x/dx)*dx;b=math.floor(z/dz)*dz
    u=(x-a)/dx;v=(z-b)/dz
    p=grade(a+dx,b);q=grade(a,b+dz)
    return (grade(a,b)*(1-u-v)+p*u+q*v if u+v<=1 else grade(a+dx,b+dz)*(u+v-1)+q*(1-u)+p*(1-v))-.54
def project(X,Y,Z,eye):
    x,z,a,c,hgt,fov,t=eye
    y=grade(x,z)+hgt;dx=a-x;dy=grade(a,c)+t-y;dz=c-z
    D=math.hypot(dx,dy,dz);s=math.hypot(dx,dz)
    r=((X-x)*dx+(Y-y)*dy+(Z-z)*dz)/D
    m=540/math.tan(fov*math.pi/360)/r
    return 960+m*((Z-z)*dx-(X-x)*dz)/s,540-m*(s*(Y-y)-dy*((X-x)*dx+(Z-z)*dz)/s)/D
def describe(b):
    return [round(float(v),4) for v in b]
def sample(frames,V,U,sel,name):
    colors=[frm[V[sel],U[sel]].astype('i2') for frm in frames]
    diff=lambda a,b:abs(a-b).max(axis=-1)
    e=diff(*colors[:2])
    rev=diff(colors[0],colors[2])
    print(name,'n',len(e),'in/out medians',*[describe(np.median(c,axis=0)) for c in colors[:2]],'mean,p95,gt15,return_gt15',describe([e.mean(),np.quantile(e,.95),(e>15).mean(),(rev>15).mean()]))
grade=projected_heights(Path('.'))
meta,raw,geo=unpack(readchunk(root/'world.bin',*readjson(root/'index.bin')['4,-8'][:2]))
road=material(raw)
Z,X=np.mgrid[-1151.75:-1008:.5,576.25:720:.5]
crop=sh.box(612,-1116,684,-1068)
area=sh.contains_xy(crop,X,Z)
print('Road-class m² tile/ROI',road.sum()*.25,(road&area).sum()*.25)
rep=sh.polygons(field())
print('Repairs tile/ROI faces',len(rep),sh.intersects(crop,rep).sum(),'ROI area',round(sh.intersection(sh.union_all(rep),crop).area,4))
marks=0
for i,j,at,n in readjson(res/'RoadRules.json')['index']:
    if abs(i-4)>1 or abs(j+8)>1:continue
    _,tris=triples(readchunk(root/'paint.bin',at,n),(i,j))
    marks+=int(sh.intersects(sh.box(576,-1152,720,-1008),sh.polygons(tris)).sum())
print('Rule-based paint faces at 4,-8 including neighbors',marks)
rows=list(csv.reader(open('scripts/field/stroll/throat.csv')))[:3]
eye=[float(v) for v in rows[0][1:]];assert [math.floor(v/144)for v in eye[:2]]==[4,-13]
images=[rgb(r[0]) for r in rows]
y=np.array([height_ridge(x,z,6,12)for x,z in zip(X[area],Z[area])])
u,v=project(X[area],y,Z[area],eye)
vis=(u>2)&(v>2)&(u<w-2)&(v<h-2)
U=u.astype(int); V=v.astype(int)
print('Visible .5m texel centers XZ bounds',describe([min(X[area][vis]),max(X[area][vis]),min(Z[area][vis]),max(Z[area][vis])]))
print('Visible sampled road area m²',np.sum(road[area]&vis)*.25)
interior=road.copy()
for i in range(-2,3):
    for j in range(-2,3):
        if i*i+j*j<=4:interior &= np.roll(road,(i,j),axis=(0,1))
core=interior[area]&vis
sample(images,V,U,core,'Road interior, same pixel')
sample(images,V,U,road[area]&~interior[area]&vis,'Road border, same pixel')
inside=sh.contains_xy(sh.union_all(rep),X[area],Z[area])
if (inside&vis).sum()>0:sample(images,V,U,inside&vis,'Locations of near repair faces, same pixel')
tag=readjson(Path('src/loopfront.json'))
drive=next(sh.Polygon(p['ring'])for p in tag.values()if p.get('id')==1094)
sel=sh.contains_xy(drive.buffer(-.25),X[area],Z[area])&vis
if sel.any():sample(images,V,U,sel,'Drive 1094, same pixel')
for dX,dZ in ((6,12),(12,6),(12,12),(36,36)):
    delta=[grade(x,z)-height_ridge(x,z,dX,dZ) for x,z in zip(X[area&road],Z[area&road])]
    print('Live−ridge m p0,50,100',dX,dZ,describe(np.quantile(delta,[0,.5,1])))
# Control: an actual road page switch in the same owner tile as the throat.
# Estimate .14 m surface contrast from raw captures (no image rescaling).
for axis,rows in enumerate(np.array(list(csv.reader(open('scripts/field/porch/paving.csv')))).reshape(2,3,-1)):
    source=Path(str(source).replace('-throat','-paving'))
    if not source.exists():break
    x=X[interior];z=Z[interior]
    views=[]
    for row in rows:
        eye=list(map(float,row[1:]))
        xx,zz=[int(math.floor(v/144))for v in eye[:2]]
        near=max(abs(xx-4),abs(zz+8))<=3
        assert near==('-in-' in row[0] or '-return-' in row[0] and not axis)
        step=(12,6)if axis else(6,12)
        H=grade if near else lambda x,z:height_ridge(x,z,*step)
        def uv(x,z):
            a,b=project(x,np.array([H(i,j)for i,j in zip(x,z)]),z,eye)
            return b.astype(int),a.astype(int)
        v,u=uv(x,z)
        vy,uy=uv(x+.14,z)
        vz,uz=uv(x,z+.14)
        ok=(v>12)&(u>12)&(v<h-12)&(u<w-12)
        views.append((row[0],ok,v,u,vy,uy,vz,uz))
    select=np.logical_and.reduce([q[1]for q in views])
    colors=[]
    for name,_,v,u,vy,uy,vz,uz in views:
        rgb0=rgb(name)
        def probe(v,u):return rgb0[v[select],u[select]].astype('i2')
        a=probe(v,u)
        colors.append(a)
        grad=np.concatenate((abs(a-probe(vy,uy)),abs(a-probe(vz,uz)))).max(axis=1)
        print(name,'core n',len(a),'median',describe(np.median(a,axis=0)),'14cm local ΔRGB p50,p75,p90',describe(np.quantile(grad,[.5,.75,.90])))
    e=abs(colors[0]-colors[1]).max(axis=1);ret=abs(colors[2]-colors[0]).max(axis=1)
    print('co-registered core mean,p95,gt15,return_gt15',describe([e.mean(),np.quantile(e,.95),(e>15).mean(),(ret>15).mean()]))
