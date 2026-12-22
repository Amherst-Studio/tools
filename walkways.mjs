// All x,z positions use the same east/south meter grid as the carriageway.
// A plow route supports a location, not an exact width, surface or curb cut.
import records from '../src/town-records.json' with {type:'json'}
import {survey} from './map-native.mjs'
import {clamp,project,mix} from '../src/geo.js'
import {height} from './graded-height.mjs'
import {plane} from './site-tools.mjs'
import {edgeWidth} from './widths.mjs'
import {stone} from './curbstone.mjs'
import {margin} from './curb-margins.mjs'

const paths=new Map()
const index=(x,z)=>Math.floor(x/18)*65536+Math.floor(z/18)
for(const [id,p] of records.walks){
 for(let k=2;k<p.length;k+=2){
   const a={x:p[k-2],z:p[k-1]},b={x:p[k],z:p[k+1]}
   const len=Math.hypot(b.x-a.x,b.z-a.z)
   if(len<.05)continue
   const span={id,a,b,u:(b.x-a.x)/len,v:(b.z-a.z)/len}
   for(let i=Math.floor((Math.min(a.x,b.x)-4)/18);i<=Math.floor((Math.max(a.x,b.x)+4)/18);i++)
    for(let j=Math.floor((Math.min(a.z,b.z)-4)/18);j<=Math.floor((Math.max(a.z,b.z)+4)/18);j++){
     const key=i*65536+j
     if(!paths.has(key))paths.set(key,[])
     paths.get(key).push(span)
    }
 }
}
const sources=new Set()
export const stats={matches:0,fittedMeters:0,records:0,aprons:0,warnings:0,sloped:0}
function match(x,z,u,v,side){
 let best=9,shift=0,id=null
 for(const q of paths.get(index(x,z))||[]){
   const align=Math.abs(q.u*u+q.v*v)
   if(align<.91)continue
   const p=project(x,z,q.a,q.b)
   const along=(p.x-x)*u+(p.z-z)*v
   const score=p.d*p.d+along*along+11*(1-align)
   if(score>=best)continue
   best=score
   shift=side*((p.z-z)*u-(p.x-x)*v)
   id=q.id
 }
 return {shift,id}
}
// Solve along the full way before cutting tiles. Both panels at a bend
// share the same edge. Ease in and out of gaps in the plowing inventory.
export function setback(p,t,side,core,occupied){
 const samples=[],segments=[]
 let dist=0
 for(let i=2;i<p.length;i+=2){
   const x=p[i-2],z=p[i-1],dx=p[i]-x,dz=p[i+1]-z,d=Math.hypot(dx,dz)
   if(!d)continue
   const n=Math.ceil(d/1.66),u=dx/d,v=dz/d
   const start=samples.length
   for(let j=0;j<=n;j++){
     const f=j/n,a=x+dx*f,b=z+dz*f
     const urban=core(a,b),pine=b< -2190&&a>=-1177&&a<=491,width=urban?2.25:1.63,offset=urban?.322:pine?.43:1.44
     const r=edgeWidth(t,p,i,f)*.5+.065+width/2+offset
     const X=a-side*r*v,Z=b+side*r*u
     let {shift,id}=match(X,Z,u,v,side)
     shift=clamp(shift,urban?0:pine?-.104:-.32,urban?.56:1.95)
     if(id!==null&&occupied(X-side*v*(shift+width*.49),Z+side*u*(shift+width*.49))){shift=0;id=null}
     samples.push({id,dist:dist+f*d,target:offset+shift,edge:offset+shift,width})
   }
   segments[i]=samples.slice(start)
   dist+=d
 }
 for(let i=0;i<samples.length;i++){
   const s=samples[i]
   let sum=0,mass=0
   for(let j=Math.max(0,i-4);j<=Math.min(samples.length-1,i+4);j++){
      const w=Math.max(0,4.4-Math.abs(s.dist-samples[j].dist))
      sum+=samples[j].target*w;mass+=w
   }
   s.edge=sum/mass
 }
 for(const list of [samples,samples.slice().reverse()])for(let i=1;i<list.length;i++){
   const a=list[i-1],b=list[i],delta=Math.abs(b.dist-a.dist)
   b.edge=clamp(b.edge,a.edge-.154*delta,a.edge+.154*delta)
   b.width=clamp(b.width,a.width-.115*delta,a.width+.115*delta)
 }
 return segments
}
const markings=survey.points.filter(([id,x,z,t])=>t.highway==='crossing'&&id!==6304679630&&
 !['unmarked','informal'].includes(t.crossing)&&t['crossing:markings']!=='no').map(q=>q.slice(1,3))
