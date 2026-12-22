// Run from the repository root. Read only. Private figures are not dependencies.
// node PATH/check-minor.mjs --before > SNAPSHOT.json
// node PATH/check-minor.mjs --after SNAPSHOT.json
// A bake is the integrator's responsibility, never this script's.
import ledger from './minor-stops.json' with {type:'json'}
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFileSync as read} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const {default:map,survey}=await import(pathToFileURL(resolve('scripts/map-native.mjs')))
const [mode,manifest]=process.argv.slice(2)
const before=mode==='--before'
assert(before&&!manifest||mode==='--after'&&manifest,'Pass --before or --after SNAPSHOT.json')
const digest=p=>createHash('sha256').update(p).digest('hex')
const id=digest(JSON.stringify(ledger)),saved=before?null:JSON.parse(read(manifest))
if(!before)assert.equal(saved.ledger,id,'Different ledger')
const roads=map.roads.filter(r=>r[1]>=0)
const paint=read('Unity/Assets/StreamingAssets/Amherst/paint.bin')
const rules=JSON.parse(read('Unity/Assets/Resources/RoadRules.json'))
const {bars,index,profile,stats,...staticRules}=rules
assert.equal(stats.stops,bars.filter(b=>b[5]===1).length)
assert.equal(stats.triangles*13,paint.length)
assert.equal(stats.tiles,index.length)
assert.equal(roads.length,profile.length)
const dist=([x,z],[a,b])=>Math.hypot(x-a,z-b)
const dot=([x,z],[u,v])=>x*u+z*v
const sub=([x,z],[a,b])=>[x-a,z-b]
const unit=([x,z])=>[x/Math.hypot(x,z),z/Math.hypot(x,z)]
const station=(p,[x,z])=>p.findIndex((a,j)=>j%2===0&&a===x&&p[j+1]===z)
const removed=new Set(),deleted=new Set(),checked=[]
// Iterate actual binary triangles over the local 3x3 neighborhood. A
// candidate belongs to the bar only if ALL corners fit the expected box.
// Vertex coordinates are stored at 2.5mm, direction cosines to 4 decimals.
function plate(row){
 const [x,z,u,v,h]=row,s=unit([-v,u]),d=unit([u,v]),t=.0027
 const lo=.14,hi=h-.42,w=.455
 const inside=p=>Math.abs(dot(p,d))<=w*.5+t&&dot(p,s)>=lo-t&&dot(p,s)<=hi+t
 const faces=[]
 let area=0
 for(let [X,Z,o,n]of index){
  if(Math.abs(X*144+72-x)>79||Math.abs(Z*144+72-z)>79)continue
  for(let f=o;f<o+n;f+=13){
   if(paint[f]!==0)continue
   const p=[1,5,9].map(k=>[X*144-4+paint.readUInt16LE(f+k)/400-x,Z*144-4+paint.readUInt16LE(f+k+2)/400-z])
   if(!p.every(inside))continue
   const [a,b]=[sub(p[1],p[0]),sub(p[2],p[0])]
   area+=Math.abs(a[0]*b[1]-a[1]*b[0])/2
   faces.push(f)
  }
 }
 return {area,faces,target:(hi-lo)*w}
}
assert.equal(ledger.sites.length,5)
for(let site of ledger.sites){
 const {id:label,junction,crossRoad}=site
 assert(station(roads[crossRoad][2],junction)>=0,label+' cross street moved')
 for(let a of site.approaches){
  const {node,road,way,at,travel,stopTag='minor'}=a
  const source=survey.points.filter(row=>row[0]===node)
  assert.equal(source.length,1)
  const [,x,z,t]=source[0]
  assert.deepEqual([x,z],at)
  assert(t.highway==='stop'&&!t.direction&&(t.stop??null)===stopTag,node+' source tags changed')
  assert.equal(survey.wayIds[road],way)
  assert.equal(profile[road][0],0)
  const path=roads[road][2],p=station(path,at),q=station(path,junction)
  assert(p>0&&p<path.length-2&&q>=0&&q!==p,node+' no longer interior')
  assert.equal(travel,q>p?'forward':'backward')
  const sign=Math.sign(q-p),prev=p-sign*2,next=p+sign*2
  const towards=unit(sub(at,path.slice(prev,prev+2)))
  const away=unit(sub(at,path.slice(next,next+2)))
  // Keep the explicit field-facing direction separate from the inferred
  // lost upstream leg. Do not assume a straight road on the southern bend.
  const rows=bars.filter(b=>b[9]===node)
  assert.equal(rows.length,before?2:1,node+' expected exactly '+(before?2:1)+' stops')
  assert(rows.every(b=>b[5]===1&&b[8]===road&&b[6]===0&&b[7]===0),node+' non-stop changed')
  const inbound=rows.find(b=>dot(towards,unit(b.slice(2,4)))>.999999)
  assert(inbound&&dist(inbound,at)<.001,node+' inbound approach changed')
  const kept=plate(inbound)
  assert(Math.abs(kept.target-kept.area)<.011,node+' missing or duplicated outbound-facing stop on inbound lane')
  let drop
  if(before){
   drop=rows.find(b=>dot(away,unit(b.slice(2,4)))>.999999)
   assert(drop&&drop!==inbound&&dist(drop,at)<8,node+' unexpected heading or offset')
   removed.add(drop)
  }else{
   const prior=saved.checked.find(r=>r.node===node)
   assert.deepEqual(inbound,prior.inbound,node+' incoming stop or post changed')
   drop=prior.drop
  }
  const extra=plate(drop)
  if(before){
   assert(Math.abs(extra.target-extra.area)<.011,node+' outbound plate unresolved')
   for(const f of extra.faces){assert(!deleted.has(f));deleted.add(f)}
  }else assert.equal(extra.faces.length,0,node+' old mirror paint remains')
  checked.push({label,node,inbound,drop,kept:kept.faces.length,omitted:extra.faces.length})
 }
}
assert.equal(new Set(checked.map(c=>c.node)).size,8)
assert.equal(removed.size,before?8:0)
// A dropped control can alter first-use order of native tile buffers. Check
// every byte in every tile in local order, allowing only tile-directory
// reordering and its consequent offsets. Require exact control array order.
const tileKeys=new Set(),tiles=[]
const cut=[...deleted].sort((a,b)=>a-b)
let pos=0,k=0
for(const [x,z,o,n]of index){
 const key=x+','+z
 assert(!tileKeys.has(key)&&o===pos&&n>0&&n%13===0,'tile directory '+key)
 tileKeys.add(key)
 const h=createHash('sha256');let start=o,count=0
 while(k<cut.length&&cut[k]<o+n){
   const f=cut[k++]
   assert(f>=start&&f%13===0);h.update(paint.subarray(start,f));start=f+13;count++
 }
 h.update(paint.subarray(start,o+n))
 if(n-count*13>0)tiles.push([key,n-count*13,h.digest('hex')])
 pos+=n
}
assert.equal(pos,paint.length);assert.equal(cut.length,k)
tiles.sort((a,b)=>a[0]<b[0]?-1:1)
const expected={bars:digest(JSON.stringify(bars.filter(b=>!removed.has(b)))),
 controls:bars.length-removed.size,stops:stats.stops-removed.size,
 triangles:stats.triangles-deleted.size,tiles:tiles.length,paint:digest(JSON.stringify(tiles)),
 rest:digest(JSON.stringify({...staticRules,profile,stats:{...stats,stops:0,triangles:0,tiles:0}}))}
if(before)console.log(JSON.stringify({ledger:id,checked,removedTriangles:cut.length,expected},null,2))
else{
 assert.deepEqual(expected,saved.expected,'Unrelated paint, signs, signals, rule fields or stats changed')
 console.log('Verified eight incoming approaches, removed only eight outward mirrors, '+saved.removedTriangles+' faces absent, all other native paint and rules preserved.')
}
