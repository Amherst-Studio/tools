// Analyse an uninterrupted window trace independently of the route planner.
// Project each pole onto the car's measured local axes, including the
// longitudinal offset of its collision box. Distances are horizontal.
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import assert from 'node:assert/strict'
import grid from '../Unity/Assets/Resources/WalkGrid.json' with {type:'json'}
const key=process.argv[2]
assert(/^[a-z0-9-]+$/.test(key??''))
const file='output/'+key+'/'
const [header,...lines]=read(file+'trip.csv','utf8').trim().split(/\r?\n/)
const columns=header.split(',')
const index=['east','south','wall','yaw_deg','speed_mps','focused','rendered'].map(name=>columns.indexOf(name))
assert(index.every(i=>i>=0))
const rows=lines.map(line=>{
 const a=line.split(',')
 return index.map(i=>Number(a[i]))
})
const within=([x,z],a,b,r)=>Math.hypot(a-x,b-z)<r
assert(within(rows[0],660,-1045,3)&&within(rows.at(-1),108.6,272.8,5))
const posts=grid.crossings.flatMap(c=>c.stations.map(p=>({...p,group:c.group,id:c.id})))
const results=new Map()
let closest=Infinity,nearest=null,misses=0
for(let i=0;i<rows.length;i++){
 const [x,z,dt,yaw]=rows[i],a=yaw*Math.PI/180,s=Math.sin(a),c=Math.cos(a)
 const nearby=new Set()
 for(const {pos,group,id,share}of posts){
   const dx=pos[0]-x,dz=pos[1]-z
   if(dx*dx+dz*dz>85*85)continue
   nearby.add(group)
   const side=Math.abs(dx*c+dz*s),ahead=dx*s-dz*c
   const gap=Math.hypot(Math.max(0,side-.99),Math.max(0,ahead-2.12,-1.97-ahead))-(share?.31:.216)
   if(gap<closest){closest=gap;nearest={id,group,station:pos,update:i+1,car:[x,z]}}
   if(gap<=0)misses++
 }
 for(const g of nearby){
   if(!results.has(g))results.set(g,[])
   results.get(g).push(rows[i])
 }
}
const round=n=>+n.toFixed(3)
const segments=[]
for(const [group,part]of results){
 const intervals=part.map(r=>r[2]).sort((a,b)=>a-b)
 const duration=intervals.reduce((a,b)=>a+b,0)
 segments.push({group,updates:part.length,focused:part.reduce((n,r)=>n+r[5],0),
    seconds:round(duration/1000),fps:round(part.length*1000/duration),
    overBudget:intervals.filter(dt=>dt>1000/30).length,
    p99_ms:round(intervals[Math.floor(intervals.length*.99)]),max_ms:round(intervals.at(-1))})
}
assert(results.has(19),'missed Eastman')
assert(closest>0,'pole intersects the guided vehicle')
const report={route:'Cherry Lane to Wildwood',updates:rows.length,overlaps:misses,
  minimumGap_m:round(closest),nearest,segmentsWithin85mOfDisplay:segments}
console.log(JSON.stringify(report))
write(file+'crossings.json',JSON.stringify(report,null,2)+'\n')
