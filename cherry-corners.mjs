// Fit the town's curb returns between the registered OSM approaches.
// Interpolate along the measured boundary. Only the end transitions
// use the game's tangent to meet the neighboring shoulder exactly.
import edges from '../src/cherry-returns.json' with {type:'json'}
import registration from '../src/cherry-registration.json' with {type:'json'}
import map from './map-native.mjs'
import {edgeWidth} from './widths.mjs'
import {clamp,inside} from '../src/geo.js'
import {height} from './graded-height.mjs'
import {dropProfile} from './walk-landings.mjs'
import {stone} from './curbstone.mjs'
const street=map.roads.filter(r=>r[1]>=0)
const add=([x,z],[u,v],k=1)=>[x+k*u,z+k*v],cross=([x,z],[u,v])=>x*v-z*u
const normal=([x,z])=>[-z,x]
function approach(x,z,id,side){
 const [,t,p]=street[id]
 const i=p.findIndex((a,j)=>!(j%2)&&a===x&&p[j+1]===z)
 if(i<0)throw Error('Missing corner '+id)
 const s=side||(i===0?1:-1),dx=p[i+2*s]-x,dz=p[i+2*s+1]-z,length=Math.hypot(dx,dz)
 if(!(length>0))throw Error('Bad junction '+id)
 return {d:[dx/length,dz/length],half:edgeWidth(t,p,i+(s>0?2:0),s>0?0:1)/2,id}
}
export const returns=[]
for(const [main,branch,,,x,z] of registration.nodes)for(const side of [-1,1]){
 const node=[x,z]
 let a=approach(x,z,main,side),b=approach(x,z,branch,0)
 if(cross(a.d,b.d)<0)[a,b]=[b,a]
 const h=cross(a.d,b.d)
 if(h<.87)throw Error('Review branch angle')
 const chain=edges[returns.length],dist=[0]
 for(let k=1;k<chain.length;k++)dist.push(dist[k-1]+Math.hypot(...add(chain[k],chain[k-1],-1)))
 const length=dist.at(-1)
 function at(t){
    const s=clamp(t)*length
    let k=1
    while(k<dist.length-1&&s>dist[k])k++
    const p=add(chain[k-1],add(chain[k],chain[k-1],-1),(s-dist[k-1])/(dist[k]-dist[k-1]))
    const first=t<.5,l=first?a:b,blend=clamp(1-Math.min(s,length-s)/3.4)
    const gap=l.half*(first?1:-1)-cross(l.d,add(p,node,-1))
    return add(p,normal(l.d),gap*blend*blend*(3-2*blend))
 }
 const curve=(t,w=0)=>{
   const d=add(at(t+.32/length),at(t-.32/length),-1)
   return add(at(t),normal(d),-w/Math.hypot(...d))
 }
 const start=at(0),end=at(1)
 const path=Array.from({length:33},(_,i)=>curve(i/32))
 // Take in a 0.9 m strip on either side. These vertices stay inside
 // the existing road and replace the old antialiased join pixels.
 const polygon=[node,add(start,normal(a.d),-.90),...path,add(end,normal(b.d),.90)].flat()
 const outside=[...path,...path.map((_,i)=>curve(i/32,2.6)).reverse()].flat()
 const midpoint=curve(.5)
 returns.push({node,main,branch,side,start,end,curve,path,polygon,outside,midpoint,length})
}
// Preserve the entire centreline. Only add the inside of each arc and
// restore grass on the outer lip where the coarser raster infers asphalt.
export function sweepCorners(i,j,pixels){
 for(const {node:[x,z],polygon,outside}of returns){
    const u=(x-144*i)*2,v=(z-144*j)*2
    if(u< -42||v< -42||u>330||v>330)continue
    for(let b=Math.max(0,Math.floor(v-42));b<Math.min(v+42,288);b++)
    for(let a=Math.max(0,Math.floor(u-42));a<Math.min(u+42,288);a++){
       let k=4*(288*b+a)
       const paved=pixels[k+1]===86&&pixels[k+2]===101
       let m=144*i+.5*a+.25,n=144*j+.5*b+.25
       if(inside(m,n,polygon)){if(!paved)pixels.set([86,86,101],k)}
       else if(inside(m,n,outside)&&(paved||pixels[k]===146&&pixels[k+1]===155))pixels.set([111,139,67],k)
    }
 }
}
export function atReturn(x,z){
 return returns.some(({node,polygon,outside})=>Math.abs(node[0]-x)<22&&Math.abs(node[1]-z)<22&&
   (inside(x,z,polygon)||inside(x,z,outside)))
}
// Only the two existing street-name blades are offset. No right-of-way
// controls or paint are introduced in the absence of a surveyed sign.
export function fitBlade(p,blade){
 if(!blade)return
 for(const r of returns)if(r.node[0]===p[0]&&r.node[1]===p[1]&&r.side===1){
    const [x,z]=r.curve(.5,1.48)
    blade[0]=x;blade[1]=z
 }
}
export function edgeBlocks(block){
 for(const [id,{midpoint,curve,length}] of returns.entries()){
    const m=block(...midpoint).mesh
    m.frame()
    function p(t,w,h=0){
       const [x,z]=curve(t,w)
       return [x,height(x,z)+h,z]
    }
    const drop=dropProfile(id,curve,length)
    // Preserve a metre of granite per atlas cell along tighter bends.
    const segments=drop?4:1,n=segments*Math.ceil(length/1.12)
    for(let j=0;j<n;j++){
       const i=j%segments,k=(Math.floor(j/segments)+id*3)%8
       const f=(j+(i===0?.005*segments:0))/n,g=(j+1-(i+1===segments?.005*segments:0))/n
       const slab=(a,b,c,d,lo,hi,reverse=false)=>
          stone(m,a,b,c,d,k,lo,hi,reverse,i/segments,(i+1)/segments)
       // Lower the gutter face across each measured walk and blend the
       // adjoining curb into it. The rear edge meets the bitumen top.
       const lift=(t,low)=>{
          const h=.028+.072*clamp(Math.min(t,1-t)*6)
          return drop?low+(h-low)*drop(t):h
       }
       const u=p(f,0,lift(f,.021)),v=p(g,0,lift(g,.021)),a=p(f,.216,lift(f,.030)),b=p(g,.216,lift(g,.030))
       slab(u,v,b,a,.52,.87)
       slab(p(f,0,-.046),p(g,0,-.046),v,u,.24,.52)
       stone(m,p(g,.216,-.046),p(f,.216,-.046),a,b,k,.98,.87,false,(i+1)/segments,i/segments)
       // Span the half-metre texel transition, with a continuous gutter.
       const t=j/n,s=(j+1)/n,lane=drop?-.413:-.249
       slab(p(t,0,.02),p(s,0,.02),p(s,lane,.009),p(t,lane,.009),.214,.01,true)
    }
 }
}
