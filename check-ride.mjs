// Independent off-grid evaluation. Probe ordinary lane tracks with a
// wheelbase-length chord, away from the fit stations and at a different pitch.
import fs from 'node:fs'
import {dirname,join} from 'node:path'
import assert from 'node:assert/strict'
import map from './map-native.mjs'
import {buried} from './road-layers.mjs'
import {terrain} from './terrain.mjs'
const path=process.argv[2]||'Unity/Assets/StreamingAssets/Amherst/grading.bin'
const grid=fs.readFileSync(path)
const overlay=join(dirname(path),'overpasses.bin')
const spans=fs.existsSync(overlay)?JSON.parse(fs.readFileSync(overlay)):{bridges:[],vertices:[]}
const ramp=new Map()
for(let i=0;i<spans.vertices.length;i+=2)ramp.set(spans.vertices[i],spans.vertices[i+1]*.001)
const lookup=new Map()
for(const b of spans.bridges){
 const r=b.end+b.half+12
 for(let i=Math.floor((b.x-r)/144);i<=Math.floor((b.x+r)/144);i++)
 for(let j=Math.floor((b.z-r)/144);j<=Math.floor((b.z+r)/144);j++){
   let k=i+256*j
   if(!lookup.has(k))lookup.set(k,[])
   lookup.get(k).push(b)
 }
}
let upper=0,under=0
function surface(id,x,z){
 const area=lookup.get(Math.floor(x/144)+256*Math.floor(z/144))
 if(area)for(const b of area){
   const t=(x-b.x)*b.u+(z-b.z)*b.v
   if(Math.abs(t)>b.end)continue
   let v=b.trace[1]
   for(let j=2;j<b.trace.length;j+=2){
     const a=b.trace
     v=a[j-1]+(a[j+1]-a[j-1])*Math.max(0,Math.min(1,(t-a[j-2])/(a[j]-a[j-2])))
     if(t<=a[j])break
   }
   if(Math.abs((z-b.z)*b.u-(x-b.x)*b.v-v)>b.half)continue
   if(b.below.includes(id)){under++;break}
   upper++;return b.datum+t*b.slope
 }
 return h(x,z)
}
const tiles=new Map()
for(let i=0;i<grid.length;i+=4612)tiles.set(grid.readUInt32LE(i),new Int16Array(grid.buffer,grid.byteOffset+i+4,2304))
function h(a,b){
 const u=(a+10800)/3,v=(b+9300)/3,x=Math.floor(u),y=Math.floor(v),s=u-x,t=v-y
 function sample(i,j){
   const y=ramp.get(i+j*11000)
   if(y!==undefined)return y
   const deltas=tiles.get(Math.floor(i/48)+256*Math.floor(j/48))
   return terrain(i*3-10800,j*3-9300)+(deltas?.[(j%48)*48+i%48]||0)*.001
 }
 return s+t<1?(1-s-t)*sample(x,y)+s*sample(x+1,y)+t*sample(x,y+1):
            (s+t-1)*sample(x+1,y+1)+(1-s)*sample(x,y+1)+(1-t)*sample(x+1,y)
}
const groups=[[],[],[],[]],step=2.73
// Optional comparison traces keep both wheel tracks at the same station.
const traces=process.env.AMHERST_RIDE_TRACES?{}:null
const featured=new Set([539,1435,1415,543,993,889,64,1351,683,4950,1492])
// Keep the fixed-spacing test comparable between builds. Also flag bends
// where the inside/outside lane lengths differ from centerline stationing.
const report=process.env.AMHERST_GRADE_REPORT, flagged=[]
const main=new Set(['Cherry Lane','Strong Street','State Street','East Pleasant Street','North Pleasant Street','Chestnut Street','Regional High School Drive','Eastman Lane'])
let road=-1
for(const [name,t,p] of map.roads){
 if(t<0)continue
 road++
 const local=main.has(name)&&Math.abs(p[0])<2000&&Math.abs(p[1])<4100
 const path=[]
 let distance=.86
 for(let j=2;j<p.length;j+=2){
   const x=p[j-2],z=p[j-1],a=p[j]-x,b=p[j+1]-z,d=Math.hypot(a,b)
   if(!d)continue
   for(;distance<d;distance+=step)path.push([x+a*distance/d,z+b*distance/d])
   distance-=d
 }
 for(const side of [-1.36,1.36]){
   let prev,slope,lastX,lastZ,lastChord
   for(let j=0;j<path.length;j++){
     const a=path[Math.max(0,j-1)],b=path[Math.min(path.length-1,j+1)]
     const u=b[0]-a[0],v=b[1]-a[1],d=Math.hypot(u,v)||1
     const x=path[j][0]-side*v/d,z=path[j][1]+side*u/d
     const y=surface(road,x,z),gradient=(y-prev)/step
     const chord=Math.hypot(x-lastX,z-lastZ)
     if(j>1){
       const value=Math.abs(gradient-slope)*100
       if(traces&&featured.has(road)){
          const record=traces[road]??={name,stations:[]}
          record.stations[j-2]=Math.max(record.stations[j-2]||0,+value.toFixed(5))
       }
       if(report&&value>3){
         const change=Math.min(chord,lastChord)>.1?
           Math.abs((y-prev)/chord-slope*step/lastChord)*100:null
         flagged.push({road,name,t,side,x:lastX,z:lastZ,value,change})
       }
       groups[0].push(value)
       if(t>0)groups[1].push(value)
       if(local)groups[2].push(value)
       if(!buried.has(road))groups[3].push(value)
     }
     prev=y;slope=gradient;lastX=x;lastZ=z;lastChord=chord
   }
 }
}
if(traces)fs.writeFileSync(process.env.AMHERST_RIDE_TRACES,JSON.stringify({step,traces})+'\n')
console.log('Overpasses' ,spans.bridges.length,'on',upper,'under',under)
if(!process.argv[2])assert(spans.bridges.length===27&&upper>1000&&under>150)
if(report){
 const sites=flagged.sort((a,b)=>b.value-a.value).map(({road,name,t,side,x,z,value,change})=>({
   type:'Feature',geometry:{type:'Point',coordinates:[+(x/82350-72.515).toFixed(7),+(42.39-z/111090).toFixed(7)]},
   properties:{road,name,surface:!buried.has(road),road_class:t,offset_m:side,station_change_pp:+value.toFixed(4),chord_change_pp:change===null?null:+change.toFixed(4)}
 }))
 fs.writeFileSync(report,JSON.stringify({type:'FeatureCollection',features:sites})+'\n')
}
for(let [i,arr] of groups.entries()){
 arr.sort((a,b)=>a-b)
 const q=f=>+arr[Math.floor(f*(arr.length-1))].toFixed(4)
 const stats={count:arr.length,rms:+Math.sqrt(arr.reduce((n,a)=>n+a*a,0)/arr.length).toFixed(4),p95:q(.95),p99:q(.99),max:q(1),above3:arr.filter(v=>v>3).length}
 console.log(['All records including terrain above buried spurs','Through and residential','Home, school and pond streets','Surface roads'][i],stats)
 assert(Number.isFinite(stats.max)&&stats.count>=[940000,710000,11000,940000][i])
 if(!process.argv[2]){
   assert(stats.p95<[.58,.48,.41,.58][i])
   assert(stats.above3<=[32,0,0,0][i])
   if(i===3)assert(stats.max<3)
   assert(stats.p99<[1.1,.94,.7,1.1][i])
 }
}
