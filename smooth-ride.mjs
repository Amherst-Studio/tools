// Limit isolated changes of gradient on the rendered terrain triangles.
// Each sample is a weighted sum of three vertices. Form the exact second
// difference, then project the affected vertices toward a smoother profile.
// Intersecting streets share degrees of freedom. The survey is read-only.
import {terrain} from './terrain.mjs'
import {clamp} from '../src/geo.js'
import {edgeWidth} from './widths.mjs'
const stride=11000
const key=(u,v)=>Math.floor(u/48)+256*Math.floor(v/48)
const index=(u,v)=>u%48+48*(v%48)
export function smoothRide(roads,grades){
 const raw=(u,v)=>terrain(u*3-10800,v*3-9300)+.001*(grades.get(key(u,v))?.[index(u,v)]||0)
 const active=new Map(),chunks=[]
 let rowCount=0,first=true
 const bucket=8192,fields=22
 // Dense arrays cap per-observation storage and avoid GC pressure at scale.
 const append=()=>{
   const offset=rowCount%bucket
   if(!offset)chunks.push(new Float32Array(fields*bucket))
   rowCount++
   return [chunks[chunks.length-1],offset*fields]
 }
 // Reuse just three samples per track while scanning the network.
 function sample(x,z,out){
   const X=(x+10800)/3,Z=(z+9300)/3,u=Math.floor(X),v=Math.floor(Z),a=X-u,b=Z-v
   const diag=a+b>1?1:0
   out[0]=stride*(v+diag)+u+diag;out[1]=stride*v+u+1;out[2]=stride*(v+1)+u
   out[3]=Math.abs(a+b-1);out[4]=diag?1-b:a;out[5]=diag?1-a:b
   out[6]=out[3]*raw(u+diag,v+diag)+out[4]*raw(u+1,v)+out[5]*raw(u,v+1)
 }
 function constraint(p,q,r,limit){
   const b=p[6]-2*q[6]+r[6]
   if(first){
     if(Math.abs(b)<=limit)return
     for(let row of [p,q,r])for(let i=0;i<3;i++){
       if(!active.has(row[i]))active.set(row[i],active.size+1)
     }
     return
   }
   if(!active.has(q[0])&&!active.has(q[1])&&!active.has(q[2])&&
      !active.has(p[0])&&!active.has(p[1])&&!active.has(p[2])&&
      !active.has(r[0])&&!active.has(r[1])&&!active.has(r[2]))return
   const weighted=new Map()
   for(let row of [p,q,r])for(let j=0;j<3;j++){
     let offset=active.get(row[j])
     if(!offset)continue
     weighted.set(offset,(weighted.get(offset)||0)+row[j+3]*(row===q?-2:1))
   }
   let norm=.08
   const [data,k]=append()
   let n=0
   for(let [offset,w] of weighted){
     if(Math.abs(w)<.0001)continue
     norm+=w*w;data[k+4+n]=offset;data[k+13+n]=w;n++
   }
   data[k]=b;data[k+1]=limit;data[k+2]=.73/norm;data[k+3]=n
 }
 let stations=0
 for(first of [true,false])for(const [name,t,p] of roads){
   const points=Array.from({length:15},()=>new Float64Array(7))
   const limit=t>0?.0095:.015
   let at=0,n=0
   const positions=[]
   for(let k=2;k<p.length;k+=2){
     const x=p[k-2],z=p[k-1],dx=p[k]-x,dz=p[k+1]-z,d=Math.hypot(dx,dz)
     if(d<.001)continue
     for(;at<d;at+=1.5){
       const a=x+dx*at/d,b=z+dz*at/d
       const lane=Math.min(1.77,.22*edgeWidth(t,p,k,at/d))
       positions.push([a,b,lane])
     }
     at-=d
   }
   for(const [a,b,lane] of positions){
     const prev=positions[Math.max(0,n-2)],next=positions[Math.min(positions.length-1,n+2)]
     const dx=next[0]-prev[0],dz=next[1]-prev[1],d=Math.hypot(dx,dz)||1
     for(let j=0;j<3;j++){
       const current=points[3*(n%5)+j],v=(j-1)*lane
       sample(a-dz*v/d,b+dx*v/d,current)
       if(n>3)constraint(points[3*((n+1)%5)+j],points[3*((n+3)%5)+j],current,j===1?limit:limit*1.22)
     }
     if(!first&&n>3)stations++
     n++
   }
 }
 // Successive over-relaxation with a small restoring term. A bound stops
 // an isolated road sample from dragging a whole hillside onto the road.
 const changed=new Float32Array(active.size+1)
 for(let k=0;k<16;k++){
   for(let i=0;i<changed.length;i++)changed[i]*=.995
   for(let j=0;j<rowCount;j++){
     const row=k%2?rowCount-1-j:j
     const data=chunks[Math.floor(row/bucket)],idx=row%bucket*fields
     const limit=data[idx+1],n=data[idx+3]
     let err=data[idx]
     for(let i=0;i<n;i++)err+=data[idx+13+i]*changed[data[idx+4+i]]
     if(Math.abs(err)<=limit)continue
     const amount=(err-Math.sign(err)*limit)*data[idx+2]
     for(let i=0;i<n;i++){
       const id=data[idx+4+i]
       changed[id]=clamp(changed[id]-data[idx+13+i]*amount,-.29,.29)
     }
   }
 }
 let adjusted=0,peak=0
 for(const [id,k] of active){
   const y=changed[k]
   const u=id%stride,v=(id-u)/stride,shift=Math.round(1000*y)
   if(!shift||u<1||u>=10999||v<1||v>=7799)continue
   if(!grades.has(key(u,v)))grades.set(key(u,v),new Int16Array(2304))
   grades.get(key(u,v))[index(u,v)]+=shift
   adjusted++;peak=Math.max(peak,Math.abs(shift))
 }
 return {stations,constraints:rowCount,adjusted,maxMillimeters:peak}
}
