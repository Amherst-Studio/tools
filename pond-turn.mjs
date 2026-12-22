// Project the native car recording back onto the four reference tiles
// from road-reference.mjs. A uniform CSS zoom centers the junction.
// The north and east Mercator pixel pitches differ very slightly here.
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import assert from 'node:assert/strict'
const x=11,z=-1629
const n=2**19
const pixel=(a,b)=>[(a/82350-72.515+180)/360*n,(1-Math.asinh(Math.tan((42.39-b/111090)*Math.PI/180))/Math.PI)/2*n]
const [u,v]=pixel(x,z),dx=pixel(x+1,z)[0]-u,dz=pixel(x,z+1)[1]-v
const crop={x:x+(Math.round(u)-u)/dx,z:z+(Math.round(v)-v)/dz,span:2/dx,depth:2/dz}
function turn(source){
 assert(/^[a-z0-9-]+$/.test(source))
 const path='output/'+source+'/'
 const check=JSON.parse(read(path+'corners.json','utf8'))
 const [head,...rows]=read(path+'trip.csv','utf8').trim().split(/\r?\n/)
 const columns=head.split(',')
 const [time,bearing,velocity]=['wall','yaw_deg','speed_mps'].map(k=>columns.indexOf(k))
 assert(Math.min(time,bearing,velocity)>1&&check.updates===rows.length)
 const frames=[]
 let t=0,closest=Infinity,corner,distance=0,peak=0,stop=0,finished=false,peakRate=0
 for(const row of rows){
    const r=row.split(','),e=+r[0],s=+r[1]
    const d=Math.hypot(e-x,s-z)
    if(d>18){
       if(frames.length)finished=true
       continue
    }
    assert(!finished)
    const last=frames.at(-1),dt=+r[time],yaw=+r[bearing]
    if(last){
       t+=dt
       const step=Math.hypot(e-last[1],s-last[2])
       const change=Math.abs((yaw-last[3]+540)%360-180)
       distance+=step
       peak=Math.max(peak,change)
       peakRate=Math.max(peakRate,change*1000/dt)
       if(+r[velocity]===0)stop+=dt
       assert(step<.6&&dt>0)
    }
    if(d<closest){closest=d;corner=Math.round(t)}
    frames.push([+t.toFixed(3),e,s,yaw,+r[velocity]])
 }
 assert(frames.length>100&&frames[0][1]>25&&frames.at(-1)[2]< -1643)
 assert(stop>600&&closest<6&&corner>0&&t>corner)
 const stats={source,turn_deg:check.eastPleasant,peak_deg:+peak.toFixed(3),peak_deg_s:+peakRate.toFixed(1),
    stop_s:+(stop/1000).toFixed(2),distance_m:+distance.toFixed(2),elapsed_s:+(t/1000).toFixed(2),corner}
 console.log(stats)
 return {...stats,crop,frames}
}
const previous=turn(process.argv[2]||'northshore-ride')
const latest=turn(process.argv[3]||'millbank-ride')
assert(latest.turn_deg<22&&latest.peak_deg<4&&latest.peak_deg_s<130)
const clean=({crop,frames,...stats})=>stats
write('output/pond-study/turn.json',JSON.stringify({previous:clean(previous),latest:clean(latest)},null,2)+'\n')
write('output/pond-study/turn.js','window.cherryTurns='+JSON.stringify([previous,latest])+'\n')
