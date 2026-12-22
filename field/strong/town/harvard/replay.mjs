// Read only. Run from repository root with Node 22. See README.md.
// The projection compares real packed stop planes. It does not run Unity.
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import site from './harvard.json' with {type:'json'}
import {harvardApproaches} from './rule.mjs'
const [mode='--before',file]=process.argv.slice(2)
assert(mode==='--before'&&!file||mode==='--after'&&file,'Use --before or --after SNAPSHOT.json')
const saved=mode==='--after'?JSON.parse(read(file)):null
const {default:map,survey}=await import(pathToFileURL(resolve('scripts/map-native.mjs')))
const roads=map.roads.filter(r=>r[1]>=0)
const sha=x=>createHash('sha256').update(x).digest('hex')
const readJson=f=>JSON.parse(read(f))
const native=readJson('Unity/Assets/Resources/RoadRules.json')
const paint=read('Unity/Assets/StreamingAssets/Amherst/paint.bin')
const {bars,index,profile,stats}=native
const {road,points,junction}=site
const legs=roads[road][2],keep=harvardApproaches(roads,survey,profile)
const sub=([x,z],[a,b])=>[x-a,z-b],dot=([x,z],[a,b])=>x*a+z*b
const unit=p=>p.map(x=>x/Math.hypot(...p)),right=([x,z])=>[-z,x]
const dist=(a,b)=>Math.hypot(...sub(a,b)),dir=b=>b.slice(2,4)
const add=([x,z],[u,v],t)=>[x+t*u,z+t*v]
const rows=bars.filter(b=>points.some(a=>a.node===b[9]))
assert.equal(rows.length,saved?2:4)
assert(profile[road][3].length===legs.length/2&&profile[road][3].every(w=>w===6.096))
const tile=index.find(t=>t[0]===4&&t[1]===7)
const hashParts=parts=>{const h=createHash('sha256');for(const p of parts)h.update(p);return h.digest('hex')}
const cut=[],remove=new Set(),review=[]
function plate(b){
 const d=unit(dir(b)),s=right(d),box=p=>Math.abs(dot(p,d))<.2302&&dot(p,s)>.1372&&dot(p,s)<b[4]-.4172
 let area=0
 const offsets=[]
 for(let f=tile[2];f<tile[2]+tile[3];f+=13){
  if(paint[f]!==0)continue
  const p=[1,5,9].map(a=>sub([572+paint.readUInt16LE(f+a)/400,1004+paint.readUInt16LE(f+a+2)/400],b))
  if(!p.every(box))continue
  const [x,z]=sub(p[1],p[0]),[u,v]=sub(p[2],p[0])
  offsets.push(f);area+=Math.abs(x*v-u*z)/2
 }
 return {area,offsets}
}
const marks=readJson('src/traffic-posts.json')
for(let a of points){
 const j=legs.findIndex((x,i)=>i%2===0&&x===a.point[0]&&legs[i+1]===a.point[1])
 const n={p:a.point,legs:[-1,1].map(s=>({s,i:road,coming:true,d:unit(sub(legs.slice(j+2*s,j+2*s+2),a.point))}))}
 const tag=survey.points.find(r=>r[0]===a.node)[3]
 const matches=rows.filter(b=>b[9]===a.node)
 assert(matches.every(b=>b[8]===road&&b[5]===1&&dist(b,a.point)<.001))
 let incoming,drop
 for(let l of n.legs){
  const retain=keep(n,l,1,a.node,tag)
  const actual=matches.filter(b=>dot(unit(dir(b)),l.d)<-.999999)
  assert.equal(actual.length,retain||!saved?1:0)
  const row=actual[0]??saved.review.find(q=>q.node===a.node).drop
  assert.equal(retain,dot(sub(junction,a.point),dir(row))>0)
  const {area,offsets}=plate(row)
  if(retain||!saved)assert(Math.abs(area-1.12804)<.01,'Could not isolate full physical bar')
  if(retain)incoming=row
  else{
   drop=row
   if(saved)assert.equal(offsets.length,0,'Residual outward stripe')
   else{cut.push(...offsets);remove.add(row)}
  }
 }
 const post=marks.find(row=>row[0]===a.support).slice(1)
 const historic=site.source.landbase.TOA09_INFRA.find(row=>row[0]===a.support)[2]
 assert(dist(post,historic)<.002&&dot(sub(post,a.point),right(dir(incoming)))>3&&dot(sub(post,a.point),dir(incoming))<0)
 review.push({node:a.node,incoming,drop,keptTriangles:plate(incoming).offsets.length})
}
// Reject any accidental change to the original exception's scope.
for(const b of bars)if(!rows.includes(b))assert(keep(null,null,b[5],b[9],null))
assert.equal(remove.size,saved?0:2);assert.equal(cut.length,saved?0:16)
assert.equal(new Set(cut).size,cut.length)
const after=bars.filter(b=>!remove.has(b))
// Closest eligible approach, following Streets.Driver.Limit. A 0.5 m
// horizontal walk along each polyline samples right-lane travel before
// and after the first stop. This tests selection, not dynamic braking.
function replay(set,i,step){
 const p=roads[i][2],w=profile[i][3],j=p.findIndex((x,k)=>k%2===0&&x===junction[0]&&p[k+1]===junction[1])
 const hits=[],ordered=[]
 for(const side of [-1,1]){
  const inc=2*step*side
  let range=0
  for(let k=j;k+inc>=0&&k+inc<p.length&&range<22;k+=inc){
   const a=p.slice(k,k+2),b=p.slice(k+inc,k+inc+2),length=dist(a,b),away=unit(sub(b,a))
   const f=away.map(x=>x*side)
   for(let t=.25;t<length&&t+range<=22;t+=.5){
    const radius=w?(w[k/2]+(w[(k+inc)/2]-w[k/2])*t/length)/2:3.35
    const lane=add(add(a,away,t),right(f),Math.min(radius*.44,1.77))
    const [first]=set.map(r=>[r,dot(sub(r,lane),dir(r))])
      .filter(([r,v])=>dot(dir(r),f)>=.72&&v>=.25&&v<52&&Math.abs(dot(right(dir(r)),sub(r,lane)))<=r[4]+.4)
      .sort((a,b)=>a[1]-b[1])
    if(first)hits.push([(range+t)*side,first[0][9]])
   }
   range+=length
  }
 }
 for(let [,id]of hits.sort((a,b)=>a[0]-b[0]))if(ordered.at(-1)!==id)ordered.push(id)
 return ordered
}
const directions=[]
for(const r of [road,site.throughRoad])for(const s of [1,-1]){
 const seq=points.map(p=>p.node);if(s<0)seq.reverse()
 const observed=replay(bars,r,s),projected=replay(after,r,s)
 assert.deepEqual(observed,r!==road?[]:saved?[seq[0]]:seq)
 assert.deepEqual(projected,r===road?[seq[0]]:[])
 directions.push({road:r,sign:s,observed,projected})
}
// Pin every byte outside the two removed sets including unchanged regions
// within cell 4,7 and all offsets. Read the actual pre-change binary, then
// compute expected hashes without creating any new game asset.
assert.equal(index.at(-1)[2]+index.at(-1)[3],paint.length)
assert.equal(stats.triangles,paint.length/13)
const parts=[],rawTile=[]
let start=tile[2]
for(let offset of cut.sort((a,b)=>a-b)){
 rawTile.push(paint.subarray(start,offset));start=offset+13
}
rawTile.push(paint.subarray(start,tile[2]+tile[3]))
parts.push(paint.subarray(0,tile[2]),...rawTile,paint.subarray(tile[2]+tile[3]))
const shifted=index.map(([x,z,o,n])=>[x,z,o>tile[2]?o-13*cut.length:o,o===tile[2]?n-13*cut.length:n])
const expected={...native,bars:after,index:shifted,stats:{...stats,stops:stats.stops-remove.size,triangles:stats.triangles-cut.length}}
const hashes={ledger:sha(JSON.stringify(site)),paint:hashParts(parts),tile:hashParts(rawTile),rules:sha(JSON.stringify(expected))}
const report={review,directions,hashes,expected:{bars:after.length,stops:expected.stats.stops,triangles:expected.stats.triangles,tile:shifted.find(t=>t[0]===4&&t[1]===7)}}
if(saved){
 assert.deepEqual(review,saved.review);assert.deepEqual(hashes,saved.hashes);assert.deepEqual(report.expected,saved.expected)
}
console.log(JSON.stringify(report,null,2))
