// Fit municipal point features to parallel stalls. No meter numbers or prices
// are inferred. Only use wide sections of the two downtown Pleasant streets.
import records from '../src/town-records.json' with {type:'json'}
import survey from '../src/road-survey.json' with {type:'json'}
import {project,clamp} from '../src/geo.js'
import {lineWidth} from './widths.mjs'
export function bays(geo){
 const slots=[]
 const avoid=survey.points.filter(([,x,z,t])=>x>-470&&x< -305&&z>=1130&&z<1950&&['crossing','stop','traffic_signals'].includes(t.highway))
 for(const [key,x,z,kind,hc,lot] of records.parking){
    if(x< -430||x> -370||z<1207||z>1845||hc||lot&&lot!=='SPS')continue
    const name=z>1593?'South Pleasant Street':'North Pleasant Street'
    const q=geo.nearest(x,z,1,name)
    if(!q||q.d<5.4||q.d>11.9)continue
    let radius=lineWidth(q,q)*.5
    if(radius<7.9)continue
    let u=Math.sin(q.h),v=-Math.cos(q.h)
    if((x-q.x)*(-v)+(z-q.z)*u<0){u=-u;v=-v}
    const gap=clamp(q.d,radius-1.8,radius-1.33)
    const a=q.x-v*gap,b=q.z+u*gap
    if(Math.hypot(x-a,z-b)>2.5)continue
    if(avoid.some(([,px,pz])=>Math.hypot(px-a,pz-b)<7))continue
    if(slots.some(o=>Math.hypot(o.x-a,o.z-b)<5.75))continue
    if(geo.local(a,b).lines.some(l=>{
       if(l.name===name)return false
       const pt=project(a,b,l.a,l.b)
       return pt.d<lineWidth(l,pt)*.5+4.15
    }))continue
    slots.push({key,x:a,z:b,u,v,radius,gap,name})
 }
 return slots
}
