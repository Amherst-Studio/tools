// Check player inputs, including the signed endpoints of every new control,
// mesh data, road clearance, foliage and the glazing / interior material groups.
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {project,geography} from '../src/geo.js'
import map from './map-native.mjs'
import rules from '../Unity/Assets/Resources/RoadRules.json' with {type:'json'}
import sites from '../Unity/Assets/Resources/NorthSites.json' with {type:'json'}
import relief from '../src/north-relief.json' with {type:'json'}
import {poles,extension} from './north-utilities.mjs'
import {lineWidth} from './widths.mjs'
const geo=geography(map),roads=map.roads.filter(r=>r[1]>=0)
const folder='Unity/Assets/Resources/'
const {plots,walls,trees}=sites,points=new Set(relief.relief.map(([x,z])=>x+','+z))
let min=1e6
assert.equal(plots.length,2072)
const models=new Set()
function gap(x,z){
 let d=Infinity
 for(const l of geo.local(x,z).lines){
    if(l.t<0)continue
    const p=project(x,z,l.a,l.b)
    d=Math.min(d,p.d-lineWidth(l,p)/2)
 }
 return d
}
for(const a of plots){
 const [model,x,z,yaw,w,h,d,measured]=a
 assert(a.every(Number.isFinite))
 assert(model>=0&&model<12&&w>.4&&h>.2&&d>.24&&yaw>1.65&&yaw<1.79)
 models.add(model)
 if(measured)assert(points.has(x+','+z))
 const free=gap(x,z)-Math.hypot(w,d)/2
 min=Math.min(min,free)
 assert(free>.2,'stone in driveway '+[x,z,free])
}
assert.equal(models.size,12)
assert(plots.filter(a=>a[7]).length>=640)
assert(trees.length>135&&trees.every(a=>a.every(Number.isFinite)&&a[4]<18&&gap(...a)>.75))
for(const [i,width] of [[578,3.35],[831,3.35],[832,3.35],[1978,2.45]]){
 assert(roads[i][1]===0&&rules.profile[i][3].every(w=>w===width))
}
for(const id of [-3,-4]){
 const stop=rules.bars.filter(b=>b[9]===id)
 assert.equal(stop.length,1)
 const [x,z,u,v,,,,,way]=stop[0]
 const p=roads[way][2],j=p.length-2
 assert(Math.abs((p[j]-x)*v-(p[j+1]-z)*u)<.03&&u*(p[j]-x)+v*(p[j+1]-z)>5)
}
assert.equal(poles.length,31)
assert.equal(extension.length,10)
for(const [x,z] of [...poles,...extension]){
 assert(gap(x,z)>.51,'utility inside road at '+[x,z,gap(x,z)])
 assert(walls.some(([u,v])=>Math.hypot(u-x,v-z)<.005))
}
let bytes=read(folder+'North.bytes'),parts=0,cursor=0
while(cursor<bytes.length){
 let n=bytes.readInt32LE(cursor);cursor+=4
 assert(n>0&&n<200000&&n%3===0&&cursor+20*n<=bytes.length)
 for(let i=0;i<n*5;i++,cursor+=4){
   const v=bytes.readFloatLE(cursor)
   assert(Number.isFinite(v))
   if(i>=3*n)assert(v>0&&v<1)
 }
 parts++
}
assert(cursor===bytes.length&&parts===22)
bytes=read(folder+'Roadster.bytes')
let cabin=new Set()
cursor=4
for(let j=0;j<bytes.readInt32LE();j++){
 const [k,n,ix]=[0,4,8].map(i=>bytes.readInt32LE(cursor+i))
 if(k<100)cabin.add(k)
 assert(ix>0&&ix%3===0&&n>0)
 cursor+=12+n*32+4*ix
}
assert.equal(cursor,bytes.length)
for(let code of [1,3,6,7,8,28])assert(cabin.has(code))
console.log({stoneShapes:models.size,markers:plots.length,reliefMatches:plots.filter(a=>a[7]).length,
    minClearance:+min.toFixed(3),trees:trees.length,meshSections:parts,poles:poles.length+extension.length,carMaterials:cabin.size})
