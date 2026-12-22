"""School seam diagnosis, read only, from game root. Uses the signed Brook source, native pages and captures."""
from pathlib import Path
from functools import lru_cache
import struct,json,zlib,math,csv,sys
import numpy as np
A=Path('.source-versions/linden-brook-01/Unity/Assets')
D=A/'StreamingAssets/Amherst'
R=A/'Resources'
world=json.loads((D/'index.bin').read_bytes())
V=lambda *v:np.array(v,dtype=float)
unit=lambda v:v/np.linalg.norm(v)
sat=lambda x:np.clip(x,0,1)
def pages():
    p={x:{} for x in (1,2)}
    with (D/'world.bin').open('rb') as f:
        for x in p:
            pos,size,_=world[f'{x},6'];f.seek(pos);raw=zlib.decompress(f.read(size))
            start=4+int.from_bytes(raw[:4],'little')
            p[x]['tile']=np.frombuffer(raw,'u1',count=288*288*4,offset=start).reshape(288,288,4)
    for name,fmt,side in [('surface','<hhiii',146),('aprons','<hhi',290),('walks','<hhii',290)]:
        with (D/(name+'.bin')).open('rb') as f:
            f.seek(4);n=int.from_bytes(f.read(4),'little') if name=='walks' else 99999
            for i in range(n):
                row=f.read(struct.calcsize(fmt))
                if not row:break
                x,z,size,*extra=struct.unpack(fmt,row)
                pos=f.tell()
                if name=='walks':f.seek(size);size=extra[0]
                if z==6 and x in p:
                    data=zlib.decompress(f.read(size),-15)
                    p[x][name]=np.frombuffer(data,'u1',count=side**2*4).reshape(side,side,4)
                f.seek(pos if name=='walks' else pos+size)
    return p
tiles=pages()
for x,fields in tiles.items():
    for n,page in fields.items():
        off=(len(page)-288)//2
        edge=page[216+off:224+off,287+off if x==1 else off] if n!='surface' else page[108:114,-2 if x==1 else 1]
        print(x,n,'edge range',edge.min(0),edge.max(0))
        assert np.all(edge==[89,86,101,2]) if n=='tile' else not np.any(edge)
