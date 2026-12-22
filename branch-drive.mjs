// Keep the samples in actual wall time. Coordinates are in the same local
// east/south frame as the three 52 m square MassGIS panels.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {returns} from './cherry-corners.mjs'
const name=process.argv[2]
assert(/^[a-z0-9-]+$/.test(name??''))
const dir='output/'+name+'/',out='output/alignment-study/'
const [head,...lines]=fs.readFileSync(dir+'trip.csv','utf8').trim().split(/\r?\n/)
const keys=['east','south','wall','yaw_deg','speed_mps','focused','rendered'].map(k=>head.split(',').indexOf(k))
assert(keys.every(i=>i>=0))
const rows=lines.map(line=>{const f=line.split(',');return keys.map(i=>Number(f[i]))})
const data={source:name},summary=[]
assert(rows.length>1000&&Math.hypot(rows[0][0]-660,rows[0][1]+1045)<4&&Math.hypot(rows.at(-1)[0]-108.6,rows.at(-1)[1]-272.8)<6)
for(const [site,road] of [['emily',717],['sheerman',684]]){
 const curves=returns.filter(c=>c.main===road&&c.branch===995)
 assert.equal(curves.length,2)
 const [x,z]=curves[0].node
 const frames=[],samples=curves.flatMap(c=>Array.from({length:161},(_,i)=>c.curve(i/160)))
 let gap=Infinity,when=0,time=0,peak=0,late=0,first=-1,previous=-1,start=-1,focused=0
 for(const [i,[a,b,dt,yaw,speed,focus,counter]]of rows.entries()){
    if(Math.max(Math.abs(a-x),Math.abs(b-z))>22.8)continue
    if(first<0){first=i;start=counter}
    else {assert.equal(i,previous+1);time+=dt}
    previous=i;focused+=focus
    peak=Math.max(dt,peak);if(dt>1000/30)late++
    frames.push([Math.round(time),+(a-x).toFixed(2),+(b-z).toFixed(2),yaw,speed])
    const r=yaw*Math.PI/180,s=Math.sin(r),c=Math.cos(r)
    for(let [u,v] of samples){
       const dx=u-a,dz=v-b,side=dx*c+dz*s,along=dx*s-dz*c
       const d=Math.hypot(Math.max(0,Math.abs(side)-.99),Math.max(0,along-2.12,-1.97-along))
       if(d<gap){gap=d;when=frames.length-1}
    }
 }
 assert(frames.length>90&&gap>.1)
 assert(frames.every((f,i)=>f.every(Number.isFinite)&&(!i||f[0]>frames[i-1][0])))
 const report={site,startUpdate:first+1,frames:frames.length,focused,renderedAdvance:rows[previous][6]-start,
    minGap:+gap.toFixed(3),elapsedMs:Math.round(time),longestMs:+peak.toFixed(2),overBudget:late,closestFrame:when}
 data[site]={...report,frames}
 summary.push(report)
}
console.log(summary)
fs.writeFileSync(dir+'branch-clearance.json',JSON.stringify(summary,null,2)+'\n')
fs.writeFileSync(out+'trace.js','window.cornerTrace='+JSON.stringify(data)+'\n')
