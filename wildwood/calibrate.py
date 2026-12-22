"""Refit Wildwood's median alignment from signed observations, no network or writes.
Optional --sources rechecks TOA09 plus 7 cached 2025 tiles in memory.
Run from repo root with .cache/alignment/tools/bin/python -B.
"""
import hashlib,json,sys,subprocess
from pathlib import Path
import numpy as np

folder=Path(__file__).resolve().parent
source_file=Path(sys.argv[sys.argv.index('--packet')+1]) if '--packet'in sys.argv else Path('src/wildwood-parking.json')
p=source_file.read_bytes()
m=json.loads((folder/'measurements.json').read_bytes())
assert hashlib.sha256(p).hexdigest()==m['surveyPacketSha256']
p=json.loads(p)
delta=np.array(p['registration']['offsetUV'])
references=p['parking']+p['crosswalk']
lines={r['id']:np.array(r['line']) for r in references}
source=m['observations']

def fit(a,b):
    v=np.zeros(2)
    for cutoff in (3,1,.5,.28,.22,.22,.22):
        w=np.minimum(1,cutoff/np.maximum(abs(a@v-b),1e-6))
        v=np.linalg.lstsq(a*w[:,None],b*w,rcond=None)[0]
    return v

def normal(segment):
    v=segment[1]-segment[0]
    return np.array([v[1],-v[0]])/np.linalg.norm(v)

def recheck_town():
    sys.path.insert(0,str(Path('scripts').resolve()))
    from amherst_2009 import read
    import shapely as sh
    x,z,a=p['axes']['origin']
    rot=np.array([[np.cos(a),-np.sin(a)],[np.sin(a),np.cos(a)]])
    for layer,refs in [('PARKING',[p['median']]),('SWALK',[p['link']]),
                       ('INFRA',p['context']),('PAVE_MARK',references+p['directional'])]:
        features={i:(t,g) for i,t,g in read(layer,(10,339,204,114))}
        for r in refs:
            tag,g=features[r['id']]
            if layer=='PARKING':
                assert tag=='PRKNG-PAV' and len(g.geoms)==1 and len(g.geoms[0].interiors)==1
                g=g.geoms[0].interiors[0]
            else:
                assert tag==r['type']
            points=(sh.get_coordinates(g)-[x,z])@rot
            expected=r['ring'] if 'ring' in r else r['line'] if 'line' in r else [r['point']]
            assert np.array_equal(points.round(5),expected),r['id']

