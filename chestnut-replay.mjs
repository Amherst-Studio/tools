// Clip the recorded drive to six 512 px MassGIS crops, at the acquisition
// frame times, with the Web Mercator origin from road-reference.mjs.
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {corridor,schoolStudy} from './chestnut-sites.mjs'
import assert from 'node:assert/strict'
const name=process.argv[2]||'edge2-street'
assert(/^[a-z0-9-]+$/.test(name))
const base='output/'+name+'/'
const checks=JSON.parse(read(base+'street-drive.json'))
assert(checks.covered.length===8&&checks.outside===0)
const [header,...lines]=read(base+'trip.csv','utf8').trim().split(/\r?\n/)
const col=k=>header.split(',').indexOf(k)
let ms=0
const frames=lines.map(s=>{
 const row=s.split(',').map(Number)
 ms+=row[col('wall')]
 return [ms,row[0],row[1],row[col('yaw_deg')],row[col('speed_mps')]]
})
const data={},n=2**19,tile=z=>(1-Math.asinh(Math.tan((42.39-z/111090)*Math.PI/180))/Math.PI)*n/2
const ground=v=>(42.39-Math.atan(Math.sinh((1-2*v/n)*Math.PI))*180/Math.PI)*111090
for(const [key,x,z] of corridor){
 const u=Math.round((x/82350+107.485)*n/360),v=Math.round(tile(z))
 const cx=(u*360/n-107.485)*82350,cz=ground(v)
 const span=720*82350/n,depth=ground(v+1)-ground(v-1)
 const clip=frames.filter(([,a,b])=>Math.abs(a-cx)<span*.473&&Math.abs(b-cz)<depth*.473)
 assert(clip.length>100)
 const t0=clip[0][0]
 const sample=clip.map(([t,...a])=>[Math.round(t-t0),...a])
 const best=clip.reduce((best,q)=>Math.hypot(q[1]-x,q[2]-z)<Math.hypot(best[1]-x,best[2]-z)?q:best)
 const stop=clip.find(q=>q[4]===0)
 const t=Math.round(((key==='high'&&stop)||best)[0]-t0)
 data[key]={frames:sample,crop:{x:cx,z:cz,span,depth},enter_ms:t,exit_ms:t}
 console.log(key,clip.length,'positions',sample.at(-1)[0],'ms')
}
write(schoolStudy+'trace.js','window.chestnutTrace='+JSON.stringify(data)+'\n')
