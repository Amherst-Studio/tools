"""Check actual 4,-8 page switch, no edits. .cache/alignment/tools/bin/python -IB scripts/field/stroll/binder_switch.py"""
from pathlib import Path
import sys,csv,math,subprocess,zlib,struct
import numpy as np
import shapely as sh
sys.path[:0]=['scripts/park','scripts/field/ridge']
from packed import readjson,readchunk,unpack,material
from guard63 import projected_heights
src=Path(sys.argv[1] if len(sys.argv)>1 else 'output/stroll-fix-binder')
assert 'Metal 1920x1080 offscreen=True' in (src/'run.txt').read_text()
def pixels(name):
    js="""import {createCanvas,loadImage}from'@napi-rs/canvas'
    const a=await loadImage(process.argv[1]);if(a.width!==1920||a.height!==1080)throw Error('bad size')
    const ctx=createCanvas(1920,1080).getContext('2d');ctx.drawImage(a,0,0)
    process.stdout.write(Buffer.from(ctx.getImageData(0,0,1920,1080).data))"""
    data=subprocess.check_output(['node','--input-type=module','-e',js,str(src/(name+'.png'))])
    return np.frombuffer(data,dtype='u1').reshape(1080,1920,4)[:,:,:3]
g=projected_heights(Path('.'))
root=Path('Unity/Assets/StreamingAssets/Amherst')
road=material(unpack(readchunk(root/'world.bin',*readjson(root/'index.bin')['4,-8'][:2]))[1])
with (root/'surface.bin').open('rb') as f:
    assert f.read(4)==b'PCI2'
    while header:=f.read(16):
        i,j,n,tri,lot=struct.unpack('<hhIII',header)
        if (i,j)==(4,-8):
            payload=zlib.decompress(f.read(n),-15)
            rep=sh.union_all(sh.polygons(np.frombuffer(payload,dtype='<u2',offset=146**2*4+lot).reshape(-1,3,4)[:,:,:2]/450+[576,-1152]))
            break
        f.seek(n,1)
Z,X=np.mgrid[-1151.75:-1008:.5,576.25:720:.5]
area=(X>=612)&(X<684)&(Z>=-1116)&(Z< -1064)&road
core=road.copy()
for i in range(-2,3):
    for j in range(-2,3):
        if i*i+j*j<=4:core&=np.roll(road,(i,j),axis=(0,1))
core=core[area];X=X[area];Z=Z[area]
def ridge(x,z):
    a=math.floor(x/6)*6;b=math.floor(z/12)*12
    u=(x-a)/6;v=(z-b)/12;p=g(a+6,b);q=g(a,b+12)
    return (g(a,b)*(1-u-v)+p*u+q*v if u+v<=1 else g(a+6,b+12)*(u+v-1)+q*(1-u)+p*(1-v))-.54
def heights(fn,x,z):return np.array([fn(i,j)for i,j in zip(x,z)])
def project(x,y,z,eye):
    a,b,p,q,h,f,t=eye
    ya=g(a,b)+h;dx=p-a;dy=g(p,q)+t-ya;dz=q-b
    D=math.hypot(dx,dy,dz);s=math.hypot(dx,dz)
    r=((x-a)*dx+(y-ya)*dy+(z-b)*dz)/D
    m=540/math.tan(f*math.pi/360)/r
    return np.array([960+m*((z-b)*dx-(x-a)*dz)/s,540-m*(s*(y-ya)-dy*((x-a)*dx+(z-b)*dz)/s)/D])
rows=list(csv.reader(open('scripts/field/stroll/binder.csv')))[:3]
eyes=[list(map(float,r[1:]))for r in rows]
assert [(math.floor(e[0]/144),math.floor(e[1]/144))for e in eyes]==[(4,-11),(4,-12),(4,-11)]
y0=heights(g,X,Z);y1=heights(ridge,X,Z)
P=np.array([project(X,y,Z,e) for y,e in zip((y0,y1,y0),eyes)])
mask=((P[:,0]>=12)&(P[:,1]>=12)&(P[:,0]<1908)&(P[:,1]<1068)).all(axis=0)
same=project(X,y0,Z,eyes[1])
def sample(img,uv):
    u,v=uv[:,mask].astype(int)
    return img[v,u].astype('i2')
def q(a):return np.quantile(a,[.05,.5,.95]).round(3).tolist()
colors=[];contrasts=[]
for i,(r,fn,eye) in enumerate(zip(rows,(g,ridge,g),eyes)):
    img=pixels(r[0]);color=sample(img,P[i])
    if i==1:unreg=sample(img,P[0]);wrong=sample(img,same)
    gradients=[]
    for u,v in ((.14,0),(0,.14)):
        uv=project(X+u,heights(fn,X+u,Z+v),Z+v,eye)
        gradients.append(abs(color-sample(img,uv)).max(axis=1))
    colors.append(color);contrasts.append(np.array(gradients))
a,b,c=colors
def stats(label,sel):
    if not sel.any():return
    rgb=[np.median(x[sel],axis=0).tolist() for x in colors]
    detail=[np.quantile(x[:,sel],[.5,.75,.9]).round(2).tolist()for x in contrasts]
    print(label,'n',int(sel.sum()),'median RGB',rgb,'14cm contrast p50,75,90',detail)
    def err(x):
        d=abs(x[sel]-a[sel]).max(axis=1)
        return [round(float(t),3)for t in [d.mean(),np.median(d),np.quantile(d,.95),100*(d>15).mean()]]
    print('  err mean,p50,p95,%>15  same-pixel',err(unreg),'same-grade',err(wrong),'reprojected',err(b),'return',err(c))
print('predicted p05,50,95 ground gap m',q((y0-y1)[mask]),'screen px',q(np.linalg.norm(P[0]-P[1],axis=0)[mask]),'height-only px',q(np.linalg.norm(same-P[1],axis=0)[mask]))
X=X[mask];Z=Z[mask];core=core[mask]
inRep=sh.contains_xy(rep,X,Z)
stats('core',core);stats('edge',~core);stats('repair positions',inRep)
for threshold in (10,15,20):
    intrude=(a[:,1]-a[:,2]<0)&(b[:,1]-b[:,2]>=threshold)&(c[:,1]-c[:,2]<0)
    print('cool to green and back, G−B >=',threshold,'sampled m² all/core',intrude.sum()/4,(core&intrude).sum()/4)
    if threshold==15 and intrude.any():
        hot=sh.union_all(sh.box(X[intrude]-.25,Z[intrude]-.25,X[intrude]+.25,Z[intrude]+.25))
        comp=max(sh.get_parts(hot),key=sh.area)
        pick=sh.contains_xy(comp,X,Z);stats('largest green shift',pick)
        print('  cluster bounds',comp.bounds,'m²',comp.area,'interior',int((pick&core).sum())*.25)
        stats('core excluding cool-green transitions',core&~intrude)
