// Read-only, run at project root. Verify both route compilers and the full
// byte-level paint delta independently of the Wildwood school mesh checker.
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {geography} from '../../src/geo.js'
import {places} from '../../src/places.js'
import ledger from '../../src/wildwood-registration.json' with {type:'json'}
import {schoolStops,schoolFrame} from '../school-sites.mjs'
import map,{survey} from '../map-native.mjs'
const args=process.argv.slice(2)
assert(!args.length||args.length===2&&args[0]==='--trial','expected --trial folder or no arguments')
const before='.source-versions/grove-release-01'
const root=args.length?join(args[1],'pair'):'.'
const markings=args.length?join(args[1],'paint-pair'):'.'
const source='native/data/routes.bin',game='Unity/Assets/StreamingAssets/Amherst/'
const final=game+'routes.bin',rules='Unity/Assets/Resources/RoadRules.json'
const frozen=(file,sha)=>{
 const bytes=read(join(before,file))
 assert.equal(digest(bytes),sha,'unexpected Grove input '+file)
 return bytes
}
const digest=b=>createHash('sha256').update(b).digest('hex')
const positions=[30043,29874,29705,29536,29371]
assert.equal(ledger.road,2277)
assert.deepEqual(ledger.steps,[[91.4,248.2,91.22,247.95],[85.4,256.7,85,256.6],[83.3,269.7,82.3,269.7]])
const geo=geography(map),targets=places(geo)
const roads=map.roads.filter(r=>r[1]>=0)
geo.largest.forEach((n,i)=>n.id=i)
const nodes=geo.largest.map(n=>[n.x,n.z,...n.edges.map(e=>e.to.id)])
const stops=targets.map(t=>[t.x,t.z,t.h,t.name,t.area,t.note,t.a.id,t.b.id])
// native-data writes all stops. architecture then projects the three school
// destinations independently. Copying the first file over both is an error.
const raw=JSON.stringify({roads,nodes,stops},(k,v)=>typeof v==='number'?Math.round(v*1000)/1000:v)
const projected=JSON.stringify(schoolStops(JSON.parse(raw),geo))
function route(file,hash,compiled){
 const original=JSON.parse(frozen(file,hash))
 const line=original.roads[2277][2]
 for(const [i,[x,z,X,Z]] of ledger.steps.entries()){
  const j=38+2*i,id=positions[i+1]
  assert.deepEqual(line.slice(j,j+2),[x,z])
  assert.deepEqual(original.nodes[id],[x,z,positions[i],positions[i+2]])
  assert(!original.stops.some(row=>row.slice(6).includes(id)))
  line.splice(j,2,X,Z)
  original.nodes[id].splice(0,2,X,Z)
 }
 const packed=read(join(root,file))
 assert(packed.equals(Buffer.from(JSON.stringify(original))),'unexpected graph change in '+file)
 assert(packed.equals(Buffer.from(compiled)),'compiler and packed graph differ in '+file)
 return digest(packed)
}
const nativeHash=route(source,'256174add058518006423e03ca4f14f76a505e0dd9f48584e79c3c0b26a9c416',raw)
const unityHash=route(final,'dd434d0b6555cc723318d6e32ecc684b8b37db6aff73b9f278675f21a1e6260c',projected)
// Four generic white bars per crossing were superseded by the dedicated
// survey mesh. A single contiguous range was removed from tile (0,1).
const old=frozen(game+'paint.bin','aeb1dcf2e50628bf11b5fa2678a1b91098f8b669ca5356ff82bc27f2dddfb9d0')
const metadata=JSON.parse(frozen(rules,'64114986affeb91067b7dd17b3b15f5742a011a455cc1830a97c38a4057095da'))
const next=read(join(markings,game+'paint.bin'))
const first=123058,removed=42*13,last=first+removed
assert(next.subarray(0,first).equals(old.subarray(0,first)))
assert(next.subarray(first).equals(old.subarray(last)))
assert.equal(digest(old.subarray(first,last)),'68a17458190c866654d13ae6cd9735ed0cb0149c97d69612eda703de7f873475')
const crossings=[[6304679661,113,269.2],[6304679664,95.9,244.3]]
for(const [id,x,z] of crossings)
 assert.deepEqual(survey.points.filter(q=>q[0]===id),[[id,x,z,{highway:'crossing',crossing:'uncontrolled'}]])
const wild=schoolFrame('wild'),counts=[0,0]
for(let i=first;i<last;i+=13){
 assert.equal(old[i],0)
 const points=[i+1,i+5,i+9].map(k=>[old.readUInt16LE(k)/400-4,old.readUInt16LE(k+2)/400+140])
 const hit=crossings.findIndex(([,x,z])=>points.every(([a,b])=>Math.hypot(x-a,z-b)<2.51))
 assert(hit>=0,'deleted paint outside crossing')
 counts[hit]++
 for(const q of points){
  const [u,v]=wild.local(...q)
  assert(u>=-44.48&&u<=-39.67&&v>=-47.01&&v<=-12.49)
 }
}
assert.deepEqual(counts,[22,20])
let cursor=0,changes=0
for(const row of metadata.index){
 const [i,j,p,n]=row
 assert.equal(p,cursor)
 assert(n>0&&n%13===0)
 if(i===0&&j===1){
  assert(p<=first&&p+n>=last)
  row[3]-=removed
  changes++
 }else if(p>first)row[2]-=removed
 cursor+=n
}
assert.equal(cursor,old.length)
assert.equal(changes,1)
assert.equal(metadata.stats.triangles,old.length/13)
metadata.stats.triangles=next.length/13
assert(read(join(markings,rules)).equals(Buffer.from(JSON.stringify(metadata))),'unrelated control, profile or paint index change')
console.log(JSON.stringify({trial:!!args.length,nativeHash,unityHash,road:2277,changedNodes:positions.slice(1,4),removedTriangles:counts,paintCells:changes,triangles:metadata.stats.triangles}))
