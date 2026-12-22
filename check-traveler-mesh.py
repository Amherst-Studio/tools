"""Validate skin channel data, weights and triangle normals in cooked Unity 6 assets."""
from pathlib import Path
import json, re, numpy as np
base=Path('Unity/Assets/Resources/Afterhours/People')
def read(i):
    text=(base/f'skin{i}.asset').read_text()
    count=int(re.search(r'm_VertexCount: (\d+)',text)[1])
    bones=text.count('  - e00: ')
    def raw(key): return bytes.fromhex(re.search(key+r': ([0-9a-f]+)',text)[1])
    indices=np.frombuffer(raw('m_IndexBuffer'),dtype='<u2').reshape(-1,3)
    data=raw('_typelessdata')
    def align(x):return (x+15)//16*16
    stream0=np.frombuffer(data,dtype='<f4',count=10*count).reshape(-1,10)
    stream1=np.frombuffer(data,dtype='<f4',offset=align(40*count),count=2*count).reshape(-1,2)
    stream2=np.frombuffer(data,dtype='<f4',offset=align(40*count)+align(8*count),count=8*count).reshape(-1,8)
    position=stream0[:,:3];normal=stream0[:,3:6];tangent=stream0[:,6:9]
    weights=stream2[:,:4];joints=stream2[:,4:].view('<u4')
    assert indices.max()<count and joints.max()<bones
    assert np.isfinite(stream0).all() and np.isfinite(stream1).all()
    assert np.isfinite(weights).all() and np.min(weights)>=0
    assert np.abs(weights.sum(axis=1)-1).max()<.001
    assert np.abs(np.linalg.norm(normal,axis=-1)-1).max()<.001
    assert np.abs(np.linalg.norm(tangent,axis=-1)-1).max()<.001
    assert (np.abs(stream0[:,9])==1).all()
    triangles=position[indices]
    cross=np.cross(triangles[:,1]-triangles[:,0],triangles[:,2]-triangles[:,0])
    surface=np.linalg.norm(cross,axis=1)
    signs=(cross*normal[indices].mean(axis=1)).sum(axis=1)
    return dict(id=i,vertices=count,bindposes=bones,triangles=len(indices),payload_bytes=len(data)+indices.nbytes,
               weight_error=float(np.abs(weights.sum(axis=1)-1).max()),
               zero_area_faces=int((surface==0).sum()),normal_disagreement_pct=float(100*surface[signs<0].sum()/surface.sum()))
report=[read(i) for i in range(3)]
for s in report: print(s)
Path('output/afterhours-study/mesh-report.json').write_text(json.dumps(report,indent=2)+'\n')
