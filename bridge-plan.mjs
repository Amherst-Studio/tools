// NBI measurements fix the slab width and length. The open street graph fixes
// centerlines, junctions and traffic direction. Heights are estimates from
// the approach embankments and lower roadway, since 3DEP is bare earth.
import {strict as assert} from 'node:assert'
import map from './map-native.mjs'
import survey from '../src/road-survey.json' with {type:'json'}
import inventory from '../src/road-bridges.json' with {type:'json'}
import {clamp,mix,roadWidth} from '../src/geo.js'
import {baseHeight as height} from './graded-height.mjs'
import {terrain} from './terrain.mjs'
const roads=map.roads.filter(r=>r[1]>=0)
export const spans=[]
const smooth=t=>(t=clamp(t),t*t*(3-2*t))
export function offset(b,t){
 const a=b.trace
 if(t<=a[0])return a[1]
 for(let i=2;i<a.length;i+=2)if(t<=a[i])return mix(a[i-1],a[i+1],(t-a[i-2])/(a[i]-a[i-2]))
 return a.at(-1)
}
export function plan(b,t,v=0){
 v+=offset(b,t)
 return [b.x+b.u*t-b.v*v,b.z+b.v*t+b.u*v]
}
export function local(b,x,z){
 x-=b.x;z-=b.z
 const t=x*b.u+z*b.v
 return [t,z*b.u-x*b.v-offset(b,t)]
}
export const top=(b,t)=>b.datum+t*b.slope
const lines=[]
for(const [id,[name,type,p]] of roads.entries()){
 const w=roadWidth(type)/2
 for(let k=2;k<p.length;k+=2){
   const a=p[k-2],c=p[k-1],dx=p[k]-a,dz=p[k+1]-c,len=Math.hypot(dx,dz)
   if(len<.01)continue
   lines.push({a,c,dx,dz,id,len,w,x:Math.min(a,p[k]),X:Math.max(a,p[k]),z:Math.min(c,p[k+1]),Z:Math.max(c,p[k+1])})
 }
}
for(const [id,[name,type,p]] of roads.entries()){
 const way=survey.wayIds[id],record=inventory.records[way]
 if(!record)continue
 const length=Math.hypot(p.at(-2)-p[0],p.at(-1)-p[1]),u=(p.at(-2)-p[0])/length,v=(p.at(-1)-p[1])/length
 const x=(p.at(-2)+p[0])/2,z=(p.at(-1)+p[1])/2
 const [lon,lat]=record.point
 assert(Math.hypot((lon+72.515)*82350-x,(42.39-lat)*111090-z)<42,'Check NBI pairing '+id)
 const trace=[]
 for(let k=0;k<p.length;k+=2){
   let a=p[k]-x,c=p[k+1]-z
   if(trace.length)assert(a*u+c*v>trace.at(-2))
   trace.push(a*u+c*v,c*u-a*v)
 }
 const b={id,way,x,z,u,v,trace,width:record.width,carriageway:record.carriageway,length:record.length,
          motorway:survey.tags[way]?.highway==='motorway',name:name||record.carries,number:record.number}
 const crossings=[],near=[]
 const r=length*.5+55
 for(let line of lines){
   if(line.id===id||line.x>x+r||line.X<x-r||line.z>z+r||line.Z<z-r)continue
   const {a,c,dx,dz,id:other,len,w}=line
   const sin=(u*dz-v*dx)/len
   if(Math.abs(sin)<.18)continue
   let t=((a-x)*dz-(c-z)*dx)/(sin*len)
   const s=((a-x)*v-(c-z)*u)/(sin*len)
   if(s>=0&&s<=1&&Math.abs(t)<length/2){
     const [px,pz]=plan(b,t)
     const alt=terrain(px,pz)
     crossings.push({road:other,t,w,sin,alt,x:px,z:pz})
   }
   near.push(line)
 }
 assert(crossings.length,'No lower road for '+id)
 b.below=[...new Set(crossings.map(c=>c.road))]
 b.crossings=crossings
 b.lines=near.filter(l=>b.below.includes(l.id))
 // Keep the apron long enough for the entire lower carriageway on a skew
 // crossing. Render the surveyed concrete joint inside the approach slab.
 b.end=Math.ceil(Math.max(record.length*.5+6,length*.5+3,...crossings.map(c=>Math.abs(c.t)+(c.w+3+Math.sqrt(1-c.sin*c.sin)*b.width/2)/Math.abs(c.sin)+6)))
 // The mapped ends need not be collinear with the approaches, especially
 // on the two curved I-91 decks. Continue along the outgoing street edge.
 for(let side of [-1,1]){
   const start=side===-1?0:p.length-2
   let match=null,score=.82
   for(let l of lines){
     if(l.id===id)continue
     for(const step of [-1,1]){
       const a=step>0?l.a:l.a+l.dx,c=step>0?l.c:l.c+l.dz
       if(Math.abs(p[start]-a)+Math.abs(p[start+1]-c)>.02)continue
       const s=(l.dx*u+l.dz*v)*step*side/l.len
       if(s>score){score=s;match=(l.dz*u-l.dx*v)/(l.dx*u+l.dz*v)}
     }
   }
   const next=[side*(length/2+105),side*105*(match??0)]
   if(side<0)b.trace.unshift(...next)
   else b.trace.push(...next)
 }
 const approach=side=>[12,19,26].reduce((s,d)=>s+height(...plan(b,side*(b.end+d))),0)/3
 const a=approach(-1),c=approach(1)
 b.slope=clamp((c-a)/(2*(b.end+19)),-.045,.045)
 b.datum=Math.max((a+c)/2,...crossings.map(q=>q.alt+record.clearance+1.03-q.t*b.slope))
 b.half=b.width/2
 b.piers=[]
 // Only place supports with a clear median or shoulder. Skewed sites may
 // need an offset pier. Keep the roadway empty until that detail is known.
 for(let i=1;i<record.spans;i++){
   let t=record.length*(i/record.spans-.5)
   let free=[0,1,-1,2,-2,3,-3].find(d=>{
      if(Math.abs(t+d)>b.end-10)return false
      for(let v=-b.half+.65;v<=b.half-.6;v+=.45)
        if(lowerEdge(b,...plan(b,t+d,v))<1.3)return false
      return true
   })
   if(free!==undefined)b.piers.push(t+free)
 }
 spans.push(b)
}
assert.equal(spans.length,27)
export function lowerEdge(b,x,z){
 let edge=1e4
 for(let {a,c,dx,dz,len,w} of b.lines){
   let s=clamp(((x-a)*dx+(z-c)*dz)/(len*len))
   edge=Math.min(edge,Math.hypot(x-a-s*dx,z-c-s*dz)-w)
 }
 return edge
}
// A terrain triangle cannot occupy the two levels at once. Recover the
// approach ramps on the base grid. The span has its own top and collision.
// The floor is fitted independently along each lower carriageway. Re-use
// the same curve under both halves of a divided highway. Sampling the bare
// earth at the lower centerline avoids averaging in the upper embankments.
const curves=new Map()
function guide(id){
 if(curves.has(id))return curves.get(id)
 const p=roads[id][2],src=[],filtered=[]
 let phase=0
 for(let k=2;k<p.length;k+=2){
   const a=p[k-2],b=p[k-1],dx=p[k]-a,dz=p[k+1]-b,d=Math.hypot(dx,dz)
   for(;phase<d;phase+=3){
     const x=a+dx*phase/d,z=b+dz*phase/d
     src.push([x,z,terrain(x,z)])
   }
   phase-=d
 }
 for(let i=0;i<src.length;i++){
   let y=0,w=0
   for(let j=Math.max(0,i-10);j<=Math.min(src.length-1,i+10);j++){
     const f=Math.exp(-((i-j)**2)/23)
     y+=src[j][2]*f;w+=f
   }
   filtered.push([src[i][0],src[i][1],y/w])
 }
 curves.set(id,filtered)
 return filtered
}
function lowerBeds(b){
 const beds=[]
 for(const id of b.below){
   const samples=guide(id),w=roadWidth(roads[id][1])*.5
   for(let i=1;i<samples.length;i++){
     const [x,z,h]=samples[i-1],[a,c,d]=samples[i]
     if(Math.hypot(x-b.x,z-b.z)>b.end+64)continue
     beds.push({x,z,h,w,id,dx:a-x,dz:c-z,r:(a-x)**2+(c-z)**2,dy:d-h})
   }
 }
 return beds
}
export function banks(){
 const vertices=new Map(),cuttings=new Map()
 for(const b of spans){
   const reach=b.id===2122?97:b.id===1786||b.id===1787?70:55
   const curves=[-1,1].map(side=>{
     let a=height(...plan(b,side*(b.end+reach))),slope=(height(...plan(b,side*(b.end+reach+6)))-height(...plan(b,side*(b.end+reach-6))))/12
     return {a,slope:clamp(slope,-.06,.06)}
   })
   let d=b.end+reach+12
   const beds=lowerBeds(b)
   for(let i=Math.floor((b.x-d)/3);i<=(b.x+d)/3;i++)
   for(let j=Math.floor((b.z-d)/3);j<=(b.z+d)/3;j++){
     const x=i*3,z=j*3
     let [t,v]=local(b,x,z)
     const gap=b.end-Math.abs(t),edge=Math.abs(v)-b.half
     if(edge>33||gap< -reach)continue
     const old=height(x,z),target=top(b,t),key=i+3600+(j+3100)*11000
     const ramp=smooth((gap+reach)/(reach-7)),foot=smooth((11-edge)/9)
     const road=lowerEdge(b,x,z)
     if(edge<11&&gap> -reach){
       const portal=smooth((gap-4.6)/9)
       const gain=foot*ramp*smooth((road-.25)/3.5)
       const under=Math.min(old,terrain(x,z),target-1.25)
       const sign=t>=0?1:-1,start=top(b,sign*(b.end+4)),span=reach-4
       const {a,slope}=curves[t>=0?1:0]
       const r=clamp((-gap-4)/span)
       const spline=mix(start,a,smooth(r))+r*(1-r)*span*(sign*b.slope*(1-r)-r*slope)
       const run=gap>=-4?target:mix(spline,old,smooth((r-.72)/.28))
       const y=mix(old,mix(run,under,portal),foot*smooth((road-.25)/3.5))
       if(!vertices.has(key)||vertices.get(key).gain<gain)vertices.set(key,{y,gain})
     }
     if(road>=11||gap< -26)continue
     let dist=1e4,floor
     for(const l of beds){
        const a=x-l.x,c=z-l.z
        if(Math.abs(a)>24||Math.abs(c)>24)continue
        const s=clamp((a*l.dx+c*l.dz)/l.r),r=Math.hypot(a-s*l.dx,c-s*l.dz)-l.w
        if(r>=dist)continue
        dist=r;floor=l.h+l.dy*s
     }
     if(dist>11)continue
     const apron=smooth((7-edge)/5)*smooth((road-.4)/3.8)*smooth((11-gap)/6)
     const weight=smooth((33-edge)/23)*smooth((11-dist)/9)*smooth((26+gap)/20)*(1-apron)
     if(!cuttings.has(key)||cuttings.get(key).weight<weight)cuttings.set(key,{floor,weight})
   }
 }
 for(let [key,{floor,weight}] of cuttings){
   const u=key%11000,v=(key-u)/11000
   const old=vertices.get(key)?.y??height(u*3-10800,v*3-9300)
   vertices.set(key,{y:mix(old,floor,weight)})
 }
 return [...vertices].flatMap(([key,{y}])=>{
   const u=key%11000,v=(key-u)/11000
   if(Math.abs(y-height(u*3-10800,v*3-9300))<.0005)return []
   return [key,Math.round(y*1000)]
 })
}
// Cut only stripe segments running along the elevated street. MA 116 paint
// must stay on the lower terrain even within the footprint of a slab.
export function deckCuts(a,b,id){
 const gaps=[]
 for(const span of spans){
   const r=span.end+15
   if(span.x<Math.min(a.p[0],b.p[0])-r||span.x>Math.max(a.p[0],b.p[0])+r||
      span.z<Math.min(a.p[1],b.p[1])-r||span.z>Math.max(a.p[1],b.p[1])+r||span.below.includes(id))continue
   const [s]=local(span,...a.p),[t]=local(span,...b.p)
   if(Math.abs(t-s)<.84*(b.d-a.d))continue
   let lo=clamp((-span.end-s)/(t-s)),hi=clamp((span.end-s)/(t-s))
   if(hi<lo)[lo,hi]=[hi,lo]
   if(hi-lo<.00001)continue
   const m=(lo+hi)/2
   const [,v]=local(span,mix(a.p[0],b.p[0],m),mix(a.p[1],b.p[1],m))
   if(Math.abs(v)>3.25)continue
   gaps.push([mix(a.d,b.d,lo),mix(a.d,b.d,hi)])
 }
 return gaps
}
