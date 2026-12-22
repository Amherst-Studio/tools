// Validate the shipped markings independently of the generator.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import speeds from '../src/town-speeds.json' with {type:'json'}
import {survey} from './map-native.mjs'
import rules from '../Unity/Assets/Resources/RoadRules.json' with {type:'json'}
import map from './map-native.mjs'
import plan from '../src/cherry-home.json' with {type:'json'}
import {planFor} from './home-plan.mjs'
const roads=map.roads.filter(a=>a[1]>=0)
const size=fs.statSync('Unity/Assets/Resources/Skyline.bytes').size
assert.equal(size,26764*32)
const gate=planFor(662,-1016,-2.851)
assert.equal(gate.boxes.length,12)
assert(gate.left-gate.edge>2&&gate.right-gate.left>13&&gate.right-gate.left<14)
// Fitted from TOA09 driveway 1077 and the 2015 lidar wall returns.
assert(Math.abs(gate.bay+9.92)<.01&&gate.edge>gate.bay+2.5)
assert(Math.abs(gate.outer+13.072)<.03&&Math.abs(gate.garage-.384)<.03)
assert(Math.abs(gate.porch-gate.garage-6.63)<.03)
if(fs.existsSync('.cache/complete.json')){
 let outline=JSON.parse(fs.readFileSync('.cache/complete.json')).elements.find(w=>w.id===plan.way)
 assert.deepEqual(outline.geometry.slice(0,-1).map(({lon,lat})=>[+((lon+72.515)*82350).toFixed(2),+((42.39-lat)*111090).toFixed(2)]),plan.corners)
}
assert.equal(rules.profile.length,roads.length)
const source=new Set(survey.points.map(row=>row[0]))
for(const b of rules.bars){
 assert(b.every(Number.isFinite))
 assert(Math.abs(Math.hypot(b[2],b[3])-1)<.0002)
 if(b[9]===-16){
   assert(b[5]===1&&b[8]===809&&Math.hypot(b[0]-49.7536,b[1]-205.3771)<.005)
   assert(b[3]<-.99&&b[12]>7.5&&b[11]===0)
   assert(Math.hypot(b[0]+b[2]*b[10]-b[3]*b[12]-57.479,b[1]+b[3]*b[10]+b[2]*b[12]-205.923)<.005)
 }else if(b[9]<=-11){
   const way=[2805,2803,2798,2800,696][-11-b[9]]
   assert(b[5]===2&&b[8]===way&&b[12]>b[4]&&Math.hypot(b[0]+354,b[1]-938)<(way===696?31:19))
 }else if(b[9]<=-5){
   const [way,x,z]=new Map([[-5,[857,-265.45,690.83]],[-6,[702,-117.4,721.61]],[-7,[702,-113.07,707.32]],[-8,[2662,-519.109,-2335.554]],[-9,[651,-713.962,-2308.409]],[-10,[2755,572.89,-3207.91]]]).get(b[9])
   assert(b[5]===1&&b[8]===way&&Math.hypot(b[0]-x,b[1]-z)<.08)
 }else if(b[9]===-3||b[9]===-4){
   const [way,x,z]=b[9]===-3?[4863,149.65,-2540.79]:[975,101.24,-2542.36]
   assert(b[5]===1&&b[8]===way&&Math.hypot(b[0]-x,b[1]-z)<.025)
 }else assert([-1,-2].includes(b[9])||source.has(b[9]))
 assert(b[5]!==3||b[6]>0)
}
const boardTypes=new Set()
for(const [x,z,u,v,plate,way] of rules.oneWay){
 assert([x,z].every(Number.isFinite)&&Math.abs(Math.hypot(u,v)-1)<.0002)
 assert([3,4,13].includes(plate)&&rules.profile[way][0]!==0)
 boardTypes.add(plate)
}
assert.equal(boardTypes.size,3)
assert(rules.marker.every(a=>a[4]>=20&&a[4]<=55&&a[4]%5===0))
console.log('Checked',rules.oneWay.length,'direction signs against one-way streets and',rules.marker.length,'speed plates.')
for(const [x,z,face,limit,post] of speeds.signs){
 const dx=[0,-1,0,1][face],dz=[1,0,-1,0][face]
 const m=rules.marker.find(([a,b,u,v,mph,id])=>id===post&&mph===limit&&u*dx+v*dz>.4)
 assert(m&&Math.hypot(m[0]-x,m[1]-z)<10,'Missing municipal plate '+post)
}
assert(roads.every(([n],i)=>n!=='Cherry Lane'||rules.profile[i][2]===25))
assert(rules.zones.every(([id,s])=>roads[id]&&s.every(a=>a[4]>=20&&a[5]>=20)))
console.log('Verified all',speeds.signs.length,'town sign faces with confirmed speeds and both Cherry Lane segments.')
const controls=id=>rules.bars.filter(row=>row[9]===id)
assert.equal(controls(66764005).length,4)
assert.equal(controls(66734549).length,4)
assert.equal(controls(-1).length,2)
assert.equal(controls(-16).length,1)
for(const id of [-5,-6,-7,-8,-9,-10,-11,-12,-13,-14,-15])assert.equal(controls(id).length,1)
for(const bar of controls(66764005))for(const other of controls(66764005)){
 let dot=bar[2]*other[2]+bar[3]*other[3]
 assert.equal(bar[7]===other[7],Math.abs(dot)>.74)
}
const bytes=fs.readFileSync('Unity/Assets/StreamingAssets/Amherst/paint.bin')
let cursor=0,white=0,yellow=0,loop=0,school=0
for(let [i,j,start,length] of rules.index){
 assert.equal(start,cursor);assert.equal(length%13,0);cursor+=length
 for(let k=start;k<cursor;k+=13){
   if(bytes[k]===1)yellow++;else if(bytes[k]===0)white++;else if(bytes[k]>3)assert.fail('unknown paint')
   const x=i*144+bytes.readUInt16LE(k+1)/400-4,z=j*144+bytes.readUInt16LE(k+3)/400-4
   if(Math.hypot(x-683,z+1080)<53)loop++
   if(Math.hypot(x-337,z-775.5)<21)school++
 }
}
assert.equal(cursor,bytes.length)
assert(white>0&&yellow>0&&school>20&&loop===0)
console.log('Verified',white+yellow,'white and yellow paint triangles, unmarked residential loop, all-way stop, two-phase Eastman junction and garage setback.')
const file='.cache/signals-massdot.json'
if(fs.existsSync(file)){
 const signals=JSON.parse(fs.readFileSync(file)).features.filter(a=>a.properties.STATUS==='OPERATING')
 const dist=signals.map(f=>{
   const [lon,lat]=f.geometry.coordinates
   return Math.min(...rules.bars.filter(b=>b[5]===3).map(([x,z])=>Math.hypot(x-(lon+72.515)*82350,z-(42.39-lat)*111090)))
 })
 assert(Math.max(...dist)<25)
 console.log('MassDOT operating locations within 25m of a generated signal approach:',dist.length,'max separation',Math.max(...dist).toFixed(1),'m')
}
// Keep a lost control from silently disappearing on a map refresh. The
// compressed drivable network excludes some bike-path and off-map nodes.
const positions=new Set()
for(const [,,path] of roads)for(let i=0;i<path.length;i+=2)positions.add(path[i]+','+path[i+1])
let missingStops=0,signals=0
for(const [id,x,z,tag] of survey.points){
 const kind={traffic_signals:3,give_way:2,stop:1}[tag.highway]
 if(!kind)continue
 if(kind===3&&['blinker','emergency','no','cyclist_crossing'].includes(tag.traffic_signals))continue
 if(!positions.has(x+','+z)){
    if(kind===1)missingStops++
    continue
 }
 assert(controls(id).some(b=>b[5]===kind),'Lost control point '+id)
 if(kind===3)signals++
}
assert.equal(missingStops,27)
for(const b of rules.bars){
 const one=rules.profile[b[8]][0]
 if(!one)continue
 const p=roads[b[8]][2]
 let best=Infinity,alignment=-1
 for(let j=2;j<p.length;j+=2){
    const x=p[j-2],z=p[j-1],u=p[j]-x,v=p[j+1]-z,d=Math.hypot(u,v)
    if(d<.01)continue
    const t=Math.max(0,Math.min(d,((b[0]-x)*u+(b[1]-z)*v)/d))
    const error=Math.hypot(b[0]-x-u*t/d,b[1]-z-v*t/d)
    if(error>=best)continue
    best=error;alignment=one*(u*b[2]+v*b[3])/d
 }
 assert(alignment>0,'Control facing against legal travel at '+b[9])
}
console.log('Retained',signals,'ordinary signal source nodes. No reversed one-way approaches.',missingStops,'stop points off the drivable network excluded.')
