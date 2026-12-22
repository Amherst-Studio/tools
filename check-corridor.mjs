// Check the driven path against the installed player's 50 cm pavement mask.
// Wheel centres are projected from the guided pose. This does not simulate grip.
import assert from 'node:assert/strict'
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {inflateSync} from 'node:zlib'
const base='Amherst.app/Contents/Resources/Data/StreamingAssets/Amherst/'
const tiles=new Map(),index=JSON.parse(read(base+'index.bin')),world=read(base+'world.bin')
function paved(x,z){
 const i=Math.floor(x/144),j=Math.floor(z/144),key=i+','+j
 if(!tiles.has(key)){
   const [offset,size]=index[key]
   const raw=inflateSync(world.subarray(offset,offset+size))
   tiles.set(key,raw.subarray(4+raw.readUInt32LE()))
 }
 const img=tiles.get(key),k=4*(Math.floor((x-i*144)*2)+288*Math.floor((z-j*144)*2))
 return Math.abs(img[k]-89)+Math.abs(img[k+1]-86)+Math.abs(img[k+2]-101)<39
}
// Roadster.cs sets the rim centre spacing. Handling.cs uses the same mounts.
const probes=[[0,0],[.975,1.4857],[-.975,1.4857],[.975,-1.313],[-.975,-1.313]]
const round=x=>+x.toFixed(3)
function audit(name,route,gates){
 const path='output/'+name+'/',log=read(path+'run.txt','utf8')
 const window=log.includes('uninterrupted window 1920x1080 HUD=True')
 assert(window||log.includes('uninterrupted offscreen 1920x1080 HUD=False vsync=0'))
 assert(log.includes((window?'window ':'offscreen ')+route+' drive passed '+gates+' gates'))
 assert.deepEqual(Array.from(log.matchAll(/AMHERST gate (\d+) at /g),m=>+m[1]),Array.from({length:gates},(_,i)=>i))
 const lines=read(path+'trip.csv','utf8').trim().split(/\r?\n/)
 const header=lines.shift()
 assert(header.endsWith('wall,simulation,focused,collections,rendered,yaw_deg,speed_mps,edge_m'))
 const counts=probes.map(()=>0),spans=[],over=[]
 let previous,travel=0,step=0,wall=0,active=null
 for(const [frame,line] of lines.entries()){
   const p=line.split(',').map(Number)
   assert(p.length===18&&p.every(Number.isFinite))
   if(previous){
     const ds=Math.hypot(p[0]-previous[0],p[1]-previous[1])
     step=Math.max(step,ds)
     travel+=ds
     assert.equal(p[14],previous[14]+1)
   }
   previous=p
   wall+=p[10]
   if(p[10]>1000/30)over.push({frame,ms:p[10],metres:round(travel)})
   const a=p[15]*Math.PI/180,c=Math.cos(a),s=Math.sin(a)
   let hit=false
   for(const [i,[side,forward]] of probes.entries()){
     const x=p[0]+side*c+forward*s,z=p[1]+side*s-forward*c
     if(paved(x,z))continue
     counts[i]++
     hit=true
     if(!active)spans.push(active={first:frame,from:round(travel),east:round(x),south:round(z)})
     active.to=round(travel)
     active.last=frame
   }
   if(!hit)active=null
 }
 assert.equal(previous[16],0)
 return {name,route,gates,window,frames:lines.length,metres:round(travel),largestStep:round(step),fps:round(lines.length*1000/wall),
   beyondBudget:over,probes:lines.length*probes.length,misses:counts,spans}
}
const [pine='gable-final',pond='gable-beach']=process.argv.slice(2)
const rides=pine==='--rotary'?[audit(pond,'rotary',9)]:pine==='--market'?[audit(pond,'market',11)]:pine==='--henry'?[audit(pond,'henry',10)]:[audit(pine,'pine',9),audit(pond,'pond',17)]
const report={offsetsRightForward:probes,rides}
write('output/'+pond+'/corridor.json',JSON.stringify(report,null,2)+'\n')
for(const r of rides){
 console.log(r.name,r.metres+'m',r.frames+' frames',r.probes+' probes, misses',r.misses,r.spans.length+' locations')
 assert.equal(r.spans.length,0,'Review pavement in corridor.json')
}
