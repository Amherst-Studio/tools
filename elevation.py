"""Prepare the local height field using the AWS open terrain tiles (Terrarium)."""
import numpy as np, math, png, subprocess, pathlib, concurrent.futures, base64, json
def xy(x,z):
    lng,lat=x/82350-72.515,42.39-z/111090
    return (lng+180)*4096/360, (1-math.asinh(math.tan(math.radians(lat)))/math.pi)*2048
x0,z0=-10800,-9300
step=30
width,height=1101,780
a,b=map(math.floor,xy(x0,z0))
c,d=map(math.floor,xy(x0+width*step,z0+height*step))
pixels=np.zeros(((d-b+1)*256,(c-a+1)*256))
def tile(coord):
    x,z=coord
    file=pathlib.Path(f'.cache/{x}-{z}.png')
    if not file.exists(): subprocess.run(['curl','--retry','2','--max-time','35','-fsSL',f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/{x}/{z}.png','-o',str(file)],check=True)
    _,_,rows,_=png.Reader(str(file)).asRGB8()
    rgb=np.array(list(rows),dtype=float).reshape((256,256,3))
    i,j=256*(z-b),256*(x-a)
    pixels[i:i+256,j:j+256]=rgb[:,:,0]*256+rgb[:,:,1]+rgb[:,:,2]/256-32768
print(a,b,c,d)
with concurrent.futures.ThreadPoolExecutor(4) as pool:list(pool.map(tile,[(x,z) for x in range(a,c+1) for z in range(b,d+1)]))
xs=np.array([(xy(x0+i*step,0)[0]-a)*256-0.5 for i in range(width)])
zs=np.array([(xy(0,z0+j*step)[1]-b)*256-0.5 for j in range(height)])
grid=np.array([np.interp(xs,np.arange(len(row)),row) for row in pixels])
grid=np.array([np.interp(zs,np.arange(len(row)),row) for row in grid.T]).T
print(grid.min(),grid.max())
# Smooth one sample to take the edges off lidar artifacts. Store horizontal differences for compression.
for k in (0,1):
    grid=0.5*grid+0.25*(np.roll(grid,1,k)+np.roll(grid,-1,k))
u=np.diff(np.rint(grid*2).astype('<i2'),axis=1,prepend=0).astype('<i2')
open('src/elevation.json','w').write(json.dumps(dict(x0=x0,z0=z0,step=step,width=width,height=height,data=base64.b64encode(u.tobytes()).decode())))
