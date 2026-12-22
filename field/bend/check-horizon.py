"""Static + numeric audit of the 4,-8 Horizon partition. Requires numpy.
Run at the repository root. The signed-player test remains authoritative
for actual Metal layout, shader and texture sampling.
"""
from pathlib import Path
from collections import Counter
import re,sys,struct
import numpy as np
if not __debug__:raise RuntimeError('Enable assertions')
root=Path(sys.argv[1]) if len(sys.argv)>1 else Path('Unity/Assets')
h=(root/'Amherst/Horizon.cs').read_text()
def compact(v):
    return ''.join(re.sub(r'//[^\n]*','',v).split())
src=compact(h)
def require(*parts):
    for s in parts:assert compact(s) in src,s
require('''new Vector2(
            (p.x+10368f+Mathf.Clamp(p.x+7200,0,13248)+(26f/3)*Mathf.Clamp(p.x+3024,0,6048))/(12*8192f),
            (p.y+8496f+Mathf.Clamp(p.y+7056,0,15120)+(26f/3)*Mathf.Clamp(p.y+3744,0,6912))/(12*8192f))''',
        'uv=ValleyUV(p)','Data.Height(p)-.54f','IndexFormat.UInt32',
        'for(int s=0;s<7320;)', 's+=s<504?6:s<1296?12:s<2304?36:s<5400?72:144;',
        'order.Add(k);order.Add(k+1);order.Add(k+w);order.Add(k+w);order.Add(k+1);order.Add(k+w+1);',
        'a.normal+=normal;b.normal+=normal;c.normal+=normal;', 'if(d<348)continue;')
# Only two terms can affect row addressing. Lock the insertion point
# and excluded region to the same predicates used below.
require('ridgeRow=new int[w];for(int j=0;j<w-1;j++)for(int i=0;i<w-1;i++){if(i==0)ridgeRow[j]=order.Count;',
        'if(steps[i]>=-348&&steps[i]<348&&steps[j]>=-348&&steps[j]<348)continue;',
        'ridgeOrder=order.ToArray();samples=new TerrainSample[w*w];',
        'ridge.SetVertexBufferData(samples,0,0,samples.Length,0,MeshUpdateFlags.DontRecalculateBounds);'
        'PublishBendRidge(cell,bounds);ridge.bounds=bounds;',
        'bounds.SetMinMax(new Vector3(first.x,low,last.z),new Vector3(last.x,high,first.z));',
        'if(pendingRidge!=null&&ridgeCell!=cell){if(!jump&&!pendingRidge.IsCompleted)return;'
        'pendingRidge.GetAwaiter().GetResult();pendingRidge=null;}',
        'if(!jump&&(!pendingRidge.IsCompleted||Queued>0||StreamEvents!=0))return;',
        'var bounds=pendingRidge.GetAwaiter().GetResult();pendingRidge=null;',
        'CreateBendRidge();','Destroy(bendSlope);')
