// Verify the compiled grid against the source crossings, then inspect each
// landing and the entire sidewalk-to-sidewalk axis for physical obstruction.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {road} from './walk-signals.mjs'
import rules from '../Unity/Assets/Resources/RoadRules.json' with {type:'json'}
import grid from '../Unity/Assets/Resources/WalkGrid.json' with {type:'json'}
const {crossings}=grid
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const groups=new Set(crossings.map(c=>c.group)),bars=rules.bars.filter(b=>b[5]===3)
const points=crossings.flatMap(c=>c.stations)
assert.equal(crossings.length,108)
assert.equal(new Set(crossings.flatMap(c=>c.other?[c.id,c.other]:[c.id])).size,117)
assert.equal(groups.size,40)
assert.equal(bars.length,209)
assert.equal(new Set(bars.map(b=>b[6])).size,60)
assert.equal(bars.filter(b=>groups.has(b[6])).length,138)
assert.equal(points.length,216)
let closest=Infinity,near=Infinity
for(const [i,s]of points.entries()){
 for(const t of points.slice(0,i)){
   let d=dist(s.pos,t.pos)
   if(!d){assert(s.share&&t.share);continue}
   near=Math.min(near,d)
   assert(d>.92,'overlapping posts '+s.pos)
 }
}
for(const {a,b,length,stations,group,id} of crossings){
 assert(stations.length===2&&Math.abs(length-dist(a,b))<.003)
 assert(length>4&&length<21&&bars.some(q=>q[6]===group))
 for(const [j,{pos,dir,share}]of stations.entries()){
   assert(Math.abs(Math.hypot(...dir)-1)<.00001)
   const target=j?a:b,r=dist(pos,target)
   assert(dist(target,pos.map((p,k)=>p+r*dir[k]))<.001,'misaligned display '+id)
   // Group 34 has a raised sidewalk over asphalt, checked in check-market.
   if(group!==34)assert(!share&&!road(pos),'post in pavement '+id)
 }
 for(const {pos} of points){
   const v=b.map((x,j)=>x-a[j]),t=Math.max(0,Math.min(1,((pos[0]-a[0])*v[0]+(pos[1]-a[1])*v[1])/(v[0]**2+v[1]**2)))
   const gap=dist(pos,a.map((x,j)=>x+t*v[j]))
   assert(gap>.45,'blocked walking line '+id)
   closest=Math.min(closest,gap)
 }
}
const bin=fs.readFileSync('Unity/Assets/Resources/SignalSet.bytes')
let offset=4+bin.readUInt32LE()
const parts=JSON.parse(bin.subarray(4,offset))
assert.deepEqual(parts.map(s=>s.name),['overhead','side','hanger','base','anchor','walkBox','push','walkPost','walk','hand',...Array.from({length:10},(_,i)=>'digit'+i)])
for(const {name,n}of parts){
 assert(n>0&&n<5000)
 for(let i=0;i<n*18;i++)assert(Number.isFinite(bin.readFloatLE(offset+4*i)),name)
 offset+=72*n
}
assert.equal(bin.length,offset)
console.log('Walk signals verified. Closest post to crossing axis',closest.toFixed(3),'m. Minimum post spacing',near.toFixed(3),'m.')
