// Record every player update inside the inset, including any stops. Keep
// the same local metre grid and orthophoto crop as field-reference.mjs.
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import assert from 'node:assert/strict'
const source=process.argv[2]??'regional-ride'
assert(/^[a-z0-9-]+$/.test(source))
const path='output/'+source+'/',out='output/fields-study/'
const run=read(path+'run.txt','utf8')
assert(run.includes('AMHERST driving to Old running track')&&run.includes('window ride passed 1920x1080'))
const {eastbend:crop}=JSON.parse(read(out+'proof.json','utf8'))
const {x,z,span}=crop
const [head,...rows]=read(path+'trip.csv','utf8').trim().split(/\r?\n/)
const columns=head.split(',')
const [time,bearing,velocity,focus]=['wall','yaw_deg','speed_mps','focused'].map(k=>columns.indexOf(k))
assert(Math.min(time,bearing,velocity,focus)>1)
const check=JSON.parse(read(path+'corners.json','utf8'))
assert(check.updates===rows.length&&check.outsideAsphalt===0)
const frames=[]
let distance=0,t=0,crossing,corner,finished=false
for(const row of rows){
 const r=row.split(','),e=+r[0],s=+r[1]
 if(Math.max(Math.abs(e-x),Math.abs(s-z))>span/2-3){
   if(frames.length)finished=true
   continue
 }
 assert(!finished&&r[focus]==='1')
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
 if(crossing===undefined&&s>=1064)crossing=Math.round(t)
 if(corner===undefined&&s>1131&&point[3]>-135&&point[3]<-80)corner=Math.round(t)
}
assert(crossing>0&&corner>crossing&&t>corner&&distance>162&&distance<188)
assert(frames[0][2]<1029&&frames.at(-1)[1]<206)
const info={source,crop,crossing,corner,updates:frames.length,metres:+distance.toFixed(2),seconds:+(t*.001).toFixed(3)}
console.log(info)
write(out+'drive.js','window.schoolTrace='+JSON.stringify({...info,frames})+'\n')
