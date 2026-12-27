"""CPU depth-buffered diagnostic plates. Geographic z is south; colors are keyed by material."""
from roads3 import *
from audit import kerb,height
from PIL import Image,ImageDraw,ImageFont
def pagefile():
 path=m/'groundedge.bin'
 data=path.read_bytes()
 assert struct.unpack_from('<q',data,len(data)-8)[0]==(m/'ground.bin').stat().st_size
 magic,n=struct.unpack_from('<II',data)
 assert magic==0x314b5747
 pages={(x,y):data[o:o+s]for x,y,o,s in struct.iter_unpack('<hhii',data[8:8+n*12])}
 masks={}
 with open(m/'campus10.bin','rb')as f:
  _,_,_,_,nx,ny=struct.unpack('<6i',f.read(24));f.seek(nx*ny*2,1)
  for _ in range(struct.unpack('<i',f.read(4))[0]):
   x,y,n=struct.unpack('<hhi',f.read(8));masks[x,y]=f.read(n)
 return pages,masks
pages,masks=pagefile()
def ground(key,base):
 if key not in pages:return np.stack([base*255.,base*0.],2)
 page=np.frombuffer(zlib.decompress(pages[key],-15),'u1').reshape(290,290,4).copy()
 if key in masks:
  mask=np.frombuffer(zlib.decompress(masks[key],-15),'u1').reshape(290,290)
  page[mask>0]=[104,104,104,255];page[mask==1,1]=200
 r,g,b,a=page[1:-1,1:-1].transpose(2,0,1)
 return np.stack([np.where(a<128,base*255.,r*1.),np.where(a<128,0.,g*1.)],2)
def scene(src,center):
 lo=center-75;hi=center+75
 index=read(src/'index.bin')
 surfaces=[];groundmap={}
 with open(src/'world.bin','rb') as f:
  for key,(o,n,s) in index.items():
   cell=tuple(map(int,key.split(',')));a=np.array(cell)*144
   if ((a>hi+10)|(a+154<lo)).any():continue
   f.seek(o);head,t=decode(f.read(n),s)
   pix=np.frombuffer(head[-288**2*4:],'u1').reshape(288,288,4)
   groundmap[cell]=ground(cell,(pix[:,:,0]<106).astype(int))
   v=t[0].astype(float);xy=v[:,:,[0,2]]
   mask=((xy.max(1)>=lo)&(xy.min(1)<=hi)).all(1)
   v=v[mask];xy=xy[mask]
   if not len(v):continue
   rises=v[:,:,1]-height(xy,False)
   v[:,:,1]=height(xy)+kerb(xy,rises,key)
   rgb=t[1,mask].mean(1)
   for a0,col in zip(v,rgb):
    mat=round(col[0])
    if mat<0:color={-14:[203,199,182],-6:[230,224,207],-7:[194,101,65],-28:[230,224,207]}.get(mat,[174,164,140])
    else:color=255*np.clip(col,0,1)**.45
    surfaces.append((a0,color,mat))
 for x,y,k,p,ids in active(src,set(bins([(center,81)]))):
  if max(abs(np.array([x,y])*144+72-center))>155:continue
  sel=((p.max(1)>=lo)&(p.min(1)<=hi)).all(1)
  p=p[sel];k=k[sel]
  if not len(p):continue
  h=height(p)+np.array([.012,.012,.009,.05])[k,None]
  for tri,c in zip(np.stack([p[:,:,0],h,p[:,:,1]],2),k):
   surfaces.append((tri,[[249,246,238],[255,192,38],[63,62,66],[169,158,148]][c],10+c))
 return surfaces,groundmap
