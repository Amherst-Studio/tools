// Wildwood west walk. SWALK 7330 is already registered to the school.
// Keep the measured curves between the service crossing, bike pad, wing
// and classroom return. Only the end conditions are game-derived.
import plan from './pad.json' with {type:'json'}
import paths from './walk-west.json' with {type:'json'}
import {ShapeUtils,Vector2} from 'three'
import {height} from '../graded-height.mjs'
import {plane} from '../site-tools.mjs'
const q=paths.ring
if(!paths.registered||paths.id!==7330||q.length!==194)throw Error('Review 7330 handoffs')
const between=(a,b,t)=>a.map((x,j)=>x+t*(b[j]-x))
const run=(a,b)=>q.slice(a,b+1)
// Preserve the exact pad endpoints inside two longer measured intervals.
const front=[q[28],plan.ring[3],...run(29,43),plan.ring[0],...run(44,47)]
// Clip to the retained concrete walk along its two exposed edges. The
// 4 cm curb reveal also keeps this mesh entirely in world cell 0,2.
const lip=between(q[53],q[54],(-6.18-q[53][1])/(q[54][1]-q[53][1]))
const base=[-66.62,-6.18],corner=[-66.62,-9.30]
const east=[...run(47,53),lip,base,corner,...run(55,57)]
// Inferred landing from the end of the existing painted rails. Leave
// an 8 cm plan separation at the shared +12mm departure grade. The 14
// measured kerb points are preserved as a seam within the ramp.
const tip=[[-117.587466843, -25.842081311], [-118.710864913, -23.878487214]]
const mouth=run(126,139)
const outline=[...run(0,27),...front.slice(0,-1),...east,...run(58,126),...tip,...run(139,193)]
export function westRing(){return outline.map(p=>p.slice())}
export function westJoin({world}){return [q[192],q[193]].map(p=>[...world(...p),.058])}
const lift=p=>{
 if(p===base||p===lip||p===corner)return .098
 if(p===q[53])return .087
 const [u,v]=p
 if(u< -89&&v> -1.60317){
   if(v<.56081)return .035-.023*(v+1.60317)/2.16398
   return .012+.046*(v-.56081)/(q[192][1]-.56081)
 }
 if(u< -111&&v< -20.07123)return Math.max(.012,.035+.0075*(v+20.07123))
 return .035
}
export function westWalk(m,{world}){
 m.frame()
 const xyz=p=>[...world(...p),lift(p)]
 const up=([x,z,h])=>[x,height(x,z)+h,z]
 function emit(A,B,C){
   plane([A,B,C],cell=>{
     for(let i=2;i<cell.length;i++){
       const a=cell[0],b=cell[i-1],c=cell[i]
       const det=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
       if(Math.abs(det)<1e-10)continue
       for(const p of det<0?[a,b,c]:[a,c,b]){
         const [x,z]=p
         if(x<0||x>=144||z<288||z>=432)throw Error('Review Wildwood walk cell')
         m.pos.push(...up(p))
         m.col.push(-32,(.8*x+.6*z)/4.75,(.8*z-.6*x)/4.75)
       }
     }
   })
 }
 // Walk the two banks together. Long intervals get intermediate support
 // points to avoid extremely narrow triangles on the 3 m ground grid.
 function bank(points){
   const p=points.map(xyz),out=[p[0]]
   for(let i=1;i<p.length;i++){
     const a=p[i-1],b=p[i],n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/1.7)
     for(let j=1;j<n;j++)out.push(between(a,b,j/n))
     out.push(b)
   }
   return out
 }
 const dist=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2
 function strip(left,right){
   const L=bank(left),R=bank(right)
   for(let i=0,j=0;i+1<L.length||j+1<R.length;){
     const a=L[i],b=R[j]
     if(!R[j+1]||L[i+1]&&dist(L[i+1],b)<dist(a,R[j+1]))emit(a,b,L[++i])
     else emit(a,b,R[++j])
   }
 }
 function cap(ring){
   const P=ring.map(xyz)
   for(const [a,b,c]of ShapeUtils.triangulateShape(ring.map(p=>new Vector2(...p)),[]))emit(P[a],P[b],P[c])
 }
 strip(front,run(57,83).reverse())
 cap(east)
 strip(run(91,126),run(139,168).reverse())
 cap(mouth)
 cap([q[126],...tip,...mouth.slice(1).reverse()])
 strip(run(185,192),[...run(0,11).reverse(),q[193]])
 const bend=[...run(11,28),...run(83,91),...run(168,185)].map(xyz)
 const fork=xyz([-90,-7.3])
 bend.forEach((p,j)=>emit(p,bend[(j+1)%bend.length],fork))
 // One outer return, trimmed at the actual slab and continuation joints.
 for(let i=0;i<outline.length;i++){
   const p=outline[i],q1=outline[(i+1)%outline.length]
   if(p===base||p===lip||p===q[192]||front.indexOf(p)>0&&front.indexOf(p)<front.indexOf(plan.ring[0]))continue
   const a=xyz(p),b=xyz(q1),cuts=[0,1]
   for(const f of [p=>p[0],p=>p[1],p=>p[0]+p[1]]){
     const u=f(a),v=f(b)
     for(let t=3*Math.ceil((Math.min(u,v)+.00001)/3);t<Math.max(u,v)-.00001;t+=3)cuts.push((t-u)/(v-u))
   }
   cuts.sort((a,b)=>a-b)
   const down=([x,,z])=>[x,height(x,z)-.018,z]
   for(let k=1;k<cuts.length;k++){
     const A=up(between(a,b,cuts[k-1])),B=up(between(a,b,cuts[k]))
     if(Math.hypot(A[0]-B[0],A[2]-B[2])>.00004)m.quad(B,A,down(A),down(B),'#595a55')
   }
 }
 return m
}
