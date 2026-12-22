"""Compare the actual Streetside and Bend native throat captures, root cwd.
Run --control on the historical set, or pass a Bend binder capture directory.
"""
from pathlib import Path
import sys,runpy,contextlib,io,json,argparse,hashlib
import numpy as np
if not __debug__:raise RuntimeError('Run with assertions')
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
switch=Path('scripts/field/stroll/binder_switch.py')
assert sha(switch)=='c1ee28848dbeb161781636d6275c17376e472d30ee48d029745f74a975c2cb76'
assert sha(switch.with_name('binder.csv'))=='266c3422bd6dc01758ea8bf7caf633a7496145429b39ab99adcfd023ae64bca6'
ids=Path('scripts/pavement/south-texels.json')
assert sha(ids)=='19190677ff47ad6b7a2d70524300c57fd967e38205401363f7a6e9271c837856'
old_frames=['64e8ec016aef7339ad1ae55c662371a4a76f8526320748dca87dad464b2168c6','c75e2dfb2a3f5f59cf5ae77813fe82ba5e1289897be59c2b74492e2711b41188','b568225b5e8082feef9ba200258870d83e720ef2e395e6a409424861ccbb1c6a']
def calc(src,old=False):
    log=(src/'game.log').read_text()
    run=(src/'run.txt').read_text()
    assert 'Metal 1920x1080 offscreen=True' in run
    for marker in ('AMHERST failed','Shader error:','ERROR: Shader','Exception:','Unhandled Exception'):
        assert marker not in run+log,marker
    if old:
        assert 'Amherst Streetside.app' in log
        assert [sha(src/f'binder-throat-{n}.png')for n in ['live','ridge','back']]==old_frames
    args=sys.argv
    try:
        sys.argv=[str(switch),str(src)]
        with contextlib.redirect_stdout(io.StringIO()):ctx=runpy.run_path(str(switch))
    finally:sys.argv=args
    X,Z,core,colors=map(ctx.get,('X','Z','core','colors'))
    index=np.floor((X-576)*2).astype(int)+288*np.floor((Z+1152)*2).astype(int)
    cut=np.isin(index,json.loads(ids.read_text()))
    assert cut.sum()==159 and core.sum()==1935
    a,b,c=colors
    def stats(sel):
        e=abs(a[sel]-b[sel]).max(axis=1);ret=abs(a[sel]-c[sel]).max(axis=1)
        return dict(n=int(sel.sum()),rgb=[np.median(q[sel],axis=0).tolist()for q in colors],
          contrast14cm=[float(np.median(g[:,sel])) for g in ctx['contrasts']],
          green=int(((b[:,1]-b[:,2]>=15)&sel).sum()),error=float(e.mean()),changed=int((e>15).sum()),
          back=float(ret.mean()),returnChanged=int((ret>15).sum()))
    report=dict(road5=stats(cut),core=stats(core),control=stats(core&~cut))
    # Independent curb anchor. Measure the real motion of the raised
    # cap normal to each of the 84 registered cross-sections.
    packet=Path('Unity/Assets/Resources/Cherry.bytes').read_bytes()
    xyz,tex=np.frombuffer(packet,offset=76,dtype='<f4').reshape(2,-1,3,3)
    v=((tex[:,:,2]*4)%1-.008)/.984
    idx=np.flatnonzero((tex[:,0,0]==-14)&np.all((abs(v-.52)<1e-5)|(abs(v-.878)<1e-5),axis=1))[::2]
    assert len(idx)==383
    anchors=[]
    for i in idx:
        tri=xyz[i:i+2].reshape(6,3).astype(float);v0=v[i:i+2].ravel()
        A,B=[np.unique(tri[m],axis=0).mean(axis=0)for m in (v0<.7,v0>.7)]
        x,y,z=.5*(A+B)
        if 635.55<x<642.9 and -1090.25<z<-1075.45:anchors.append((A,B))
    assert len(anchors)==84
    A,B=np.array(anchors).transpose(1,2,0)
    def atlas(points,selector):
        x,y,z=points
        if selector==1:y=y+ctx['heights'](ctx['ridge'],x,z)-ctx['heights'](ctx['g'],x,z)
        return ctx['project'](x,y,z,ctx['eyes'][selector])
    residuals=[]
    for i,r in enumerate(ctx['rows']):
        a,b=atlas(A,i),atlas(B,i);p=.5*(a+b);n=(b-a)/np.linalg.norm(b-a,axis=0)
        img=ctx['pixels'](r[0]);delta=np.arange(-12,12.01,.25)
        u,v=(p[:,:,None]+n[:,:,None]*delta).astype(int)
        light=img[v,u]@np.array([.213,.715,.072])
        weight=np.maximum(0,light-134)
        assert np.all(weight.sum(axis=1)>60),'missing raised curb crest'
        residuals.append((weight@delta)/weight.sum(axis=1))
    report['curbResidual']=np.quantile(abs(residuals[0]-residuals[1]),[.5,.95]).tolist()
    print(src,json.dumps(report))
    return report
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--before',type=Path,default=Path('output/stroll-fix-binder'))
    modes=p.add_mutually_exclusive_group(required=True)
    modes.add_argument('--control',action='store_true')
    modes.add_argument('--after',type=Path)
    opt=p.parse_args()
    old=calc(opt.before,True)
    assert old['road5']['green']==120 and old['road5']['changed']==122
    assert old['road5']['rgb'][1]==[111.,120.,89.]
    if opt.control:return
    new=calc(opt.after)
    assert new['road5']['green']<=30,'green intrusion remains'
    assert new['road5']['changed']<=61 and new['road5']['error']<=15,'surveyed return still changes'
    assert abs(new['road5']['rgb'][1][1]-new['road5']['rgb'][1][2])<=9,'inspect color cast'
    assert new['core']['error']<=old['core']['error']+.1
    assert new['control']['error']<=old['control']['error']+1.5,'other paved locations degraded'
    for part in ('road5','core','control'):
        assert new[part]['back']<5 and new[part]['returnChanged']<.04*new[part]['n']
        assert new[part]['contrast14cm'][1]>=1 and min(new[part]['contrast14cm'][::2])>=3
        assert np.max(abs(np.array(new[part]['rgb'][::2])-np.array(old[part]['rgb'][::2])))<=4,'near appearance'
    a,b=new['curbResidual']
    assert a<=.5 and b<=1,'curb reprojection residual'
    print('Bend 159 return samples and 84 raised curb anchors passed')
if __name__=='__main__':main()
