// Extract the last approach from actual timed player inputs into the same
// north-up crop as the overhead comparison. Keep every update at rest.
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import assert from 'node:assert/strict'
const source=process.argv[2]??'northshore-ride'
assert(/^[a-z0-9-]+$/.test(source))
const path='output/'+source+'/',out='output/pond-study/'
const run=read(path+'run.txt','utf8')
assert(run.includes('AMHERST driving to Puffer’s Pond North Beach')&&run.includes('window ride passed 1920x1080'))
const [x,z,span]=JSON.parse(read(out+'proof.json','utf8')).northbeach
const [head,...rows]=read(path+'trip.csv','utf8').trim().split(/\r?\n/)
const columns=head.split(',')
const [time,bearing,velocity,focus]=['wall','yaw_deg','speed_mps','focused'].map(k=>columns.indexOf(k))
assert(Math.min(time,bearing,velocity,focus)>1)
const check=JSON.parse(read(path+'corners.json','utf8'))
assert(check.updates===rows.length)
const frames=[]
let distance=0,t=0,entrance,gap=Infinity
for(const row of rows){
 const r=row.split(','),e=+r[0],s=+r[1]
 if(Math.max(Math.abs(e-x),Math.abs(s-z))>span/2-3){
   assert.equal(frames.length,0)
   continue
 }
 const last=frames.at(-1)
 if(last){
   const d=Math.hypot(last[1]-e,last[2]-s)
   assert(d<3&&+r[time]>0)
   distance+=d
   t+=+r[time]
 }
 const point=[+t.toFixed(3),e,s,+r[bearing],+r[velocity]]
 assert(point.every(Number.isFinite)&&(!last||point[0]>last[0]))
 frames.push(point)
 const delta=Math.hypot(e+431.17,s+2922.47)
 if(delta<gap){entrance=Math.round(t);gap=delta}
}
assert(entrance>0&&t>entrance&&distance>65&&gap<7)
assert(Math.hypot(frames.at(-1)[1]+431.69,frames.at(-1)[2]+2988.85)<1)
const info={source,crop:{x,z,span},entrance,updates:frames.length,metres:+distance.toFixed(2),seconds:+(t*.001).toFixed(3)}
console.log(info)
write(out+'drive.js','window.beachTrace='+JSON.stringify({...info,frames})+'\n')
