// North Hadley interchange. Spring 2025 MassGIS shows paired white V's
// pointing against travel in the two striped wedges. Keep the source lane
// graph, extending the outer edge across the merging lane rather than
// drawing parallel outlines all the way to the common OSM vertex.
import map from './map-native.mjs'
import {clamp,mix} from '../src/geo.js'
const roads=map.roads.filter(a=>a[1]>=0)
const south={axis:2586,link:224,s:1,origin:580,begin:-73,split:4,tip:89,end:149,chevrons:[-36,-30,-24]}
const north={axis:2585,link:76,s:-1,origin:690,begin:-70,split:1,tip:39,end:70,chevrons:[-37,-31,-25,-19]}
export const entries=[south,north]
function east(id,z){
 const p=roads[id][2]
 for(let k=p.length-2;k>=2;k-=2){
   if((p[k+1]-z)*(p[k-1]-z)<=0)return mix(p[k-2],p[k],(z-p[k-1])/(p[k+1]-p[k-1]))
 }
 return Math.abs(z-p[1])<Math.abs(z-p.at(-1))?p[0]:p.at(-2)
}
export function section(r,d){
 const z=r.origin+r.s*d,x=east(r.axis,z),link=east(r.link,z)
 const outer=x-r.s*3.49
 const a=clamp((d-r.split)/(r.end-r.split)),t=a*a*(3-2*a)
 const end=outer-r.s*3.4
 const inner=outer-r.s*Math.min(7.2,Math.max(0,(r.split-d)*.106))
 const outside=mix(link-r.s*2.1,end,clamp((d+28)/33))
 return {outer,inner,link,z,edge:mix(outside,outer,t)}
}
export function mergePaint(stripe){
 for(const r of entries){
   function line(a,b,w){
     if(Math.hypot(a[0]-b[0],a[1]-b[1])>.01)stripe(a,b,w,0)
   }
   for(const [key,start,end] of [['inner',r.begin,r.split],['edge',r.begin,r.end]]){
     for(let d=start;d<end;d++){
       let a=section(r,d),b=section(r,d+1)
       line([a[key],a.z],[b[key],b.z],.162)
     }
   }
   for(let d=r.split;d<r.tip;d+=5.5){
     const a=section(r,d),b=section(r,d+1.93)
     line([a.outer,a.z],[b.outer,b.z],.198)
   }
   for(let d of r.chevrons){
     let a=section(r,d),b=section(r,d+2.47)
     const tip=[(a.inner+a.outer)/2,a.z]
     for(const side of [b.inner,b.outer])line(tip,[side,b.z],.62)
   }
 }
}
export function cutMerge(i,a,b,color,offset){
 const r=entries.find(s=>s.axis===i)
 if(!r||offset<=0||color===1||color===0&&offset<3)return []
 const from=(a.p[1]-r.origin)*r.s,to=(b.p[1]-r.origin)*r.s
 if(to<=from||to<r.split||from>r.end)return []
 return [[r.split,r.end].map(x=>mix(a.d,b.d,clamp((x-from)/(to-from))))]
}
