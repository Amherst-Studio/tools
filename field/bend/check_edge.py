"""Measure only the 1094 edge visible on both sides of the binder cut."""
from pathlib import Path
import argparse,sys,runpy,contextlib,io
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parent))
from visual1094 import X,Z,scope,verify
from check_binder import switch,old_frames,sha
def observe(path,before=False):
    argv=sys.argv
    try:
        sys.argv=[str(switch),str(path)]
        with contextlib.redirect_stdout(io.StringIO()):ctx=runpy.run_path(str(switch))
    finally:sys.argv=argv
    x=X[scope];z=Z[scope]
    views=[]
    for i,row in enumerate(ctx['rows']):
        if before:assert sha(path/(row[0]+'.png'))==old_frames[i]
        h=ctx['ridge'] if i==1 else ctx['g']
        y=ctx['heights'](h,x,z)
        u,v=ctx['project'](x,y,z,ctx['eyes'][i])
        views.append(((u>0)&(v>0)&(u<1920)&(v<1080),u.astype(int),v.astype(int),row[0]))
    ok=np.logical_and.reduce([q[0]for q in views])
    assert ok.sum()==52
    samples=np.stack([ctx['pixels'](n)[v[ok],u[ok]] for _,u,v,n in views]).astype(int)
    rgb=np.median(samples,axis=1)
    warm=np.sum((samples[:,:,0]-samples[:,:,1]>5)&(samples[:,:,0]>115),axis=1)
    print(path, '52 visible centers, median RGB',rgb.tolist(),'bright brown',warm.tolist())
    return rgb,warm
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--before',type=Path,default=Path('output/stroll-fix-binder'))
    opt=p.add_mutually_exclusive_group(required=True)
    opt.add_argument('--control',action='store_true')
    opt.add_argument('--after',type=Path)
    args=p.parse_args();verify()
    old,old_count=observe(args.before,True)
    if args.control:return
    now,count=observe(args.after)
    assert np.all(now[:,2]+10<old[:,2]),'see remaining beige shoulder'
    assert np.all(count<=old_count//2),'too many brown samples'
    assert np.max(abs(now[0]-now[2]))<=6,'return changed'
    print('Bend visible 1094 edge passed')
if __name__=='__main__':main()
