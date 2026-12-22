// Project a local, grade-preserving plane through nearby road stations, using
// all approaches at junctions. Leave 3DEP intact. Patches are in millimeters,
// on exactly the 3 m vertices shared by the road mesh, paint and colliders.
import {writeFileSync} from 'node:fs'
import {buried} from './road-layers.mjs'
import {smoothRide} from './smooth-ride.mjs'
import {smoothBanks} from './smooth-banks.mjs'
import {terrain} from './terrain.mjs'
import {edgeWidth} from './widths.mjs'
import {clamp,roadWidth} from '../src/geo.js'
import map from './map-native.mjs'
const roads=map.roads.filter(a=>a[1]>=0)
import survey from '../src/road-survey.json' with {type:'json'}
import bridges from '../src/bridges.json' with {type:'json'}
const decks=new Set(bridges.ways)
// A height field cannot express two decks. Do not lift a road that
// passes under another road to bridge height. Keep these separate in the report.
const cross=(x,z,u,v)=>x*v-u*z
function spansRoad(p){
 for(let i=2;i<p.length;i+=2){
  const x=p[i-2],z=p[i-1],dx=p[i]-x,dz=p[i+1]-z
  for(let [,,q] of roads){
   if(p===q)continue
   for(let j=2;j<q.length;j+=2){
    const u=q[j-2],v=q[j-1],du=q[j]-u,dv=q[j+1]-v
    const det=cross(dx,dz,du,dv)
    if(Math.abs(det)<.01)continue
    const s=cross(u-x,v-z,du,dv)/det,t=cross(u-x,v-z,dx,dz)/det
    if(s>.01&&s<.99&&t>=0&&t<=1)return true
   }
  }
 }
 return false
}
let spans=0
const bins=new Map(), patches=new Map(), side=48, pitch=11000
function stations(p,step){
 const pts=[]
 let length=0
 for(let i=2;i<p.length;i+=2){
  const len=Math.hypot(p[i]-p[i-2],p[i+1]-p[i-1])
  if(len>0)pts.push([p[i-2],p[i-1],(p[i]-p[i-2])/len,(p[i+1]-p[i-1])/len,length+=len,len,i])
 }
 const samples=[]
 let k=0
 for(let s=step*.5;s<length;s+=step){
  while(k<pts.length-1&&s>pts[k][4])k++
  const [x,z,dx,dz,t,len,idx]=pts[k]
  samples.push([x+dx*(s-t+len),z+dz*(s-t+len),dx,dz,idx,(s-t+len)/len])
 }
 return samples
}
// Allocate only cells touched by roads. Index each survey station in its
// neighboring cells up front to avoid seams across world-streaming boundaries.
for(let [id,[name,type,p]] of roads.entries()){
 if(buried.has(id))continue
 const bridge=decks.has(survey.wayIds[id])&&!spansRoad(p),pts=stations(p,2.5)
 if(bridge)spans++
 let start,end
 if(bridge&&pts.length){
  const [x,z,dx,dz]=pts[0],[a,b,u,v]=pts.at(-1)
  start=terrain(x-dx*5,z-dz*5);end=terrain(a+u*5,b+v*5)
 }
 for(let [i,[x,z,dx,dz,idx,alpha]] of pts.entries()){
 const u=(x+10800)/3,v=(z+9300)/3
 const h=bridge?start+(end-start)*(i+2)/(pts.length+3):terrain(x,z)
 // Grade the full maintenance corridor including unpaved verges.
 const station={x,z,dx,dz,h,bridge,r:Math.max(type===0?roadWidth(0):0,edgeWidth(type,p,idx,alpha))*.5,u,v}
 for(let j=Math.floor((v-9)/side);j<=Math.floor((v+9)/side);j++)
 for(let i=Math.floor((u-9)/side);i<=Math.floor((u+9)/side);i++){
  let cell=i+j*256
  if(!bins.has(cell))bins.set(cell,[])
  bins.get(cell).push(station)
 }
 }
}
let total=0
const fields=11
const sums=new Float64Array(side*side*fields)
const weight=Array.from({length:681},(_,n)=>Math.exp(-n/155)*Math.min(1,(680-n)/140))
for(let [key,samples] of bins){
 const u0=(key%256)*side,v0=Math.floor(key/256)*side
 if(u0<0||u0>=pitch||v0<0||v0>=7800)continue
 sums.fill(0)
 for(let s of samples){
  let u=s.u-u0,v=s.v-v0
  for(let j=Math.max(0,Math.ceil(v-8.7));j<=Math.min(side-1,v+8.7);j++)
  for(let i=Math.max(0,Math.ceil(u-8.7));i<=Math.min(side-1,u+8.7);i++){
   let x=(u-i)*3,z=(v-j)*3,q=x*x+z*z
   if(q>=679)continue
   let cross=s.dx*z-s.dz*x
   // Limit influence of parallel carriageways and raised banks.
   let w=weight[Math.round(q)]/(1+.00027*cross**4),k=(j*side+i)*fields
   if(s.bridge){sums[k+10]=Math.max(sums[k+10],clamp((18-Math.sqrt(q))/7))}
   const bias=46
   sums[k]+=w;sums[k+1]+=w*x;sums[k+2]+=w*z
   sums[k+3]+=w*(x*x+bias*s.dz*s.dz);sums[k+4]+=w*(x*z-bias*s.dz*s.dx);sums[k+5]+=w*(z*z+bias*s.dx*s.dx)
   sums[k+6]+=w*s.h;sums[k+7]+=w*s.h*x;sums[k+8]+=w*s.h*z
   sums[k+9]=Math.max(sums[k+9],clamp((s.r+8.5-Math.sqrt(q))/6.8))
  }
 }
 const patch=new Int16Array(side*side)
 let touched=false
 for(let id=0;id<patch.length;id++){
  let k=id*fields,n=sums[k],f=sums[k+9]
  if(n<.05||f<=0)continue
  const u=u0+id%side,v=v0+Math.floor(id/side)
  if(u>=pitch||v>=7800)continue
  let x=sums[k+1]/n,z=sums[k+2]/n,y=sums[k+6]/n
  let a=sums[k+3]/n-x*x+.7,b=sums[k+4]/n-x*z,c=sums[k+5]/n-z*z+.7
  let d=sums[k+7]/n-x*y,e=sums[k+8]/n-z*y
  let fit=y-((c*d-b*e)*x+(a*e-b*d)*z)/(a*c-b*b)
  const raw=terrain(u*3-10800,v*3-9300)
  const limit=4+14*sums[k+10]
  patch[id]=Math.round(1000*clamp(fit-raw,-limit,limit)*f*f*(3-2*f))
  if(patch[id]){total++;touched=true}
 }
 if(touched)patches.set(key,patch)
}
const surfaceRoads=roads.filter((_,i)=>!buried.has(i))
console.log('Bank transitions',smoothBanks(surfaceRoads,patches))
console.log('Lane transitions',smoothRide(surfaceRoads,patches))
const buffers=[]
for(let [key,p] of patches){
 let id=Buffer.alloc(4);id.writeUInt32LE(key)
 if(p.byteLength!==4608)throw Error('Invalid patch length')
 buffers.push(id,Buffer.from(p.buffer,p.byteOffset,p.byteLength))
}
writeFileSync(process.env.AMHERST_GRADES_OUT||'Unity/Assets/StreamingAssets/Amherst/grading.bin',Buffer.concat(buffers))
console.log({total,tiles:patches.size,spans})
