"""Audit the actual LAP1 handoff against the property packet, plan and HDRP channels."""
from pathlib import Path
from collections import Counter
import argparse,sys,struct,hashlib
import numpy as np
if not __debug__:raise RuntimeError("Keep assertions enabled")
p=argparse.ArgumentParser()
p.add_argument('--section',type=Path,help='standalone LAP1 before HRT1 assembly')
p.add_argument('--root',type=Path,default=Path('Unity/Assets/Resources'))
a=p.parse_args()
def sha(b):return hashlib.sha256(b).hexdigest()
if a.section:
 raw=a.section.read_bytes()
else:
 file=(a.root/'Hearth.bytes').read_bytes()
 assert file[:4]==b'HRT1'
 raw=file[8:8+struct.unpack_from('<I',file,4)[0]]
assert struct.unpack_from('<4s3I',raw,0)==(b'LAP1',688,2048,512)
assert len(raw)==4224592
dtype=np.dtype([('owner','<u4'),('face','<u4'),('marker','<3f'),('uv','<f4',(3,2))])
rows=np.frombuffer(raw,dtype,count=688,offset=16)
assert set(rows['owner'])=={2} and (np.diff(rows['face'].astype(int))>0).all()
cherry=(a.root/'Cherry.bytes').read_bytes()
pack=np.frombuffer((a.root/'LoopPackets.bytes').read_bytes(),'<u4').astype(int)
assert list(pack[:3])==[0x3148434c,(len(cherry)-76)//72,10]
assert struct.unpack_from('<2f',cherry,4+8*2)==(662.,-1016.)
pos=3
for slot in range(3):
 count=pack[pos]
 runs=pack[pos+1:pos+1+2*count].reshape(-1,2)
 pos+=2*count+1
faces=np.concatenate([np.arange(i,i+n)for i,n in runs])
mesh=np.frombuffer(cherry,'<f4',offset=76).reshape(2,-1,3,3)
xyz,colors=mesh[:,faces[rows['face']]]
assert np.array_equal(xyz[:,0],rows['marker'])
assert np.all(colors==colors[:,0:1])
linear=colors[:,0].astype(float)
rgb=np.rint((1.055*linear**(1/2.4)-.055)*255).astype(int)
tints=Counter('%02x%02x%02x'%tuple(x)for x in rgb)
assert set(tints)=={'e0cda9','e5d4af','e2d2ac','e0cfac'} and sum(tints.values())==688
# Separate geometric evidence from material IDs. Four outer walls in
# each of three measured runs, every front face split into two triangles.
x,y,z=(xyz.astype(float)-[662,-12.367,-1016]).transpose(2,0,1)
c,s=np.cos(-2.851),np.sin(-2.851)
u,v=x*c+z*s,z*c-x*s
uv=rows['uv'].astype(float)
count=Counter()
sections=[(-4.16,9.45,-4.25,4.66,.22,39),(-13.06,-3.63,-7.03,.39,-.38,25),(-6.45,-4.16,.24,4.66,.22,22)]
for i in range(688):
 found=[]
 for k,(L,R,B,F,bottom,n)in enumerate(sections):
  for side,plane,edge,lo,hi in [('front',v,F+.031,L,R),('rear',v,B-.031,L,R),('left',u,L-.031,B,F),('right',u,R+.031,B,F)]:
   span=v if plane is u else u
   if np.max(abs(plane[i]-edge))>.00011:continue
   if abs(span[i].min()-lo)>.00011 or abs(span[i].max()-hi)>.00011:continue
   assert abs(np.ptp(uv[i,:,0])-(hi-lo)/13.81)<1e-6
   assert abs(np.ptp(uv[i,:,1])-15/512)<1e-7
   head=(5.8532,3.2852,3.520)[k]
   knots=[bottom+q*.15 if k!=0 or q<=33 else 5.17+(q-33)*(head-5.17)/6 for q in range(n)]
   courses=[(a+.005,min(head,b)-.005) for a,b in zip(knots,knots[1:]+[head])]
   assert any(abs(y[i].min()-a)<2e-6 and abs(y[i].max()-b)<2e-6 for a,b in courses),(i,y[i],head)
   assert np.corrcoef(uv[i,:,1],y[i])[0,1]>.99999
   assert np.corrcoef(uv[i,:,0],span[i])[0,1]>.99999
   found.append((k,side))
 assert len(found)==1,(i,found)
 count[found[0]]+=1
assert all(count[k,side]==2*spec[5] for k,spec in enumerate(sections)for side in ['front','rear','left','right'])
# Simulate removal from group zero in order. None of the 688 triangles
# is duplicated into the surviving swatches or any other material group.
assigned=set(rows['face'])
assert len(assigned)==688
retained=np.array([i for i in range(len(faces))if i not in assigned])
assert len(retained)+688==len(faces)
assert np.all(np.diff(retained)>0)
# Reproduce the shader's perceptual blend over a representative swatch.
# These are calculated values, not measured output from a GPU.
tex=np.frombuffer(raw,dtype='u1',offset=16+44*688).reshape(512,2048,4)/127.5-1
assert abs(tex[:,:,3]).max()<.04 and abs(tex[:,:,1]).max()<.27
assert abs(tex[:,:,2]).max()<.13
def shade(t):
 f=t[:,:,0]
 h=np.sqrt(.632)
 return ((h+((f>0)-h)*np.clip(abs(f)*1.23,0,1)**2)**2)/.632
# Use the repeated field at rows 20–31 for clear paint. Lower rows
# deliberately include occlusion under shutters, lamps and the entry.
stats=[]
front=[]
for level in range(7):
 light=shade(tex)
 field=light[320>>level:]
 stats.append([round(float(v),5)for v in (np.mean(field),np.std(field),np.min(field),np.max(field))])
 front.append(float(np.mean(light[:320>>level])))
 if not level:
  lap=field.reshape(12,16,2048).mean(axis=(0,2))
  assert lap[-1]<.85 and lap[7]>.94 and lap[0]>.95
  assert .74<np.mean(light[64:256])<.94
  assert np.std(field)>.035
 tex=tex.reshape(len(tex)//2,2,tex.shape[1]//2,2,4).mean(axis=(1,3))
assert stats[-1][1]<.01 and stats[-1][0]>.98
assert .8<min(front)<max(front)<.95
assert sha(raw)=='f950f6a599eca2fac07354fa478e2fffd5a40b5ce9b9630a76331c6569b74aca' 
print(dict(section=sha(raw),faces=688,owner=2,otherFaces=len(retained),originalTints=tints,albedoMipMeanStdMinMax=stats))
