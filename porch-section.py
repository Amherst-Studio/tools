"""Plot the top of the final and archived Cherry Lane meshes against USGS returns.
Both fits were informed by the same point cloud. A profile is a thin slice,
not a photograph or a vertical survey of each wall.
"""
from pathlib import Path
from runpy import run_path
import numpy as np
import json,sys
cast=run_path('scripts/roof-test.py')['cast']
arg,folder=sys.argv[1:]
out=Path('output')/folder
out.mkdir(exist_ok=True,parents=True)
h=json.loads(Path('src/loop-roofs.json').read_bytes())
p=np.load(Path('.cache/roof-scan')/h['project']/'orchard.npy',mmap_mode='r')
x,z,y,cl,last=p.T
data=p[(abs(x-662)<18)&(abs(z+1016)<18)&(cl==1)&(last==1),:3]
s,c=np.sin(-2.851),np.cos(-2.851)
rot=np.array([[c,0,-s],[0,1,0],[s,0,c]])
local=(data-[662,-1016,95-12.367])[:,[0,2,1]]@rot
u,k,v=local.T
def read(f):
    b=Path(f).read_bytes()
    n=int.from_bytes(b[:4],'little')
    assert n==9
    off=4+n*8
    t=np.frombuffer(b,dtype='<f4',offset=off,count=(len(b)-off)//8).reshape(-1,3,3)
    a=t[(abs(t[:,0,0]-662)<20)&(abs(t[:,0,2]+1016)<20)]
    return (a-[662,-12.367,-1016])@rot
meshes=[read(f) for f in [arg,'Unity/Assets/Resources/Cherry.bytes']]
ink='#202f34';paper='#fcfaf4';green='#076c67';gold='#bd6137';muted='#51666c'
svg=['<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1060" viewBox="0 0 1600 1060">','<rect width="1600" height="1060" fill="'+paper+'"/>']
def text(x,y,text,size=20,w=400,color=ink,anchor='start'):
    svg.append(f'<text x="{x}" y="{y}" font-family="Arial" font-size="{size}" fill="{color}" font-weight="{w}" text-anchor="{anchor}">{text}</text>')
def line(ax,ay,bx,by,col='#d5dad2',width=1):
    svg.append(f'<path d="M{ax} {ay}L{bx} {by}" stroke="{col}" stroke-width="{width}"/>')
text(77,62,'AMHERST     /     CHERRY LANE                                   NATIVE MAP STUDY      01',19,700,green)
text(75,132,'The roof above the porch',57,700)
text(78,178,'Two slices through the house compare the game geometry with the 2015 airborne laser survey.',24,400,muted)
line(77,207,1520,207)
for x,clr,title in [(80,gold,'Earlier build'),(335,green,'Revised build'),(615,ink,'USGS returns within 0.55 m of the slice')]:
    if x==615:svg.append(f'<circle cx="{x+12}" cy="250" r="4" fill="{clr}"/>')
    else:line(x,250,x+43,250,clr,5)
    text(x+(32 if x==615 else 57),257,title,23,600,clr)
text(1520,256,'Metres above the house datum',19,400,muted,'end')
for idx,(x0,x1,start,step,depth,label) in enumerate([(-13,12,113,31,-.42,'Across the gable ends'),(-9,9,997,28,1.24,'From the deck to the porch')]):
    bot=759
    text(start,326,label,28,700)
    def X(t):return round(start+(t-x0)*step,2)
    def Y(h):return round(bot-h*36,2)
    for y in range(0,11,2):
        line(X(x0),Y(y),X(x1),Y(y))
        text(start-19,Y(y)+6,str(y),18,400,muted,'end')
    for x in range(x0+1,x1,4):line(X(x),Y(0),X(x),Y(10),'#e3e6de')
    ix,iz=(u,v) if idx==0 else (v,u)
    use=(ix>=x0)&(ix<=x1)&(abs(iz-depth)<.55)&(k>.05)&(k<10.22)
    for x,y in zip(ix[use],k[use]):
        svg.append(f'<circle cx="{X(x)}" cy="{Y(y)}" r="2.64" opacity=".65" fill="{ink}"/>')
    a=np.arange(x0,x1,.02);z=a*0+depth
    samples=np.array([a,z,z] if not idx else [z,a,z]).T
    for model,clr in zip(meshes,[gold,green]):
        b=cast(model,samples,.002)
        points=[];breaks=True
        for x,y in zip(a,b):
            if not np.isfinite(y):
                breaks=True
                continue
            points.append(('M' if breaks else 'L')+f'{X(x)} {Y(y)}')
            breaks=False
        svg.append('<path fill="none" stroke="'+clr+'" stroke-width="4" stroke-linejoin="round" d="'+' '.join(points)+'"/>')
    text(start,bot+42,'Garage side' if idx==0 else 'Rear yard',21,600,muted)
    text(X(x1),bot+42,'Chimney side' if idx==0 else 'Cherry Lane',21,600,muted,'end')
line(77,850,1520,850)
text(77,900,'Reading the sections',25,700)
text(77,940,'The lines follow the highest surface over each point. Vertical bands of dots can include walls and tree branches.',22,400,muted)
text(77,974,'The same survey informed the model. The lower connector, chimney and trim are interpretations.',22,400,muted)
text(77,1024,'USGS 3DEP  ·  Massachusetts 2015     /     MassGIS Building Structures     /     © OpenStreetMap contributors  ·  ODbL 1.0',18,400,green)
(out/'section.svg').write_text('\n'.join(svg+['</svg>']))