rules=json.loads((R/'RoadRules.json').read_text())
assert not any(z==6 and x in (1,2) for x,z,*rest in rules['index'])
band=Path('scripts/field/brook/first/SchoolBand.cs').read_text()
assert band.count('288f,974.4355f')==band.count('288f,974.6751f')==2
assert 'band.grit[n]=(p-new Vector2(144,864))/WorldData.Size' in band
assert 'm_Scale: {x: 21, y: 21}' in (R/'Weatherbed.mat').read_text()
assert 'wrapU: 0' in (R/'PavementDetail.png.meta').read_text()
assert 'wrapMode=TextureWrapMode.Clamp' in (A/'Amherst/Streaming.cs').read_text()
# WorldData.Vertex, 6 m 3DEP samples + millimetric adjustment per 3 m vertex
survey=np.memmap(D/'survey.bin','<i2','r',shape=(3900,5500))
grades=np.memmap(D/'grading.bin',dtype=[('id','<u4'),('h','<i2',(48,48))],mode='r')
blocks={k:g for k,g in zip(grades['id'],grades['h'])}
over=json.loads((D/'overpasses.bin').read_bytes())['vertices']
ov=set(over[::2])
@lru_cache(None)
def pt(x,z):
    i=(x+10800)//3;j=(z+9300)//3
    assert i+j*11000 not in ov
    h=sum(int(survey[b,a]) for b in [j//2,(j+1)//2] for a in [i//2,(i+1)//2])*.0125-95
    g=blocks.get((i//48)+(j//48)*256)
    return V(x,h+(int(g[j%48,i%48])*.001 if g is not None else 0),-z)
def ground(x,z,lift=0):
    i=math.floor(x/3)*3;j=math.floor(z/3)*3;u=x/3-i//3;v=z/3-j//3
    a=pt(i+3,j)[1];b=pt(i,j+3)[1]
    h=a*u+b*v+pt(i,j)[1]*(1-u-v) if u+v<=1 else a*(1-v)+b*(1-u)+pt(i+3,j+3)[1]*(u+v-1)
    return V(x,h+lift,-z)
def deg(a,b):return math.degrees(math.acos(np.clip(unit(a)@unit(b),-1,1)))
def direction(z,columns):
    N=np.zeros(3);T=np.zeros(3);cnt=0
    for col in columns:
        for row in [z-3,z]:
            a=pt(col,row);r=pt(col+3,row);d=pt(col,row+3);e=pt(col+3,row+3)
            for tri,t in [([a,r,d],r-a),([e,d,r],e-d)]:
                for k,o in enumerate(tri):
                    if o[0]!=288 or o[2]!=-z:continue
                    u=tri[(k+1)%3]-o;v=tri[(k+2)%3]-o
                    N+=np.cross(u,v)/3;T+=unit(t)*math.radians(deg(u,v));cnt+=1
    N=unit(N)
    return N,unit(T-N*(T@N)),cnt
for z in range(969,982,3):
    l=direction(z,[285]);r=direction(z,[288]);both=direction(z,[285,288]);assert l[2]==r[2]==3 and both[2]==6
    print('fan',z,'heights',np.round([pt(x,z)[1] for x in [285,288,291]],5),'split degrees N/T',round(deg(l[0],r[0]),5),round(deg(l[1],r[1]),5))
# Branch for paved, zero wear and zero overlays. Half-meter texel centers on either side.
f=np.float32
def frac(x):return x-np.floor(x)
def hsh(p):
    a=frac(np.array([p[0],p[1],p[0]],dtype=f)*f(.1031))
    a+=a@(a[[1,2,0]]+f(33.33))
    return frac((a[0]+a[1])*a[2])
def noise(p):
    a=np.floor(p);b=frac(p);b*=b*(3-2*b);u,v=b
    return (1-v)*((1-u)*hsh(a)+u*hsh(a+[1,0]))+v*((1-u)*hsh(a+[0,1])+u*hsh(a+1))
def gloss(x,z):
    p=np.array([x,z],dtype=f)
    q=.57*noise(p*.43)+.30*noise(p*1.16)+.13*noise(p*2.8)
    k=sat((q-.46)/.22)
    return .48+.37*k*k*(3-2*k)
for z in np.arange(972.25,976,.5):
    l,r=gloss(287.75,z),gloss(288.25,z)
    print('mask',z,'west/east',round(l,3),round(r,3),'delta wet smoothness',round(.82*(r-l),3))
# PineCheck.FrontView frozen 1920x1080 camera
def proj(name):
    row=next(r for r in csv.reader(Path('scripts/field/brook/brook-school-views.csv').open()) if r[0]=='brook-school-'+name)
    x,z,X,Z,H,fov,h=map(float,row[1:])
    c=ground(x,z,H);a=unit(ground(X,Z,h)-c);right=unit(np.cross(V(0,1,0),a));up=unit(np.cross(a,right))
    def project(x,z):
        q=ground(x,z)-c
        return V(960,540)+540/math.tan(fov*math.pi/360)*V(q@right,-(q@up))/(q@a)
    return project
def image(folder,name):
    import subprocess
    # Decode only the completed QA images on disk. No game or camera reads.
    p=Path('output',folder,'brook-school-'+name+'.png')
    q=subprocess.check_output(['node','--input-type=module','-e',"""
    import {createCanvas,loadImage} from '@napi-rs/canvas'
    const img=await loadImage(process.argv[1]),ctx=createCanvas(1920,1080).getContext('2d')
    ctx.drawImage(img,0,0);process.stdout.write(Buffer.from(ctx.getImageData(0,0,1920,1080).data))
    """,str(p)])
    return np.frombuffer(q,np.uint8).reshape((1080,1920,4))[:,:,:3].mean(2)
def band(photo,x,y,span=22):
    i=np.arange(1080)
    ok=(i>=min(y))&(i<=max(y));i=i[ok]
    seam=np.interp(i,y[::-1],x[::-1]);k=np.floor(seam).astype(int)
    L=photo[i[:,None],k[:,None]+np.arange(-span,0)];R=photo[i[:,None],k[:,None]+np.arange(1,span+1)]
    return i,L,R
project=proj('seam')
for z in np.arange(973.25,976.51,.25):
    print('z',z,project(288,z).round(2))
if '--image' in sys.argv:
    Z=np.arange(973.0,977.5,.001)
    xx,yy=np.array([project(288,z) for z in Z]).T
    for folder in ['brook-repeat-school','brook-before-school','brook-before-damp','brook-release-damp']:
        photo=image(folder,'seam');i,L,R=band(photo,xx,yy)
        print(folder,'(left=x288+,right=x288-)')
        for lo in range(0,1080,90):
            b=(i>=lo)&(i<lo+90);y=lo+45
            x=np.interp(y,yy[::-1],xx[::-1]);z=np.interp(y,yy[::-1],Z[::-1])
            print('y',lo,'x,z',round(x,1),round(z,3),'means',round(L[b].mean(),2),round(R[b].mean(),2),'L−R',round((L[b]-R[b]).mean(),2),'sd',round(L[b].std(),2),round(R[b].std(),2))
def binder(x,z):
    p=np.array([x,z],dtype=f)
    grime=hsh(np.floor(p*7))>.991 and noise(p*1.2)>.30
    mottled=(.79+.38*noise(p*.75))*(.91+.13*noise(p*.042))
    skew=p+np.array([noise(p*.56),noise(p[::-1]*1.46)],dtype=f)*.46
    seam=abs(noise(skew*.346)-.503)
    def hermite(t):
        q=sat(t)
        return q*q*(3-2*q)
    crack=(1-hermite((seam-.001)/.017))*hermite((noise(p*.11)-.56)/.13)
    return (round(float(mottled*(.39 if grime else 1)*(1-.39*crack)),3),int(grime),round(float(crack),3))
if '--binder' in sys.argv:
    for j in range(775,807):
        z=864+(j+.5)*144/1024
        p,q=binder(288-.0703125,z),binder(288+.0703125,z)
        print(round(z,3),round(project(288,z)[1]),p,q)
if '--report' in sys.argv:
    Z=np.arange(973.0,978.5,.001)
    xx,yy=np.array([project(288,z) for z in Z]).T
    rows=np.arange(1080)
    yrows=np.interp(rows+.5,yy[::-1],Z[::-1]);xrows=np.interp(rows+.5,yy[::-1],xx[::-1]);center=np.rint(xrows).astype(int)
    zs=864+(np.arange(770,819)+.5)*144/1024
    contrast=np.array([binder(288+.0703125,z)[0]-binder(288-.0703125,z)[0] for z in zs])
    # Compare page contrast, excluding projected paint. sRGB LDR sign only.
    expected=np.interp(yrows,zs,contrast)
    valid=(rows<445)|(rows>635)
    for folder in sys.argv[sys.argv.index('--report')+1:] or ['brook-before-school','brook-repeat-school','brook-before-damp','brook-release-damp']:
        photo=image(folder,'seam')
        def across(k,width):
            left=photo[rows[:,None],center[:,None]+k+np.arange(-width,0)]
            right=photo[rows[:,None],center[:,None]+k+np.arange(0,width)]
            return (left-right).mean(1)
        contrast=across(0,5)
        avg=lambda array: np.array([array[low:low+24].mean() for low in range(0,1057,24) if valid[low:low+24].all()])
        def slope(d):return np.polyfit(avg(expected),avg(d),1)[0]
        corr=np.corrcoef(avg(expected),avg(contrast))[1,0]
        offsets=np.arange(-80,81)
        scan=np.array([slope(across(k,5)) for k in offsets])
        if folder in ('brook-before-school','brook-repeat-school','brook-before-damp','brook-release-damp'):
            assert corr>.7 and abs(offsets[scan.argmax()])<2 and slope(contrast)>40
        print(folder,'corr',round(corr,4),'pixelContrastMean[810..900]',round(contrast[810:900].mean(),2),'predicted seam fit coefficient',round(slope(contrast),3),'strongest fit offset px',offsets[scan.argmax()],'median+95% off-line',np.percentile(np.abs(scan[abs(offsets)>12]),[50,95]).round(2))
