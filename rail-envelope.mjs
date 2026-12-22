// Report the space available to the player on each side of the road.
// These measurements describe the game only. Never use them for navigation.
import assert from 'node:assert/strict'
import {height} from './graded-height.mjs'
import {round,stats} from './road-samples.mjs'

export function railEnvelope(gates,props){
 const decks=gates.filter(g=>g.deck)
 const grid=new Map()
 const cell=(x,z)=>Math.floor(x)+65536*Math.floor(z)
 function add(bytes,i,x,z){
   if(!decks.some(d=>Math.abs(d.x-x)<75&&Math.abs(d.z-z)<75))return
   const y=bytes.readFloatLE(i+4)
   const u=bytes.readFloatLE(i+12)-x,v=bytes.readFloatLE(i+20)-z
   const a=bytes.readFloatLE(i+24)-x,b=bytes.readFloatLE(i+32)-z
   const det=u*b-v*a
   // Vertical faces have zero projected area. Check abutments and posts
   // separately against the serialized collision volumes below.
   if(Math.abs(det)<1e-9)return
   const dy=bytes.readFloatLE(i+16)-y,ey=bytes.readFloatLE(i+28)-y
   function intersection(X,Z){
     const j=((X-x)*b-(Z-z)*a)/det,k=((Z-z)*u-(X-x)*v)/det
     if(j< -1e-6||k< -1e-6||j+k>1.000001)return Infinity
     return y+dy*j+ey*k
   }
   for(let X=Math.floor(x+Math.min(u,a,0));X<=x+Math.max(u,a,0);X++){
     for(let Z=Math.floor(z+Math.min(v,b,0));Z<=z+Math.max(v,b,0);Z++){
       const id=cell(X,Z)
       if(!grid.has(id))grid.set(id,[])
       grid.get(id).push(intersection)
     }
   }
 }
 const solids=props.map(([x,z,w,d,angle])=>{
   const c=Math.cos(angle),s=Math.sin(angle)
   return (X,Z)=>{
     const u=Math.abs((X-x)*c+(Z-z)*s)-w/2
     const v=Math.abs((Z-z)*c-(X-x)*s)-d/2
     return Math.hypot(Math.max(0,u),Math.max(0,v))
   }
 })
 function check(h){
   const width=Math.min(h.half,3.65),wb=1.4857+1.313
   let gap=Infinity,min=Infinity,count=0
   const grade=[],lanes=[]
   for(const sign of [-1,1]){
     const lane=width/2*sign
     let covered=0,head=Infinity
     const n=Math.ceil(width/.125)
     for(let j=-160;j<=160;j++){
       const t=h.t+j*.125
       if(t<0||t>h.route.s)continue
       if(t>=wb&&t+wb<=h.route.s){
         const sample=d=>height(...h.route.at(t+d,lane))
         grade.push(Math.abs(sample(-wb)+sample(wb)-2*sample(0))*100/wb)
       }
       for(let k=0;k<=n;k++){
         const [x,z]=h.route.at(t,width*sign*k/n)
         for(const test of solids)gap=Math.min(gap,test(x,z))
         count++
         if(!h.deck)continue
         const ground=height(x,z)
         let above=Infinity
         for(const hit of grid.get(cell(x,z))||[]){
           const y=hit(x,z)-ground
           if(y>0)above=Math.min(above,y)
         }
         if(Number.isFinite(above)){
           covered++
           head=Math.min(head,above)
         }
       }
     }
     if(h.deck){
       assert(covered>n*20,h.name+' missing overhead mesh on side '+sign)
       lanes.push({sign,covered,minimum:round(head)})
       min=Math.min(min,head)
     }
   }
   return {name:h.name,eachSideMetres:round(width),samples:count,solidGap:round(gap),
     headroom:h.deck?round(min):null,lanes,gradeChangePoints:stats(grade)}
 }
 return {add,run:()=>gates.map(check)}
}