def plate(scene0,cam,target,up,center,span,top,name):
 # Inverse depth interpolation, same piecewise terrain diagonal as foreground paint.
 W,H=1800,1440
 focal=1.65 if up==14 else 1.09
 horizon=.29 if up==14 else .52
 c=np.array(cam,float);d=np.array(target)-c;d=d/np.linalg.norm(d)
 eye=np.r_[c,height(c[None])[0]+up];goal=np.r_[target,height(np.array([target]))[0]]
 f=goal-eye;f/=np.linalg.norm(f)
 right=np.r_[-d[1],d[0],0];down=np.cross(right,f)
 depth=np.full((H,W),-1.,'f4')
 rgb=np.zeros((H,W,3),'u1');rgb[:]=[194,206,213]
 def project(xyz):
  q=xyz[:,[0,2,1]]
  if top:return np.column_stack([(q[:,:2]-center)*(W/span)+[W/2,H/2],q[:,2]+500])
  q=q-eye
  z=q@f
  return np.column_stack([W*.5+(q@right)*W*focal/np.maximum(.01,z),H*horizon+(q@down)*W*focal/np.maximum(.01,z),1/np.maximum(z,.01)])
 def draw(v,col):
  p=project(v)
  if (not top and p[:,2].max()>=.17):return
  i,j=np.maximum(np.floor(p[:,:2].min(0)).astype(int),0)
  k,l=np.minimum(np.ceil(p[:,:2].max(0)).astype(int),[W-1,H-1])
  if i>k or j>l:return
  (x,y,z),(a,b,r),(c0,d0,s)=p
  a-=x;b-=y;c0-=x;d0-=y
  det=a*d0-b*c0
  if abs(det)<.0001:return
  u=np.arange(i,k+1)-x;v0=np.arange(j,l+1)[:,None]-y
  m=(u*d0-v0*c0)/det;n=(v0*a-u*b)/det
  value=z+(r-z)*m+(s-z)*n
  db=depth[j:l+1,i:k+1];pixels=rgb[j:l+1,i:k+1]
  ok=(m>=-1e-6)&(n>=-1e-6)&(m+n<=1.000001)&(value>db)
  db[ok]=value[ok];pixels[ok]=col
 surfaces,pages0=scene0
 # Ray/terrain intersection by iterating the grid height. Texture fetched from groundedge.
 origin=np.floor(c/3)*3-114
 gridH=height(np.stack(np.meshgrid(np.arange(78)*3,np.arange(78)*3),2)+origin)
 def heights(q):
  a=(q-origin)/3;i=a.astype(int);x,y=i.transpose(2,0,1);u,v=(a-i).transpose(2,0,1)
  k=(u+v>1).astype(int)
  return gridH[y,x+1]*np.where(k,1-v,u)+gridH[y+1,x]*np.where(k,1-u,v)+gridH[y+k,x+k]*abs(1-u-v)
 for y in range(0,H,60):
  x0=np.arange(W);y0=np.arange(y,y+60)[:,None]
  if top:q=center+np.stack(np.broadcast_arrays(x0-W/2,y0-H/2),-1)*span/W
  else:
   ray=f+(x0[:,None]-W*.5)*right/(W*focal)+(y0[:,:,None]-H*horizon)*down/(W*focal)
   z=eye[2]-up
   for _ in range(4):
    dist=np.clip((z-eye[2])/np.minimum(ray[:,:,2],-.001),.1,105)
    q=eye[:2]+dist[:,:,None]*ray[:,:,:2];z=heights(q)
   depth[y:y+60]=1./dist
  if top:depth[y:y+60]=500+heights(q)
  cell=np.floor(q/144).astype(int);local=np.floor((q-cell*144)*2).astype(int)
  for key,page in pages0.items():
   sel=(cell==key).all(2);u,v=local[sel].T
   uv=np.clip((q[sel]-np.asarray(key)*144)*2-.5,0,286.9999)
   i=uv.astype(int);x1,y1=i.T;fu,fv=(uv-i).T
   mix=(page[y1,x1]*(1-fu[:,None])+page[y1,x1+1]*fu[:,None])*(1-fv[:,None])+(page[y1+1,x1]*(1-fu[:,None])+page[y1+1,x1+1]*fu[:,None])*fv[:,None]
   asphalt=np.clip((mix[:,:1]-124)/8,0,1);path=np.clip((mix[:,1:]-124)/8,0,1)
   rgb[y:y+60][sel]=np.array([75,79,86])*asphalt+(1-asphalt)*(np.array([139,159,103])*(1-path)+np.array([192,187,171])*path)
 for v,color,mat in surfaces:
  normal=np.cross(v[1]-v[0],v[2]-v[0]);normal/=max(np.linalg.norm(normal),1e-8)
  shade=1. if mat>=10 else .61+.35*abs(normal[1])+.17*normal[0]-.12*normal[2]
  draw(v,np.clip(np.array(color)*shade,0,255))
 im=Image.fromarray(rgb).resize((1200,960),Image.Resampling.LANCZOS)
 im.save(name)
 return im
sites=[('university',[-1420,650],[-1442,585],14,[-1434,612],84),('fearing-north',[-1375,1035],[-1389,1011],12,[-1390,1011],60),('fearing-south',[-1378,1066],[-1392,1042],12,[-1390,1041],60)]
def render(src,folder):
 folder.mkdir(exist_ok=True)
 for site,eye,goal,up,mid,span in sites:
  print('drawing',site,flush=True)
  center=np.array(mid);sc=scene(src,center)
  for top in [True,False]:
   name=folder/(site+('-plan' if top else '-3d')+'.png')
   im=plate(sc,eye,goal,up,center,span,top,name)
   im.resize((650,520)).save(folder/('review-'+name.name))
  if site=='university':
   plate(sc,[-1424,634],[-1440,589],2.6,center,span,False,folder/'university-c1.png')
