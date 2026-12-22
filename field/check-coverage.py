"""Read back the generated coverage asset, texture mips and HDRP material.
This is a packed-data check, not a claim that the shader ran in a player.
"""
import hashlib,json,re,struct,subprocess,sys
from pathlib import Path
import numpy as np

if not __debug__:raise RuntimeError('Assertions required')
root=Path('Unity/Assets/Resources')
report=json.loads(subprocess.check_output([sys.executable,'-B',str(Path(__file__).with_name('prepare.py'))]))
raw=(root/'FieldLines.bytes').read_bytes()
assert hashlib.sha256(raw).hexdigest()==report['sha256']
code,start,count,n=struct.unpack_from('<4siii',raw)
assert code==b'FL01'and start==report['first']and n==3*report['filterTriangles']
packed=(root/'Places.bytes').read_bytes()
offset=4+36*start
for i in range(2):
    at=offset+int.from_bytes(packed[:4],'little')//2*i
    assert hashlib.sha256(packed[at:at+36*count]).digest()==raw[16+32*i:48+32*i]
assert hashlib.sha256(raw[112:]).digest()==raw[80:112]
v=np.frombuffer(raw,dtype='<f4',offset=112).reshape(-1,3,5).astype(float)
assert v.shape==(1084,3,5)
q=v[:,:,:3]
assert np.min(np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0])[:,1])>1e-9
uv=v[:,:,3:]
p=q[:,:,[0,2]]
g=np.linalg.solve((uv[:,1:]-uv[:,0:1]),(p[:,1:]-p[:,0:1]))
width=np.linalg.norm(g[:,0],axis=1)/16
# Float32 drift is amplified on tiny terrain splinters. Reject incorrect
# coverage dimensions on all triangles with a visible projected footprint.
area=np.abs(np.linalg.det(p[:,1:]-p[:,0:1]))*.5
assert np.max(abs(width[area>.001]-.107))<.0001
assert abs(area.sum()*8/128*192/256-report['paintedSquareMetres'])<.001
tex=(root/'FilteredBrush.asset').read_text()
assert 'm_FilterMode: 2' in tex and 'm_Aniso: 16' in tex
assert 'm_MipCount: 9' in tex and 'm_AlphaIsTransparency: 0'in tex
alpha=bytes.fromhex(re.search(r'_typelessdata: (\w+)',tex)[1])
fraction=[]
for i in range(9):
    x,y=max(1,128>>i),max(1,256>>i)
    sample=np.frombuffer(alpha,dtype=np.uint8,count=x*y*4).reshape(y,x,4)
    assert np.max(abs(sample[:,:,:3]-np.array([197,189,180])))<=2
    if i==0:
        expected=np.zeros((y,x),dtype=np.uint8)
        expected[32:224,60:68]=255
        assert np.array_equal(sample[:,:,3],expected)
    fraction.append(float(sample[:,:,3].mean()/255))
    assert .91<=fraction[-1]/fraction[0]<=1.01
    alpha=alpha[4*x*y:]
assert not alpha
material=(root/'FilteredPaint.mat').read_text()
guid=re.search('guid: ([a-f0-9]{32})',(root/'FilteredBrush.asset.meta').read_text())[1]
assert guid in material and '_SURFACE_TYPE_TRANSPARENT' in material
for check in ['m_CustomRenderQueue: 2969','_AlphaCutoffEnable: 0','_ZWrite: 0','_EnableBlendModePreserveSpecularLighting: 0','_TransparentDepthPrepassEnable: 0','_TransparentDepthPostpassEnable: 0']:
    assert check in material,check
print(json.dumps(dict(areaM2=float(area.sum()*fraction[0]),maskCoverage=fraction,sha256=report['sha256'])))
