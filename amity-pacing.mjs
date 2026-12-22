// Recompute from Update wall time, independent of simulated delta time.
// The work logged on row i happens during the interval ending at i+1.
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import assert from 'node:assert/strict'
import {createCanvas} from '@napi-rs/canvas'
const path=process.argv[2]||'output/amity-study'
const builds=JSON.parse(read(path+'/timings.json'))
assert.equal(builds.length,2)
const names=process.argv.includes('--belfry')?['Crossroads','Belfry']:process.argv.includes('--crossroads')?['Amity Street','Crossroads']:['Rooflines','Amity Street']
const budget=1000/30
function trip(stats){
 const route='output/'+stats.run+'/'
 const log=read(route+'run.txt','utf8')
 assert(log.includes('window ride passed 1920x1080')&&log.includes('driving to Amherst Books'))
 const [header,...lines]=read(route+'trip.csv','utf8').trim().split(/\r?\n/)
 const names=header.split(','),records=lines.map(line=>{
   const parts=line.split(',')
   return Object.fromEntries(names.map((s,i)=>[s,+parts[i]]))
 })
 assert.equal(records.length,stats.interval_ms.n)
 let d=0,excess=0,late=0,collectionMax=0,slowest=0,worstWork=0,latePrefetch=0
 const points=[],slow=[],uploads=[]
 for(let i=0;i<records.length;i++){
   const a=records[i],b=records[i-1]
   assert(a.tiles>=48&&a.tiles<=49&&a.reads<=3&&a.reads>=0)
   if(i)d+=Math.hypot(a.east-b.east,a.south-b.south)
   const j=Math.floor(d/25)
   points[j]=Math.max(points[j]||0,a.wall)
   slowest=Math.max(slowest,a.wall)
   if(a.wall>budget){
     late++
     if(b?.stream_events===2)excess++
     if(i>=2&&b.prefetch_requests>records[i-2].prefetch_requests)latePrefetch++
     slow.push({m:+d.toFixed(1),ms:a.wall,event:b?.stream_events,collection:i>0&&b.collections<a.collections})
   }
   if(i&&a.collections>b.collections)collectionMax=Math.max(collectionMax,a.wall)
   if(a.stream_events===2){
    assert(i+1<records.length)
    uploads.push({m:d,ms:a.stream,interval:records[i+1].wall})
    worstWork=Math.max(worstWork,a.stream)
   }
 }
 assert(Math.abs(d-stats.distance_m)<.01)
 assert.equal(uploads.length,stats.events.attach.stream_cpu_ms.n)
 assert.equal(late,stats.interval_ms.over_33)
 assert.equal(slowest,stats.interval_ms.peak)
 const pool=log.match(/large geometry (\d+) loans, (\d+) bypassed/)
 return {stats,points,uploads,late,excess,latePrefetch,slow,worstWork,collectionMax,large:pool?[+pool[1],+pool[2]]:null}
}
const runs=builds.map(trip)
assert.equal(runs[0].uploads.length,runs[1].uploads.length)
const summary=runs.map(({stats:s,points,uploads,...extra})=>({
 run:s.run,distance_m:s.distance_m,updates:s.interval_ms.n,updates_per_second:s.fps,interval:s.interval_ms,
 block_uploads:uploads.length,work_on_uploads_ms:s.events.attach.stream_cpu_ms,after_uploads_ms:s.events.attach.update_ms,
 collections:s.collections,minimum_live_tiles:s.min_live,max_queued_reads:s.max_readers,
 late_after_upload:extra.excess,late_after_prefetch:extra.latePrefetch,large_pool_loans_and_bypasses:extra.large,late_intervals:extra.slow
}))
write(path+'/pacing.json',JSON.stringify(summary,null,2)+'\n')
const c=createCanvas(1640,1070),g=c.getContext('2d')
const paper='#f4efe3',muted='#abc8c8',orange='#ffbf7b',mint='#80dfc1',panel='#153239'
g.fillStyle='#0b252b';g.fillRect(0,0,c.width,c.height)
function label(s,x,y,sz,color=paper,bold=false,max=1590-x){
 g.font=(bold?'bold ':'')+sz+'px "Helvetica Neue", Helvetica, sans-serif'
 assert(g.measureText(s).width<=max,s)
 g.fillStyle=color;g.fillText(s,x,y)
}
function line(x,y,X,Y,color,width=1){
 g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke()
}
label('AMHERST     /     THE LONG WAY HOME',58,57,21,mint,true)
label('Cherry Lane to Amherst Books',58,130,53,paper,true)
label('M1 Pro   •   Metal   •   1920 × 1080   •   HUD on',1096,55,21,muted)
label(process.argv.includes('--belfry')?'Each bar shows the longest interval in 25 m. Another copy was running near the end of the Belfry drive.':'One drive per build. Each bar shows the longest update in 25 metres. Shorter is better.',58,184,26,muted)
const limit=Math.ceil(Math.max(38,...builds.map(b=>b.interval_ms.peak))/10)*10
const extent=Math.max(...runs.map(a=>a.points.length))
for(let j=0;j<2;j++){
 let {points,stats:s}=runs[j],y=240+j*293,col=[orange,mint][j]
 label(names[j],58,y+12,30,col,true)
 label(s.interval_ms.n.toLocaleString('en-US')+' updates     /     '+s.interval_ms.over_33+' over budget     /     '+s.interval_ms.peak.toFixed(2)+' ms peak',900,y+10,22,paper,false)
 let base=y+222
 g.fillStyle=panel;g.fillRect(132,y+42,1448,180)
 for(const [v,t] of [[budget,'33.3 ms'],[budget*.5,'16.7 ms'],[0,'0']]){
   let pos=base-180*v/limit
   line(132,pos,1580,pos,v===budget?'#d7c6ac':'#456069',1.3)
   label(t,45,pos+6,18,v===budget?paper:muted)
 }
 let dx=1448/extent
 for(const [i,v]of points.entries()){
   g.fillStyle=v>budget?'#f66d59':col
   g.fillRect(132+i*dx,base-v*180/limit,dx-1.7,v*180/limit)
 }
 for(let i=0;i<4;i++)label(i+' km',132+dx*40*i,base+27,17,muted)
 label('3.96 km',1504,base+27,17,muted)
}
line(58,831,1582,831,'#456069')
const values=[
  ['Tile uploads',s=>String(s.events.attach.stream_cpu_ms.n)],
  ['Upload updates, p95',s=>s.events.attach.update_ms.p95.toFixed(2)+' ms'],
  ['Stream work, p95',s=>s.events.attach.stream_cpu_ms.p95.toFixed(2)+' ms'],
  ['Peak stream work',s=>s.events.attach.stream_cpu_ms.peak.toFixed(2)+' ms'],
  ['Collections',s=>String(s.collections)]
]
for(const [i,[title,fn]]of values.entries()){
 const x=58+i*315
 label(title,x,887,22,muted,true)
 const a=fn(builds[0]),b=fn(builds[1])
 label(a,x,937,27,orange,true)
 label('→',x+116,937,23,muted)
 label(b,x+166,937,27,mint,true)
}
label('Stream work includes terrain, street lookup and road logic on updates that upload a block. The 30 fps budget is 33.33 ms.',58,1003,21,muted)
label('These are game update intervals. The display can present frames at a different rate.',58,1036,21,muted)
write(path+'/pacing.png',c.toBuffer('image/png'))
console.log(summary.map(s=>[s.run,s.work_on_uploads_ms.p95,s.work_on_uploads_ms.peak,s.late_after_upload]))