def recheck_image():
    cfg=m['projection']
    # Use the project's regular decoder and return raw pixels only through this
    # private pipe. No output images or source pixels ship with the game.
    keys=sorted(cfg['hash'])
    for k in keys:
        raw=Path('.cache/road-survey',k+'.jpg').read_bytes()
        assert hashlib.sha256(raw).hexdigest()==cfg['hash'][k],k
    decoder="""
    import {loadImage,createCanvas} from '@napi-rs/canvas'
    const ctx=createCanvas(256,256).getContext('2d')
    for(const k of process.argv.slice(1)){
        const img=await loadImage('.cache/road-survey/'+k+'.jpg')
        ctx.drawImage(img,0,0)
        process.stdout.write(Buffer.from(ctx.getImageData(0,0,256,256).data))
    }
    """
    data=subprocess.check_output(['node','--input-type=module','-e',decoder,*keys])
    tiles=np.frombuffer(data,np.uint8).reshape(len(keys),256,256,4)
    addresses=np.array([k.split('-')for k in keys],int)
    lo=addresses.min(0)
    w,h=(addresses.max(0)-lo+1)*256
    image=np.zeros((h,w,3))
    for (x,y),tile in zip((addresses-lo)*256,tiles):
        image[y:y+256,x:x+256,:]=tile[:,:,:3]
    x,z,a=p['axes']['origin']
    c,s=np.cos(a),np.sin(a)
    def interpolate(arr,x,y):
        i=x.astype(int);j=y.astype(int)
        u=x-i;v=y-j
        return (arr[j,i]*(1-u)+arr[j,i+1]*u)*(1-v)+(arr[j+1,i]*(1-u)+arr[j+1,i+1]*u)*v
    # Mercator XYZ zoom 19. Keep the same two-stage pixel-center sampling as QA.
    h,w,ppm=cfg['h'],cfg['w'],cfg['ppm']
    u=(np.arange(w)+.5)/ppm+cfg['west']
    result=np.empty((h,w))
    for j in range(h):
        v=(j+.5)/ppm+cfg['north']
        lat=np.deg2rad(42.39-(z+s*u+c*v)/111090)
        lon=-72.515+(x+c*u-s*v)/82350
        px=((lon+180)*524288/360-lo[0])*256-.5
        py=((1-np.arcsinh(np.tan(lat))/np.pi)*262144-lo[1])*256-.5
        result[j]=np.mean([np.floor(interpolate(image[:,:,k],px,py)+.5) for k in range(3)],axis=0)
    obs=[]
    for fid,points in lines.items():
        if not (19589<=fid<=19601 or 19603<=fid<=19634 or 19639<=fid<=19653 or
                fid in (19602,19854,19635,26148,26149,26151)):continue
        for j,(A,B) in enumerate(zip(points,points[1:])):
            n=normal([A,B])
            steps=np.linspace(.18,.81,int(np.linalg.norm(B-A)/.18))
            segment=A+(B-A)*steps[:,None]
            offsets=np.arange(-1.8,1.825,.025)
            xy=(segment[:,None,:]+offsets[None,:,None]*n-[cfg['west'],cfg['north']])*ppm-.5
            strip=interpolate(result,xy[:,:,0],xy[:,:,1])
            response=strip[:,13:-13]-.5*(strip[:,:-26]+strip[:,26:])
            r=response.mean(axis=0);i=r.argmax()
            d=offsets[i+13];agree=np.mean(response[:,i]>5)
            if r[i]>=6 and agree>=.48 and abs(d)<=1.415:
                obs.append([fid,j,float(d),float(r[i]),float(agree)])
    assert len(obs)==len(source)
    assert np.all(np.abs(np.array(obs)-source)<[.01,.01,.001,.006,.00051])
    yy,xx=np.mgrid[348:365,480:497]
    weight=np.maximum(result[yy,xx]-170,0)
    spot=np.array([np.average(v+.5,weights=weight)for v in [xx,yy]])/ppm+[cfg['west'],cfg['north']]
    assert np.array_equal(spot.round(4),m['registration']['flag']['whiteSpot'])

def check():
    rows=np.array([normal(lines[i][j:j+2])for i,j,*_ in source])
    offset=np.array([r[2]for r in source])
    assert len(rows)==39
    hold=np.arange(len(source))%4==0
    train=fit(rows[~hold],offset[~hold]); full=fit(rows,offset)
    for vector,mask,key in [(train,hold,'holdout'),(full,np.ones(len(rows),bool),'overall')]:
        residual=abs(rows[mask]@vector-offset[mask])
        for stage,values in [('before',abs(offset[mask])),('after',residual)]:
            expected=m['registration'][key][stage]
            assert np.array_equal(np.quantile(values,[.5,.9,1]).round(4),[expected[k]for k in ('p50','p90','max')])
    assert np.array_equal(train.round(4),m['registration']['deltaTrain'])
    assert np.array_equal(full.round(4),delta)
    F=next(q['point']for q in p['context']if q['id']==7785)
    assert np.linalg.norm(delta+F-m['registration']['flag']['whiteSpot'])<.08
    if '--sources' in sys.argv:
        recheck_town()
        recheck_image()
    print(json.dumps({'useOffsetUV':delta.tolist(),'observations':len(rows),'heldOut':int(hold.sum()),
          'heldResidualM':m['registration']['holdout']['after'],'sourcesRechecked':'--sources'in sys.argv}))

if __name__=='__main__':check()
