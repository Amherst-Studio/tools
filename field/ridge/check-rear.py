"""Check only TOA09 4623's rear contact, aerial and laser fit. No asset writes."""
import contextlib,io,json,math,runpy,subprocess
from pathlib import Path
import numpy as np, shapely as sh
here=Path(__file__).resolve().parent
common=Path('scripts/field/ridge')
with contextlib.redirect_stdout(io.StringIO()) as result:
    survey=runpy.run_path(str(here/'rear-survey.py'))
data=json.loads((here/'rear.json').read_text())
assert data==json.loads(result.getvalue()),'Rerun source registration before changing a contact'
D,E,W,H,p,local,world,grade=[survey[k]for k in ('D','E','W','H','pp','local','world','grade')]
setback=json.loads((common/'setback.json').read_text())
source=setback['plan']['retain']
for g,other in zip((D,E,W),[source['rearDeck6032'],*source['rearStairs']]):
    assert np.max(abs(sh.get_coordinates(g)-np.array(other['uv'])))<1e-6
# Area and placement are independent of any pixel contrast.
aerial=json.loads(subprocess.check_output(['node',str(common/'luma.mjs')]))
assert aerial['files']==setback['source']['ortho2025SHA256']
im=np.asarray(aerial['samples'])
u,v=local(im[:,:2]).T
def sample(a):
    ys=im[a,2]
    return (len(ys),np.percentile(ys,[10,50,90]).round(2).tolist())
for label,sel in [('upper',sh.contains_xy(D.buffer(-.22),u,v)&(u<7.98)),
                  ('lower',sh.contains_xy(D.buffer(-.22),u,v)&(u>=7.98)),
                  ('garden',(u>4)&(u<9)&(v< -12.8)&(v> -14.1)),
                  ('7761',sh.contains_xy(E,u,v)),('7764',sh.contains_xy(W,u,v))]:
    print('Aerial',label,'n, p10/p50/p90',sample(sel))

js="""
import {Model} from './src/models.js'
const {rear,rearSolids}=await import(process.argv[1])
const m=rear(new Model())
const caps=[],timber=[]
const tone=new Model()
tone.tri([0,0,0],[0,0,1],[1,0,0],'#644a38')
for(let i=0;i<m.pos.length;i+=9){
  if(m.col[i]===-30)caps.push(m.pos.slice(i,i+9))
  if(tone.col.every((v,k)=>v===m.col[i+k]))timber.push(m.pos.slice(i,i+9))
}
console.log(JSON.stringify({caps,timber,rails:rearSolids()}))
"""
out=json.loads(subprocess.check_output(['node','--input-type=module','-e',js,(here/'rear.mjs').as_uri()]))
pts=np.asarray(out['caps'],dtype='<f4').astype(float).reshape(-1,3,3)
ys=pts[:,:,1]-data['base']
uv=local(pts[:,:,[0,2]])
polys=sh.polygons(uv)
assert len(pts)==59 and sh.is_valid(polys).all() and not sh.is_ccw(sh.get_exterior_ring(polys)).any()
actual=sh.union_all(polys)
goal=sh.union_all([D,E,W])
error=actual.symmetric_difference(goal).area
assert error<.003 and abs(sh.area(polys).sum()-actual.area)<.0001
assert H.intersection(actual).area<.0008
print('Float32 caps',len(pts),'m²',round(actual.area,5),'symmetric difference',round(error,6))
for zone in data['plates']+[s for q in data['runs']for s in q['treads']]:
    matches=np.max(abs(ys-zone['h']),axis=1)<.00001
    plan=sh.Polygon(zone['ring'])
    assert plan.symmetric_difference(sh.union_all(polys[matches])).area<.001
def rectangle(row):
    x,z,w,d,a,empty=row
    c,s=math.cos(a),math.sin(a)
    return sh.Polygon(local(np.array([[-w,-d],[-w,d],[w,d],[w,-d]])*.5@np.array([[c,s],[-s,c]])+[x,z]))
rails=list(map(rectangle,out['rails']))
assert len(rails)==9 and all(goal.buffer(.1).covers(anchor)for anchor in rails)
axis=sh.LineString([[-.01,-11.087],[13.58,-11.087]])
door=sh.LineString([[5.68,-11.087],[5.68,-8.15]])
for label,path,minimum in [('stairs',axis,.37),('to door',door,.31)]:
    gap=min(path.distance(w)for w in [H,*rails])
    assert gap>minimum
    print(label,'minimum raw clearance',round(gap,4),'m')
assert door.difference(actual).length<.0001
for shape,q in zip((E,W),data['runs']):
    u,v,y,cl,last=p.T
    sel=sh.contains_xy(shape,u,v)&(cl==1)&(last==1)&(abs(v-q['centerV'])<.33)&(y<1.5)
    index=np.floor((u[sel]-q['toe'])/q['run']).astype(int)
    Y=np.asarray([q['treads'][k]['h']for k in index])
    residual=np.median(abs(y[sel]-Y))
    slope=np.polyfit(u[sel],y[sel],1)[0]
    assert slope*q['run']>0 and 0<q['rise']<.18 and residual<(.09 if q['id']==7761 else .31)
    toe=np.array([[q['toe'],q['centerV']+offset]for offset in [-.15,0,.15]])
    rises=q['treads'][0]['h']-grade(toe)
    assert rises.min()>.14 and rises.max()<.21
    print(q['id'],'n',int(sel.sum()),'lidar slope',round(slope,4),'median abs residual',round(residual,4),
          'toe rises ±15 cm',rises.round(4).tolist())
# Intersect the actual Float32 stringer triangles with each tread's u
# interval. The top lies at an existing corner or on a clipped edge.
# Sampling only original vertices misses intrusions mid-flight.
timber=np.asarray(out['timber'],dtype='<f4').astype(float).reshape(-1,3,3)
plane=local(timber[:,:,[0,2]])
h=timber[:,:,1]-data['base']
margins=[]
for q in data['runs']:
    for sign in [-1,1]:
        station=q['centerV']+sign*.341
        span=np.ptp(plane[:,:,0],axis=1)
        strip=(np.abs(plane[:,:,1]-station).max(axis=1)<.10)&(span>1.85)
        mask=strip&(np.abs(plane[:,:,0].mean(axis=1)-(q['crest']+q['toe'])/2)<1.1)
        triangles=np.stack((plane[mask,:,0],h[mask]),axis=2)
        assert len(triangles)>=8, f'Missing structural timber on run {q["id"]}, side {sign}'
        for tread in q['treads']:
            u=np.array(tread['ring'])[:,0]
            left,right=min(u),max(u)
            above=[]
            for tri in triangles:
                for (x,y),(xx,yy) in zip(tri,np.roll(tri,-1,axis=0)):
                    if left<=x<=right:above.append(y)
                    for end in [left,right]:
                        if min(x,xx)<end<max(x,xx):
                            above.append(y+(yy-y)*(end-x)/(xx-x))
            assert above, 'Beam does not reach this tread'
            margins.append(tread['h']-max(above))
print('Stringer-to-cap gaps, m',len(margins),round(min(margins),5),round(max(margins),5))
assert len(margins)==46 and min(margins)>.040 and max(margins)<.044, 'Stringer exceeds or misses tread connection'
print('PASS survey and standalone rear geometry')
