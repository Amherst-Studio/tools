// TOA09 SWALK 6424 and 6330 are bituminous walks west of North Whitney.
// Preserve each measured curved end. No surveyed raised kerb or panel.
// The grade-draped edge reveal and asphalt finish are visual estimates.
import {height} from '../../graded-height.mjs'
import {plane} from '../../site-tools.mjs'
import paths from './walk-orig.json' with {type:'json'}
const [{id:s,p:S},{id:n,p:N}]=paths
if(s!==6330||n!==6424||S.length!==19||N.length!==24)throw Error('Review Harvard walk stationing')
// Stop at the paired survey stations before the next cell in the north.
// The south path meets driveway 2881 directly at its three final points.
export const walks=[N.slice(2,19),S]
export const lips=[N.slice(5,16),S.slice(8).concat([S[0]])]
const clamp=t=>Math.min(1,Math.max(0,t))
export function lift(z){
 const fade=z<1049?Math.min((z-1011)/3,(1035-z)/6):Math.min((z-1056)/6,(1092-z)/3)
 return .012+.023*clamp(fade)
}
export function whitneyWalk(m){
 m.frame()
 const top=([x,z])=>[x,height(x,z)+lift(z),z]
 // Clip the end fans, middle panels and driveway taper to exact game
 // terrain facets. Each grade change follows a three-metre grid line.
 function fill(q){
   plane(q,poly=>{
     for(let i=2;i<poly.length;i++){
       const a=poly[0],b=poly[i-1],c=poly[i]
       const d=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
       if(Math.abs(d)<1e-8)continue
       for(const v of d>0?[a,c,b]:[a,b,c]){
         const u=v[0]-594,t=v[1]-1047
         m.pos.push(...top(v))
         m.col.push(-28,(u*.8+t*.6)/4.75,(-u*.6+t*.8)/4.75)
       }
     }
   })
 }
 // Distribute the opening triangles around an interior point. Avoid
 // long slivers through the two short last segments of the arcs.
 for(const [q,p]of [[N.slice(4,17),[594.25,1040]],[S.slice(7).concat(S.slice(0,2)),[592.72,1058]]]){
   for(let j=0;j<q.length;j++)fill([p,q[j],q[(j+1)%q.length]])
 }
 fill([N[2],N[3],N[17],N[18]])
 fill([N[3],N[4],N[16],N[17]])
 fill([S[1],S[2],S[6],S[7]])
 fill([S[2],S[3],S[4]])
 fill([S[2],S[4],S[5],S[6]])
 const foot=([x,z])=>[x,height(x,z)-.012,z]
 for(const q of walks)for(let i=0;i<q.length;i++){
    const a=q[i],b=q[(i+1)%q.length]
    const cuts=[0,1]
    for(const f of [p=>p[0],p=>p[1],p=>p[0]+p[1]]){
      const u=f(a),v=f(b)
      for(let d=3*Math.ceil((Math.min(u,v)+.00001)/3);d<Math.max(u,v)-.00001;d+=3)
        cuts.push((d-u)/(v-u))
    }
    cuts.sort((u,v)=>u-v)
    const at=t=>a.map((v,k)=>v+t*(b[k]-v))
    for(let k=1;k<cuts.length;k++){
      const l=at(cuts[k-1]),r=at(cuts[k])
      m.quad(top(l),top(r),foot(r),foot(l),'#58554f')
    }
 }
 return m
}
