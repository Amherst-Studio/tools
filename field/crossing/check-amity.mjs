// Read-only, from project root. Exercise the packed grading data in memory.
// Pass --packed to require the completed bake rather than test a proposal.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import map,{survey} from '../../map-native.mjs'
import {edgeWidth} from '../../widths.mjs'
import {terrain} from '../../terrain.mjs'
import {baseHeight,height} from '../../graded-height.mjs'
import {amityGrade} from './amity.mjs'

const file=process.env.AMHERST_GRADE_INPUT||'Unity/Assets/StreamingAssets/Amherst/grading.bin'
const data=readFileSync(file),grades=new Map()
assert.equal(data.length%4612,0)
for(let k=0;k<data.length;k+=4612)
 grades.set(data.readUInt32LE(k),new Int16Array(data.buffer,data.byteOffset+k+4,2304))
const apply=vertices=>amityGrade(vertices,grades,terrain,map,survey)
const added=[]
assert.equal(apply(added),9)
assert.throws(()=>apply(added),/Conflicting Amity/)
assert.equal(added.length,18)
const change=new Map()
for(let i=0;i<added.length;i+=2){
 const id=added[i],x=id%11000*3-10800,z=Math.floor(id/11000)*3-9300
 const lift=Math.round(added[i+1]-1000*baseHeight(x,z))
 assert(lift>0&&lift<=152)
 change.set(id,lift)
}
assert.equal(change.size,9)
const perimeter=[(-486+10800)/3+11000*(1569+9300)/3,4700]
assert.throws(()=>apply(perimeter),/Conflicting Amity/)
assert.equal(perimeter.length,2)

const {vertices}=JSON.parse(readFileSync(join(dirname(file),'overpasses.bin')))
const kept=[],found=[]
for(let k=0;k<vertices.length;k+=2){
 const dest=change.has(vertices[k])?found:kept
 dest.push(vertices[k],vertices[k+1])
}
if(found.length||process.argv.includes('--packed'))assert.deepEqual(found,added)
const start=kept.length
apply(kept)
assert.deepEqual(kept.slice(start),added)
const drift=(x,z)=>terrain(x,z)+(x===-477&&z===1578?.01:0)
const clean=[]
assert.throws(()=>amityGrade(clean,grades,drift,map,survey),/Review Amity grade/)
assert.equal(clean.length,0)
assert.throws(()=>amityGrade(clean,grades,terrain,map,{points:[]}),/Review Amity painted/)

// WorldData.Height and road paint share this triangle split, not a
// bilinear patch. Verify the entire support perimeter stays fixed.
function delta(x,z){
 const u=(x+10800)/3,v=(z+9300)/3,a=u%1,b=v%1
 const key=Math.floor(u)+11000*Math.floor(v)
 const h=k=>(change.get(key+k)||0)*.001
 return a+b<=1?h(0)*(1-a-b)+h(1)*a+h(11000)*b:
   h(11001)*(a+b-1)+h(1)*(1-b)+h(11000)*(1-a)
}
for(let i=0;i<=240;i++)for(const edge of [0,12]){
 assert(Math.abs(delta(-486+i/20,1569+edge))<1e-9)
 assert(Math.abs(delta(-486+edge,1569+i/20))<1e-9)
}
const [,type,line]=map.roads.filter(r=>r[1]>=0)[4879]
const [,cx,cz]=survey.points.find(p=>p[0]===6302553041)
const index=line.indexOf(cx),width=edgeWidth(type,line,index,1)
assert.equal(width,9.7536)
const dx=cx-line[index-2],dz=cz-line[index-1],len=Math.hypot(dx,dz)
const at=(s,t)=>[cx+(s*dx-t*dz)/len,cz+(s*dz+t*dx)/len]
let samples=0
function traverse(from,count,path){
 let prev,peak=0,slope=0
 for(let i=0;i<=count;i++){
   const [x,z]=path(from+i*.05),lift=delta(x,z),h=baseHeight(x,z)+lift
   assert(Math.abs(height(x,z)-(found.length?h:h-lift))<.00001)
   if(i)slope=Math.max(slope,Math.abs(h-prev)/.05)
   peak=Math.max(peak,lift)
   prev=h
   samples++
 }
 return {peakMM:+(peak*1000).toFixed(2),gradePct:+(slope*100).toFixed(2)}
}
// Static projections of Vehicles13/VehicleTables.cs Coupe.Sockets in each
// direction, lane centres at quarter width. No controller dynamics, walk
// panel lifts, traffic or obstacle simulation in this ground-only check.
const sockets=[[.829,1.324],[-.843,1.325],[.824,-1.326],[-.821,-1.325]]
const tires=[],walks=[]
for(const side of [-1,1])for(const [right,forward] of sockets)
 tires.push(traverse(-8,320,s=>at(side*(s+forward),side*(width/4+right))))
for(const offset of [-1,0,1])walks.push(traverse(-6,240,t=>at(offset,t)))
console.log({packed:!!found.length,vertices:change.size,samples,tires,walks})
for(const t of tires)assert(t.peakMM>=110&&t.peakMM<=152&&t.gradePct<4.8)
for(const w of walks)assert(w.peakMM>=118&&w.peakMM<=152&&w.gradePct<5.3)