assert src.count('PublishBendRidge(')==1
assert not re.search(r'ridgeOrder\[[^\]]+\]=(?!=)',src)
assert src.index('CreateBendRidge();')>src.index('ridge.SetVertexBufferParams(')
src=compact((root/'Amherst/BendHorizon.cs').read_text())
require('const int BendWidth=24;', 'bendBlank=new int[BendWidth*6],bendElements=new int[BendWidth*BendWidth*6];',
        'bendUndo=new int[BendWidth];',
        'image.width!=1024||image.height!=1024||image.mipmapCount!=11',
        'image.wrapMode=TextureWrapMode.Clamp;', 'image.filterMode=FilterMode.Trilinear;',
        'bendSlope.SetTextureScale("_BaseColorMap",new Vector2(64,64));',
        'bendSlope.SetTextureOffset("_BaseColorMap",new Vector2(-32.5f,-23.25f));',
        'ridge.SetIndexBufferParams(ridgeOrder.Length+bendElements.Length,IndexFormat.UInt32);'
        'ridge.SetIndexBufferData(ridgeOrder,0,0,ridgeOrder.Length,BendUpload);'
        'ridge.subMeshCount=2;PublishBendBounds(new Bounds(),0);',
        'renderer.sharedMaterials=new[]{slope,bendSlope};',
        'ridge.SetSubMesh(0,new SubMeshDescriptor(0,ridgeOrder.Length){bounds=bounds,firstVertex=0,vertexCount=samples.Length},BendUpload);',
        'ridge.SetSubMesh(1,new SubMeshDescriptor(ridgeOrder.Length,count){bounds=bounds,firstVertex=0,vertexCount=samples.Length},BendUpload);',
        'for(int n=0;n<bendRows;n++)ridge.SetIndexBufferData(ridgeOrder,bendUndo[n],bendUndo[n],bendStride,BendUpload);'
        'bendRows=0;int d=Distance(cell,new Vector2Int(4,-8));if(d<3||d>15){PublishBendBounds(bounds,0);return;}',
        'int x=144*(4-cell.x)-72,z=144*(-8-cell.y)-72;',
        'int i=Array.BinarySearch(steps,x),j=Array.BinarySearch(steps,z);'
        'int right=Array.BinarySearch(steps,x+144),bottom=Array.BinarySearch(steps,z+144);',
        'int hidden=Array.BinarySearch(steps,348)-Array.BinarySearch(steps,-348);'
        'bendStride=6*(right-i);for(int r=j;r<bottom;r++){'
        'int skip=steps[r]>=-348&&steps[r]<348&&x>=348?hidden:0;'
        'int start=ridgeRow[r]+(i-skip)*6;',
        'Array.Copy(ridgeOrder,start,bendElements,bendRows*bendStride,bendStride);'
        'ridge.SetIndexBufferData(bendBlank,0,start,bendStride,BendUpload);bendUndo[bendRows++]=start;}'
        'ridge.SetIndexBufferData(bendElements,0,ridgeOrder.Length,bendRows*bendStride,BendUpload);'
        'PublishBendBounds(bounds,bendRows*bendStride);')
assert src.count('ridge.SetIndexBufferData(')==4 and 'ridge.SetTriangles(' not in src
src=compact((root/'Amherst/Neighborhood.cs').read_text())
require('static int Distance(Vector2Int a,Vector2Int b)=>Mathf.Max(Mathf.Abs(a.x-b.x),Mathf.Abs(a.y-b.y));',
        'bendSlope.SetColor("_BaseColor",slope.GetColor("_BaseColor"));',
        'bendSlope.SetFloat("_Smoothness",.08f+wet*.18f);','StreamRing(player,center,immediate);')
