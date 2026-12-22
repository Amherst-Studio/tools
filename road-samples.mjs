// Shared measurements in local metres for the school and pond routes.
import {strict as assert} from 'node:assert'
import {project} from '../src/geo.js'
function line(p){
 const parts=[]
 let s=0
 for(let i=2;i<p.length;i+=2){
   const a={x:p[i-2],z:p[i-1]},b={x:p[i],z:p[i+1]},d=Math.hypot(b.x-a.x,b.z-a.z)
   assert(d>.1)
   const u=(b.x-a.x)/d,v=(b.z-a.z)/d
   parts.push({s,a,b,u,v,d});s+=d
 }
 function at(t,r=0){
    const {s,a,u,v}=parts.find(l=>l.s+l.d>=t)||parts.at(-1)
    return [a.x+u*(t-s)-v*r,a.z+v*(t-s)+u*r]
 }
 function locate(x,z){
    let best={d:Infinity}
    for(const {s,a,b,u,v}of parts){
       const q=project(x,z,a,b)
       if(q.d<best.d)best={...q,s:s+Math.hypot(q.x-a.x,q.z-a.z),side:Math.sign((z-q.z)*u-(x-q.x)*v)}
    }
    return best
 }
 return {s,parts,at,locate}
}

const round=x=>+x.toFixed(3)
function stats(values){
 const a=values.slice().sort((x,y)=>x-y),q=t=>{
    const k=(a.length-1)*t,i=Math.floor(k)
    return round(a[i]+((a[i+1]??a[i])-a[i])*(k-i))
 }
 return {median:q(.5),p95:q(.95),max:q(1)}
}

const angle=([u,v],[x,z])=>Math.abs(Math.atan2(u*z-v*x,u*x+v*z)*180/Math.PI)

// Compare vertical grade changes a wheelbase apart, along *both* lanes.
// These are terrain samples. Steering and suspension are separate systems.
function profile(road,sample){
 const changes=[],wheelbase=2.73
 for(const offset of [-1.47,1.47]){
    const t=[]
    for(let s=.25;s<road.s;s+=.25)t.push(road.at(s,offset))
    const station=[]
    let passed=0,next=0
    for(let i=1;i<t.length;i++){
       const [x,z]=t[i-1],[u,v]=t[i],d=Math.hypot(u-x,v-z)
       while(next<passed+d){
          const f=(next-passed)/d
          station.push(sample(x+(u-x)*f,z+(v-z)*f))
          next+=wheelbase
       }
       passed+=d
    }
    for(let j=2;j<station.length;j++)changes.push(100*Math.abs(station[j]-2*station[j-1]+station[j-2])/wheelbase)
 }
 return {count:changes.length,...stats(changes)}
}

export {line,round,stats,angle,profile}
