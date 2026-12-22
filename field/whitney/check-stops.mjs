// Node 22, repository root. No writes. --source checks recipe against real
// survey and final game terrain. --packed also checks both installed files.
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {whitneyStop,isWhitneyStop} from './stops.mjs'
const packed=process.argv[2]==='--packed'
assert(packed||process.argv[2]==='--source','Use --source or --packed')
const load=p=>import(pathToFileURL(resolve(p)))
const {default:map,survey}=await load('scripts/map-native.mjs')
const {height}=await load('scripts/graded-height.mjs')
const raw=JSON.parse(read('Unity/Assets/Resources/RoadRules.json'))
const roads=map.roads.filter(r=>r[1]>=0)
const sub=([x,z],[a,b])=>[x-a,z-b],add=([x,z],[a,b],t)=>[x+t*a,z+t*b]
const dot=([x,z],[a,b])=>x*a+z*b,cross=([x,z],[a,b])=>x*b-z*a
const unit=p=>p.map(x=>x/Math.hypot(...p)),right=([x,z])=>[-z,x]
const mid=(a,b)=>add(a,sub(b,a),.5),dist=(a,b)=>Math.hypot(...sub(a,b))
const round=v=>+v.toFixed(4)
const committed=[
 {row:[587.5445,1048.7801,.9923,.1242,3.048,1,0,0,553,6300399603,-.5083,0,3.3196],
  support:[586.628,1052.011],line:[[587.648,1048.91089],[587.108,1051.31089]],old:[590.9,1049.2],from:[490.2,1036.6]},
 {row:[610.8571,1051.6983,-.9921,-.1252,3.048,1,0,0,553,6300399604,.2335,0,4.2385],
  support:[611.156,1047.464],line:[[611.16335,1049.06258],[610.88665,1051.67296]],old:[607.7,1051.3],from:[703.6,1063.4]}
]
const faces=[]
if(packed){
 const bin=read('Unity/Assets/StreamingAssets/Amherst/paint.bin')
 const index=raw.index.filter(([x,z])=>x===4&&z===7)
 assert.equal(index.length,1)
 const [X,Z,start,n]=index[0]
 assert(start>=0&&n%13===0&&start+n<=bin.length)
 for(let i=start;i<start+n;i+=13){
  const q=[1,5,9].map(k=>[X*144-4+bin.readUInt16LE(i+k)/400,Z*144-4+bin.readUInt16LE(i+k+2)/400])
  const a=cross(sub(q[1],q[0]),sub(q[2],q[0]))/2
  if(Math.abs(a)>1e-10)faces.push({i,kind:bin[i],q,a})
 }
 assert.equal(raw.bars.filter(r=>r[8]===553||isWhitneyStop(r[9])).length,2)
 assert(!raw.bars.some(r=>r[8]===716&&dist([599,1050.2],r)<46),'Unexpected North Whitney control')
}
const local=[]
for(const {row,support,line:[a,b],old,from}of committed){
 const id=row[9],expected=[],dir=unit(sub(old,from)),s=right(dir)
 const emitted=whitneyStop(id,roads,survey,raw.profile,(q,k)=>{assert.equal(k,0);expected.push(q)})
 assert.deepEqual(emitted.map(round),row,'Changed stop '+id)
 assert.equal(expected.length,1)
 const [q]=expected
 assert(dist(mid(q[0],q[3]),a)<.00002&&dist(mid(q[1],q[2]),b)<.00002)
 const source=packed?raw.bars.filter(r=>r[9]===id):[row]
 assert.deepEqual(source,[row])
 const [r]=source,f=r.slice(2,4),track=add(r,s,1.34112),center=mid(a,b),axis=unit(sub(b,a)),normal=right(axis)
 assert(dot(dir,f)>.9999&&Math.abs(dot(sub(r,from),s))<.0001)
 assert(dist(track,center)<.0001)
 const pole=add(add(r,f,r[10]),right(f),r[12])
 assert(dist(pole,support)<.0005)
 assert(dot(sub(pole,from),s)>r[4]+.18,'Pole inside road')
 const inside=p=>Math.abs(dot(sub(p,center),axis))<dist(a,b)*.5+.002&&Math.abs(dot(sub(p,center),normal))<.2306
 const corners=q.map(p=>dot(sub(p,r),s))
 assert(Math.min(...corners)>.005&&Math.max(...corners)<r[4]-.15)
 const y=height(...center),slope=(d,t)=>(height(...add(center,d,t))-height(...add(center,d,-t)))/(2*t)
 const longitudinal=slope(dir,1.5),lateral=slope(s,1)
 assert(Number.isFinite(y)&&Math.max(Math.abs(longitudinal),Math.abs(lateral))<.09)
 const grounds=height(...support)
 assert(Number.isFinite(grounds)&&Math.abs(grounds-y)<.4)
 let count
 if(packed){
  const geom=faces.filter(t=>t.q.every(inside))
  count=geom.length
  assert(geom.every(t=>t.kind===0&&t.a>0),'Wrong paint or winding')
  assert(Math.abs(geom.reduce((c,t)=>c+t.a,0)-dist(a,b)*.4572)<.006,'Incorrect plate coverage')
  const v=geom.flatMap(t=>t.q)
  assert(q.every(c=>v.some(p=>dist(c,p)<.002)),'Missing survey corner')
  // In the road surface implementation all triangle vertices are draped
  // to the terrain's 3 m grid. Check plane interpolation at each centroid.
  for(let {q:[a,b,c]} of geom){
   const m=[(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3]
   const y=(height(...a)+height(...b)+height(...c))/3
   assert(Math.abs(height(...m)-y)<.001,'Bar not split along terrain planes')
  }
  // The original opposite half-bars ran transversely through each old
  // OSM node. There must be no retained 0.455 m stop there on either side.
  const oldZone=p=>Math.abs(dot(sub(p,old),dir))<.31&&Math.abs(dot(sub(p,old),s))<2.68
  const residual=faces.filter(t=>t.kind===0&&t.q.every(oldZone)).reduce((a,t)=>a+Math.abs(t.a),0)
  assert(residual<.05,'Legacy stop faces remain on '+id)
 }
 local.push(r)
 console.log(JSON.stringify({node:id,faces:count,center:center.map(round),triggerError:dist(center,track),
   pole:pole.map(round),verge:round(dot(sub(pole,from),s)-r[4]),y:round(y),poleY:round(grounds),
   alongPercent:round(100*longitudinal),acrossPercent:round(100*lateral)}))
}
const all=packed?raw.bars:[...raw.bars.filter(b=>!isWhitneyStop(b[9])),...local]
// Follow the real polylines on their constant-width Harvard arms and
// interpolated Whitney arms. Check the angular, range and lateral filters
// from Streets.Driver.Limit in both directions. No simulated game ticks.
for(const i of [553,716])for(const sign of [1,-1]){
 const p=roads[i][2],w=raw.profile[i][3],detected=new Set()
 for(let j=2;j<p.length;j+=2){
  const a=p.slice(j-2,j),b=p.slice(j,j+2),d=sub(b,a),v=unit(d).map(c=>c*sign)
  for(let len=.125;len<Math.hypot(...d);len+=.25){
   const t=len/Math.hypot(...d),q=add(a,d,t)
   if(dist(q,[599,1050.2])>23)continue
   const radius=.5*(w[j/2-1]*(1-t)+w[j/2]*t),lane=add(q,right(v),Math.min(1.77,radius*.44))
   for(const bar of all){
    const f=bar.slice(2,4),delta=sub(bar,lane),along=dot(delta,f)
    if(dot(v,f)>=.72&&along>=.25&&along<52&&Math.abs(cross(delta,f))<=bar[4]+.4)detected.add(bar[9])
   }
  }
 }
 assert.deepEqual([...detected],i===553?[sign>0?6300399603:6300399604]:[])
}
console.log((packed?'Packed':'Source')+' Harvard stop and driver-plane checks passed')
