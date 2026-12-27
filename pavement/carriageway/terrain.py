from data import *
import gzip
survey6=np.memmap(m/'survey.bin','<i2','r',shape=(3900,5500))
patch=np.fromfile(m/'grading.bin',dtype=[('id','<i4'),('data','<i2',(48,48))])
lookup=np.zeros(256*163,int)
lookup[patch['id']]=np.arange(1,len(patch)+1)
grade=np.concatenate([np.zeros((1,48,48),np.int16),patch['data']])
def base6(i,j):
 return (survey6[j//2,i//2]+survey6[j//2,(i+1)//2]+survey6[(j+1)//2,i//2]+survey6[(j+1)//2,(i+1)//2])*.0125-95
ids,hb=np.array(bridges['vertices']).reshape(-1,2).T
ix,jz=ids%11000,ids//11000
k=lookup[ix//48+jz//48*256]
if np.any(k==0):
 more=np.unique((ix//48+jz//48*256)[k==0])
 lookup[more]=len(grade)+np.arange(len(more))
 grade=np.concatenate([grade,np.zeros((len(more),48,48),np.int16)])
grade[lookup[ix//48+jz//48*256],jz%48,ix%48]=np.rint(hb-1000*base6(ix,jz))
college=np.fromfile(m/'college.bin','<f4').reshape(145,97,2)[:,:,0]
mill=np.fromfile(m/'mill.bin','<f4').reshape(45,115)
inlet=np.fromfile(m/'inlet.bin','<f4').reshape(94,151)
flights=[]
with open(m/'campus10.bin','rb') as f:
 def get(fmt):return struct.unpack('<'+fmt,f.read(struct.calcsize('<'+fmt)))
 magic,v,x0,y0,nx,ny=get('6i')
 assert magic==0x41303143 and v==1
 delta=np.frombuffer(f.read(nx*ny*2),'<i2').reshape(ny,nx)
 for _ in range(get('i')[0]):
  _,_,n=get('hhi');f.seek(n,1)
 for _ in range(get('i')[0]):
  width,rise,n,l=get('ffii')
  flights.append((width,np.frombuffer(f.read(n*12),'<f4').reshape(-1,3),[get('ffffi') for i in range(l)]))
 assert not f.read()
def vertex(i,j,cut=True):
 h=base6(i,j)+grade[lookup[i//48+j//48*256],j%48,i%48]*.001
 for a,b,t in [(-1152,-144,college),(-486,-2892,mill),(-450,-3168,inlet)]:
  u,v=i-(a+10800)//3,j-(b+9300)//3
  mask=(u>=0)&(v>=0)&(u<t.shape[1])&(v<t.shape[0])
  if mask.any():
   val=t[v[mask],u[mask]];h[mask]=val if t is college else np.where(val!=0,val,h[mask])
 if cut:
  x,y=i*3-10800,j*3-9300
  z=(x>-444)&(x< -394)&(y>1509)&(y<1564)
  if z.any():
   x,y=x[z],y[z]
   weight=np.clip(np.array([x+444,-394-x,y-1509,1564-y])/6,0,1).prod(0)
   cap=2.35+.09*np.hypot(np.maximum(0,np.maximum(-438-x,x+419)),np.maximum(0,1520-y))+.17*np.maximum(0,y-1546)
   h[z]-=np.maximum(0,h[z]-cap)*weight
 mask=(i>=x0)&(j>=y0)&(i<x0+nx)&(j<y0+ny)
 h[mask]+=delta[j[mask]-y0,i[mask]-x0]*.001
 return h
def height(p,cut=True):
 x,y=np.moveaxis((p.astype(float)+[10800,9300])/3,-1,0)
 i=x.astype(int);j=y.astype(int);u=x-i;v=y-j;k=(u+v>1).astype(int)
 return vertex(i+1,j,cut)*np.where(k,1-v,u)+vertex(i,j+1,cut)*np.where(k,1-u,v)+vertex(i+k,j+k,cut)*abs(1-u-v)
