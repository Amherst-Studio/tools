// Read back the serialized meshes, collision solids and paint from the game.
// Check against the actual street edges, independent of mast placement.
import {strict as assert} from 'node:assert'
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {gates,track} from './rail-plan.mjs'
import {railCells,railway,railProps} from './railroad.mjs'
import {inside} from '../src/geo.js'
import {height} from './graded-height.mjs'
import {junctionPoles} from './field/junction/supports.mjs'
import {railEnvelope} from './rail-envelope.mjs'
const player=process.argv.includes('--player')
const dir=(player?'Amherst.app/Contents/Resources/Data/':'Unity/Assets/')+'StreamingAssets/Amherst/'
const file=k=>read(dir+k+'.bin')
const world=file('world'),index=JSON.parse(file('index')),paint=file('paint')
assert(read('native/data/survey.bin').equals(file('survey')))
assert(read('Unity/Assets/StreamingAssets/Amherst/grading.bin').equals(file('grading')))
const sweep=railEnvelope(gates,railProps)
const rules=JSON.parse(read('Unity/Assets/Resources/RoadRules.json'))
const wanted=new Map(railProps.map(p=>[p.slice(0,2).join(),p]))
const white=new Map(),panels=[]
let triangles=0
for(const [key,block]of railCells){
 const [offset,size]=index[key]
 const chunk=inflateSync(world.subarray(offset,offset+size))
 const k=4+chunk.readUInt32LE()
 const [items,boxes]=JSON.parse(chunk.subarray(4,k))
 for(const row of boxes){
   const tag=row.slice(0,2).join()
   if(!wanted.has(tag))continue
   assert.deepEqual(row,wanted.get(tag))
   wanted.delete(tag)
   for(const [id,x,,z]of items)if(id>=44&&id<50)assert(Math.hypot(x-row[0],z-row[1])>1.8,'parked car and mast')
 }
 const n=block.mesh.pos.length*4,start=k+288*288*4,half=(chunk.length-start)/2
 // On Main and Whitney the four surveyed utility supports follow the
 // rail packet. Verify the exact suffix before reading its predecessor.
 let end=start+half
 if(key==='3,10'){
   const posts=junctionPoles(key),bytes=posts.pos.length*4
   assert(bytes===4776*36&&posts.pos.length===posts.col.length)
   assert(chunk.subarray(end-bytes,end).equals(Buffer.from(Float32Array.from(posts.pos).buffer)))
   assert(chunk.subarray(end+half-bytes).equals(Buffer.from(Float32Array.from(posts.col).buffer)))
   end-=bytes
 }
 assert(chunk.subarray(end-n,end).equals(Buffer.from(Float32Array.from(block.mesh.pos).buffer)),'position '+key)
 assert(chunk.subarray(end+half-n,end+half).equals(Buffer.from(Float32Array.from(block.mesh.col).buffer)),'materials '+key)
 triangles+=n/36
 for(let i=end-n;i<end;i+=36){
   const x=chunk.readFloatLE(i),y=chunk.readFloatLE(i+4),z=chunk.readFloatLE(i+8)
   sweep.add(chunk,i,x,z)
   if(Math.abs(y-height(x,z)-.028)>.00012)continue
   panels.push([0,12,24].flatMap(j=>[chunk.readFloatLE(i+j),chunk.readFloatLE(i+j+8)]))
 }
}
assert.equal(wanted.size,0)
assert.equal(triangles,railway.triangles)
for(const [x,z,off,n]of rules.index){
 if(!gates.some(h=>Math.abs(h.x-x*144)<270&&Math.abs(h.z-z*144)<270))continue
 const arr=[]
 for(let i=off;i<off+n;i+=13){
   if(paint[i]!==0)continue
   arr.push([1,5,9].flatMap(j=>[x*144+paint.readUInt16LE(i+j)/400-4,z*144+paint.readUInt16LE(i+j+2)/400-4]))
 }
 white.set([x,z].join(),arr)
}
function hit([x,z]){
 return white.get([Math.floor(x/144),Math.floor(z/144)].join())?.some(t=>Math.abs(x-t[0])<5&&inside(x,z,t))
}
let coverage=0,letters=0,bars=0,postCount=0
for(const h of gates){
 const objects=railway.records.filter(a=>a.road===h.name)
 if(h.deck){
    assert(objects.every(a=>a.clearance>4.4),'bridge center clearance')
    continue
 }
 assert.equal(objects.length,2)
 for(const {x,z,gate}of objects){
   assert.equal(gate,h.control.includes('Gates'))
   assert(h.route.locate(x,z).d-h.half>1.12&&track.locate(x,z).d>2.89,h.name+' mast')
   postCount++
 }
 for(let j=-10;j<=10;j++){
   const [x,z]=track.at(h.station+.1+j*h.half*Math.hypot(1,h.skew)*.1,.131)
   assert(panels.some(t=>Math.abs(x-t[0])<5&&inside(x,z,t)),h.name+' track bed '+j)
   coverage++
 }
 for(const [i,[X,ends,stop]]of (h.marks||[]).entries()){
    const side=i?-1:1,lane=side*Math.min(h.half-.3,3.48)/2
    for(const bar of [...ends,stop]){
       for(let t of [-.59,0,.59])assert(hit(h.route.at(h.t+bar,lane+t)),h.name+' transverse '+bar)
       bars++
    }
    if(X){
      assert(hit(h.route.at(h.t+X,lane)),h.name+' X')
      letters++
    }
 }
}
assert.equal(postCount,14);assert.equal(letters,11)
const envelope=sweep.run()
const report={metres:Math.round(track.s),triangles,cells:railCells.size,coverage,advanceSymbols:letters,bars,postCount,objects:railway.records,envelope}
mkdirSync('output/gable-study',{recursive:true})
write('output/gable-study/rail'+(player?'-player':'')+'.json',JSON.stringify(report,null,2)+'\n')
console.log({triangles,coverage,letters,bars,postCount})
for(const r of envelope){
 assert(r.solidGap>0,r.name+' solid within a travel lane')
 assert(r.gradeChangePoints.max<=1,r.name+' wheelbase grade change above one percentage point')
 if(r.headroom!==null)assert(r.headroom>4.4,r.name+' bridge clearance')
}