assert 'town.Stream(player,true);' in compact((root/'Amherst/Homecoming.cs').read_text())
assert 'UpdateHorizon(center,move,jump);' in compact((root/'Amherst/Streaming.cs').read_text())
png=(root/'Resources/BendPage.png').read_bytes()
assert png[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack_from('>II',png,16)==(1024,1024)
meta=(root/'Resources/BendPage.png.meta').read_text()
assert all(t in meta for t in ('enableMipMap: 1','sRGBTexture: 1','streamingMipmaps: 0','maxTextureSize: 1024'))
mat=(root/'Resources/TownSurface.mat').read_text()
assert '_UVBase: 0' in mat and '_UVMappingMask: {r: 1, g: 0, b: 0, a: 0}' in mat
# Analytic coordinate checks at all projected vertices, independent of
# the index-selection code. Z increases south, as in the RGBA capture.
f=np.float32
def u(x):return (x+10368+np.clip(x+7200,0,13248)+(f(26)/3)*np.clip(x+3024,0,6048))/(12*8192)
def v(z):return (z+8496+np.clip(z+7056,0,15120)+(f(26)/3)*np.clip(z+3744,0,6912))/(12*8192)
residual=[]
for start,fun,offset in ((576,u,32.5),(-1152,v,23.25)):
    q=np.arange(start,start+145,6,dtype=np.float32)
    t=fun(q)*64-offset
    assert t.dtype==np.float32 and t[0]==0 and t[-1]==1 and (np.diff(t)>0).all()
    error=np.max(abs(t.astype(float)*144-(q-start)))
    assert error<.0002
    residual.append(round(float(error)*1e3,6))
# Reconstruct the complete original UInt32 buffer. The center region is
# absent. Address rows by their actual starts, including the middle gap.
half=[0]
while half[-1]<7320:
    s=half[-1];half.append(s+next(delta for limit,delta in
        [(504,6),(1296,12),(2304,36),(5400,72),(7320,144)] if s<limit))
axis=np.array([-s for s in half[:0:-1]]+half,dtype='<i4')
w=len(axis)
assert w==471 and w*w==221841
center=(axis[:-1]>=-348)&(axis[:-1]<348)
mask=~(center[:,None]&center[None,:])
zz,xx=np.nonzero(mask)
scatter=np.full(mask.shape,-1,dtype='i4')
scatter[mask]=np.arange(len(xx))*6
# Count emitted elements independently of the flat scatter map.
hidden=int(np.searchsorted(axis,348)-np.searchsorted(axis,-348))
assert hidden==116
rowStart=np.zeros(w-1,dtype='i4')
rowStart[1:]=np.cumsum(((w-1)-center[:-1]*hidden)*6)
assert np.array_equal(rowStart,scatter[:,0])
origin=zz*w+xx
idx=(origin[:,None]+[0,1,w,w,1,w+1]).astype('<u4').ravel()
n=len(idx);space=24*24*6
assert n==1244664 and idx.max()==w*w-1
cpu=idx.tobytes()
def cuts(cell,start):
    edges=axis+cell*144+72
    a,b=np.searchsorted(edges,[start,start+144])
    assert edges[a]==start and edges[b]==start+144
    return a,b
def region(x,z):
    d=max(abs(x-4),abs(z+8))
    if d<3 or d>15:return ()
    i,k=cuts(x,576);j,l=cuts(z,-1152)
    assert 4<=k-i<=24 and 4<=l-j<=24
    starts=scatter[j:l,i:k]
    assert (starts>=0).all() and (np.diff(starts,axis=1)==6).all()
    # Compute expected triangle positions from the exact stage order.
    ref=(np.arange(j,l)[:,None]*w+np.arange(i,k)[None,:])[:,:,None]+[0,1,w,w,1,w+1]
    rows=starts[:,0,None]+np.arange((k-i)*6)
    assert np.array_equal(idx[rows],ref.reshape(len(rows),-1))
    # Exact loop from PublishBendRidge. Check both guard endpoints
    # and every inner slot against the full original scatter map.
    r=np.arange(j,l)
    skip=np.where((axis[r]>=-348)&(axis[r]<348)&(axis[i]>=348),hidden,0)
    base=rowStart[r]+(i-skip)*6
    stride=(k-i)*6
    assert len(r)<=24 and 0<stride<=24*6
    assert np.array_equal(idx[base],r*w+i)
    assert np.array_equal(idx[base+stride-1],(r+1)*w+k)
    assert np.array_equal(rows,base[:,None]+np.arange(stride))
    assert rows.size<=space and not np.any(np.diff(rows.ravel())<=0)
    # A full tile has exactly 144 x 144 m², even when the horizon axis
    # changes intervals inside a tile at the ninth Chebyshev cell.
    lengths=np.diff(axis[i:k+1]);depths=np.diff(axis[j:l+1])
    assert np.isin(lengths,[6,12,36]).all() and np.isin(depths,[6,12,36]).all()
    assert (depths[:,None]*lengths).sum()==144*144
    return rows.ravel()
# Reach every active key in both directions, revisiting an arbitrary
# previous key to model reversals and jumps. The inactive outer frame
# covers the adjacent release and the 5 x 5 central hole.
grid={(x,z):region(x,z) for x in range(-12,21) for z in range(-24,9)}
hist=Counter(len(q)for q in grid.values())
assert hist[0]==153 and max(hist)==3456 and min(k for k in hist if k)==96
gpu=np.zeros(n+space,dtype='<u4')
gpu[:n]=idx
previous=np.array([],dtype='i4')
seen=0
for key in [*grid,*reversed(grid),*sorted(grid,key=lambda p:(p[0]*173+p[1]*37)%967)]:
    ids=grid[key]
    if not len(ids):ids=np.empty(0,dtype='i4')
    # The previous upload remains intact until publication. Restore the
    # old range before applying the new range. Old and new ranges are
    # allowed to intersect. Never edit the source normal index stream.
    assert len(previous)==0 or not gpu[previous].any()
    gpu[previous]=idx[previous]
    assert np.array_equal(gpu[previous],idx[previous])
    gpu[ids]=0
    gpu[n:n+len(ids)]=idx[ids]
    assert not gpu[ids].any() and np.array_equal(gpu[n:n+len(ids)],idx[ids])
    assert len(ids)%6==0 and len(ids)+n<=len(gpu)
    previous=ids
    seen+=1
gpu[previous]=idx[previous]
assert idx.tobytes()==cpu and np.array_equal(gpu[:n],idx)
print(dict(width=w,samples=w*w,originalIndices=n,extraCapacity=space,qualifiedCells=1089-hist[0],
           replayedStates=seen,targetIndices=dict(sorted(hist.items())),maxSTErrorMillimeters=residual))