// Additional two measured crossings on Chestnut, also used by roads.mjs.
markings.push([351.4,777.3],[335.3,782.5])
const smooth=t=>clamp(t)**2*(3-2*clamp(t))
function cut(geo,x,z,a,b){
 let walk=9,drive=9
 for(const [X,Z] of markings)if(Math.abs(X-a)<5)walk=Math.min(walk,Math.hypot(X-a,Z-b))
 for(const [,t,q] of geo.local(x,z).roads){
   if(t!==-1)continue
   for(let j=2;j<q.length;j+=2){
     if(Math.max(q[j],q[j-2])<x-5||Math.min(q[j],q[j-2])>x+5)continue
     drive=Math.min(drive,project(x,z,{x:q[j-2],z:q[j-1]},{x:q[j],z:q[j+1]}).d)
   }
 }
 const lower=Math.max(smooth((4.08-walk)/2.44),smooth((4.24-drive)/2.31))
 return {h:.142-.107*lower,walk,drive}
}
// Authored corners replace geometry but retain the candidate sequence
// of the rest of the street. Test slope without writing curb masks.
function endsAt(geo,at,r,s){
 return [-s,s].map(q=>cut(geo,...at(q,r+.14),...at(q,0)))
}
export function lowered(geo,at,r,l){
 return endsAt(geo,at,r,l/2).some(p=>p.h<.14)
}
export function furnish(m,geo,at,r,sign,l,A,B,tone){
 const w=r+.065,s=l/2
 if(A.id!==null&&B.id!==null){
    sources.add(A.id);sources.add(B.id);stats.records=sources.size
    stats.matches++;stats.fittedMeters+=l
 }
 const ends=A.chestnut?[A,B]:endsAt(geo,at,r,s)
 const [a,b]=ends
 if(A.pineCut!=null){
    a.h=Math.min(a.h,.035+.107*smooth(A.pineCut))
    b.h=Math.min(b.h,.035+.107*smooth(B.pineCut))
 }
 const marked=!A.chestnut&&(a.walk+b.walk)*.5<1.36
 const entrance=!A.chestnut&&(a.drive+b.drive)*.5<2.24
 const isLow=Math.min(a.h,b.h)<.14
 if(Math.abs(a.h-b.h)>.001)stats.sloped++
 // Each profile follows the mitered road edge. The surface and the walking
 // query share the post-clip triangles, including their crossfall.
 const point=(t,d,y)=>{
   const p=at((t-.5)*l,w+d)
   return [p[0],height(...p)+y,p[1]]
 }
 const [X,Z]=at(0,w+1)
 const seed=Math.round(7*X)^Math.round(Z*17)
 const panel=seed&3
 margin(at(-s,w),at(s,w),sign,A,B,a.h,b.h)
 const edge=(d,e,y,z,lo,hi)=>{
   const q=[point(0,d,a.h+y),point(1,d,b.h+y),point(1,e,b.h+z),point(0,e,a.h+z)]
   stone(m,...q,seed,lo,hi,sign>0)
 }
 edge(0,.014,-.197,-.026,.237,.488)
 edge(.014,.045,-.026,0,.488,.551)
 edge(.045,.293,0,0,.551,.878)
 edge(.293,.31,0,-.18,.878,.985)
 if(A.chestnut&&!A.walk)return true
 function top(start,end,kind,lift,t=0,u=1){
    const p=[]
    for(const [f,d] of [[t,start],[u,start],[u,end],[t,end]]){
       const e=mix(...d,f),[x,z]=at((f-.5)*l,w+e)
       p.push([x,z,mix(a.h,b.h,f)+lift,f,(e-mix(...start,f))/(mix(...end,f)-mix(...start,f))])
    }
    if(sign>0)p.reverse()
    plane(p,poly=>{
       const q=poly.map(([x,z,y,f,e])=>[x,height(x,z)+y,z,kind,
          kind===-28?(x*.8+z*.6)/4.75:kind===-7?f*l/.3048:((panel&1)+f)*.5,kind===-28?(-x*.6+z*.8)/4.75:kind===-7?e*2:((panel>>1)+e)*.5])
       for(let k=2;k<q.length;k++){
          const U=q[0],V=q[k-1],W=q[k]
          const normal=(V[2]-U[2])*(W[0]-U[0])-(V[0]-U[0])*(W[2]-U[2])
          if(normal<1e-7)continue
          for(const [x,y,z,i,j,o] of [U,V,W]){
             m.pos.push(x,y,z);m.col.push(i,j,o)
          }
       }
    })
 }
 const inner=[A.edge,B.edge],outer=[A.edge+A.width,B.edge+B.width]
 top(inner,outer,A.chestnut?-28:-6,-.009)
 for(const [d,side] of [[inner,-1],[outer,1]]){
   const q=[point(0,d[0],a.h-.009),point(1,d[1],b.h-.009),
            point(1,d[1]+side*.012,b.h-.186),point(0,d[0]+side*.012,a.h-.186)]
   stone(m,...q,seed,.47,.237,sign*side>0)
 }
 if(entrance||marked){
    top([.308,.308],inner,-6,-.009,0,1)
    stats.aprons++
 }
 if(marked&&l>.64&&Math.max(a.h,b.h)<.088){
    top([.343,.343],[.953,.953],-7,-.002,.034,.966)
    stats.warnings++
 }
 return isLow
}
