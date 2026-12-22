"""Compare actual Mac meshes to USGS in one-metre cells and verify the ground transfer.
The source was also used for fitting. These are reconstruction residuals."""
from pathlib import Path
import shapely as S
import json,zlib,struct,sys,math,hashlib
import numpy as np
def read(p):return json.loads(Path(p).read_bytes())
dest=Path('output/quad-study')
dest.mkdir(exist_ok=True,parents=True)
base=Path('Unity/Assets/StreamingAssets/Amherst')
def assets(name):return Path(name)/'Contents/Resources/Data/StreamingAssets/Amherst'
root=assets(sys.argv[1]) if len(sys.argv)>1 else base
before=assets('Amherst Commons.app')
def digest(p):
    with p.open('rb')as f:return hashlib.file_digest(f,'sha256').digest()
for name in ['world','index','grading','paint','routes']:
    assert digest(root/(name+'.bin'))==digest(base/(name+'.bin')),name
def world(folder):
    index=read(folder/'index.bin')
    out={}
    with (folder/'world.bin').open('rb')as f:
        for i in range(-3,0):
            for j in (14,15):
                pos,n,size=index[f'{i},{j}'];f.seek(pos)
                raw=zlib.decompress(f.read(n))
                assert len(raw)==size
                start=4+struct.unpack_from('<I',raw)[0]
                pixels=np.frombuffer(raw,np.uint8,count=288*288*4,offset=start).reshape(288,288,4)
                start+=288*288*4
                data=np.frombuffer(raw,'<f4',count=(len(raw)-start)//8,offset=start)
                assert np.isfinite(data).all()
                out[i,j]=pixels,data.reshape(-1,3,3)
    return out
old=world(before);new=world(root)
data=read('src/quad-ground.json')
source=read('src/map.json')
key=lambda x,z:(int(x//144),int(z//144))
codes=np.array([[111,139,67],[145,128,121],[205,181,141],[89,86,101],[114,110,91],[89,86,101]])
seen=0
for j,l,r,b in data['runs']:
    z=j//288
    while l<r:
        i=l//288;end=min(r,(i+1)*288)
        assert (new[i,z][0][j%288,l%288:l%288+end-l,:3]==codes[b]).all()
        seen+=end-l;l=end
assert seen==315*242*4
travel=0
for k,(label,t,ps)in enumerate(r for r in source['roads'] if r[1]>=0):
    if k not in (786,2191,493,973,2192):continue
    line=S.LineString(np.reshape(ps,(-1,2)))
    for d in np.arange(.1,line.length,.25):
        x,z=line.interpolate(d).coords[0]
        if 2016<=z<2258 and -380<=x< -65:
            i,j=key(x,z)
            assert (new[i,j][0][int(z*2)%288,math.floor(x*2)%288,:3]==codes[-1]).all(),(k,x,z)
            travel+=1
print(seen,'half-metre pixels and',travel,'road center probes')
rules=read('Unity/Assets/Resources/RoadRules.json')
posts=[(x,z) for x,z,*_ in rules['oneWay']+rules['signs'] if -380<x< -65 and 2016<z<2258]
assert len(posts)==7,len(posts)
for x,z in posts:
    for u in (-.5,0,.5):
        for v in (-.5,0,.5):
            tile=new[key(x+u,z+v)][0]
            assert (tile[math.floor((z+v)*2)%288,math.floor((x+u)*2)%288,:3]==codes[0]).all(),(x,z)
print(len(posts),'posts on clear grass')
def sample(triangles,i,j):
    imin,jmin=int(i.min()),int(j.min())
    raster=np.full((int(i.max()-imin+1),int(j.max()-jmin+1)),-np.inf)
    sides=triangles[:,1:]-triangles[:,0:1]
    area=sides[:,0,0]*sides[:,1,2]-sides[:,0,2]*sides[:,1,0]
    # Evaluate triangles at the center of each 1 m survey square.
    for a,b,c in triangles[abs(area)>.05].astype('f8'):
        lo=max(imin,int(np.floor(min(a[0],b[0],c[0]))))
        hi=min(imin+len(raster)-1,int(np.floor(max(a[0],b[0],c[0]))))
        left=max(jmin,int(np.floor(min(a[2],b[2],c[2]))))
        right=min(jmin+raster.shape[1]-1,int(np.floor(max(a[2],b[2],c[2]))))
        if lo>hi or left>right:continue
        X,Y=np.ogrid[lo:hi+1,left:right+1]
        X=X+.5-a[0];Y=Y+.5-a[2]
        b,c=b-a,c-a
        det=b[0]*c[2]-c[0]*b[2]
        r=(X*c[2]-Y*c[0])/det;s=(Y*b[0]-X*b[2])/det
        inside=(r>=-1e-6)&(s>=-1e-6)&(s+r<=1.000001)
        view=raster[lo-imin:hi+1-imin,left-jmin:right+1-jmin]
        np.maximum(view,a[1]+95+r*b[1]+s*c[1],out=view,where=inside)
    return raster[(i-imin).astype(int),(j-jmin).astype(int)]

points=np.load(next(Path('.cache/roof-scan').glob('*/quadrangle.npy')),mmap_mode='r')
X,Z=points[:,0],points[:,1]
names=['Johnson Chapel','South College','North College','Williston Hall','Appleton Hall','Robert Frost Library','Octagon','James Hall','Stearns Hall','Charles Pratt Dormitory','Chapin Hall']
pairs=[];summary=[]
for name in names:
    x,z,w,d,a,t,n,p=next(b for b in source['buildings'] if b[6]==name and 2000<b[1]<2250 and -380<b[0]<0)
    poly=S.Polygon(np.reshape(p,(-1,2))).buffer(-1.1)
    cloud=points[(abs(X-x)<w+d)&(abs(Z-z)<w+d)]
    u,v,h,c,last=cloud.T
    keep=(c==1)&(last==1)&S.contains_xy(poly,u,v)
    bins={}
    for a,b,level in zip(np.floor(u[keep]),np.floor(v[keep]),h[keep]):
        bins.setdefault((a,b),[]).append(float(level))
    valid=[(u,v,np.median(h)) for (u,v),h in bins.items()if len(h)>=3 and max(h)-min(h)<1.25]
    assert len(valid)>65,name
    u,v,ref=np.array(valid).T
    A,B=[sample(tiles[key(x,z)][1],u,v) for tiles in [old,new]]
    good=np.isfinite(A)&np.isfinite(B)
    assert np.mean(good)>.79,name
    r=np.abs(np.column_stack([A,B])-ref[:,None])[good]
    pairs.append(r)
    row=dict(name=name,total=len(ref),compared=len(r),oldMedian=round(float(np.median(r[:,0])),3),median=round(float(np.median(r[:,1])),3),p90=round(float(np.percentile(r[:,1],90)),3))
    summary.append(row)
    print(name,len(r),row['oldMedian'],'->',row['median'],row['p90'],'missing',len(ref)-len(r))
error=np.concatenate(pairs)
assert len(error)>5000
assert np.median(error[:,1])<.75
assert np.all(np.percentile(error,[50,90],axis=0)[:,1]<np.percentile(error,[50,90],axis=0)[:,0])
print(len(error),'median and p90',np.percentile(error,[50,90],axis=0).round(3).tolist())
(dest/'roofs.json').write_text(json.dumps(summary,indent=2)+'\n')
