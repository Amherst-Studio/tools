// Sheet 6, west Wildwood bicycle pad. Ring and axes are already registered.
// Use the same model for walking and rendering. Dark filled sawcuts occupy
// dedicated surface strips on the grid, never a second coplanar layer.
import plan from './pad.json' with {type:'json'}
import {bikeRacks,bikeRackSolids} from './kit.mjs'
import {height} from '../graded-height.mjs'
import {plane} from '../site-tools.mjs'

const mix=(a,b,t)=>a.map((x,i)=>x+t*(b[i]-x))
const {ring,placements}=plan
const top=(x,z)=>height(x,z)+.035
export function westRackSolids(frame){return bikeRackSolids(frame,placements)}
export function westRacks(m,frame){return bikeRacks(m,frame,placements,top)}
export function westPad(m,{world}){
 if(!plan.registered||ring.length!==19)throw Error('Review Wildwood west pad survey')
 m.frame()
 // Measured walk edge has a shallow concavity. Each longitudinal strip
 // starts at an actual walk-edge vertex or a joint in that segment.
 const front=[ring[0],...ring.slice(3).reverse()]
 const length=front[0][0]-front.at(-1)[0]
 const stations=front.map(([u])=>(front[0][0]-u)/length)
 const crossSection=t=>{
   const j=stations.findIndex((s,i)=>i>0&&s>=t-1e-9)
   const a=mix(front[j-1],front[j],(t-stations[j-1])/(stations[j]-stations[j-1]))
   const b=mix(ring[1],ring[2],t)
   return [world(...a),world(...b)]
 }
 // Six inferred panels, with 14 mm dark filled joints between them.
 const slit=.007/length,half=.007/4.9
 const cuts=stations.concat(...[1/3,2/3].map(t=>[t-slit,t+slit])).sort((a,b)=>a-b)
 const rows=[0,.5-half,.5+half,1]
 const lift=([x,z])=>[x,top(x,z),z]
 let area=0
 function cell(poly,slot){
   plane(poly,q=>{
     for(let i=2;i<q.length;i++){
       const [a,b,c]=[q[0],q[i-1],q[i]]
       const det=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
       if(Math.abs(det)<1e-8)continue
       area+=Math.abs(det)/2
       for(const p of det<0?[a,b,c]:[a,c,b]){
         const [x,z]=p
         if(x<0||x>=144||z<288||z>=432)throw Error('Review west pad cell')
         m.pos.push(...lift(p))
         m.col.push(slot,(x-90)/3.62,(z-300)/3.62)
       }
     }
   })
 }
 // Same terrain breaks as plane(), including the grid's diagonal.
 function skirt(a,b){
   const knots=[0,1]
   for(const f of [p=>p[0],p=>p[1],p=>p[0]+p[1]]){
     const lo=Math.min(f(a),f(b)),hi=Math.max(f(a),f(b))
     for(let p=3*Math.ceil((lo+.00001)/3);p<hi-.00001;p+=3)
       knots.push((p-f(a))/(f(b)-f(a)))
   }
   knots.sort((x,y)=>x-y)
   for(let i=1;i<knots.length;i++){
     const A=lift(mix(a,b,knots[i-1])),B=lift(mix(a,b,knots[i]))
     if(Math.hypot(B[0]-A[0],B[2]-A[2])<.00005)continue
     const down=([x,y,z])=>[x,y-.06,z]
     m.quad(A,B,down(B),down(A),'#98948b')
   }
 }
 for(let j=1;j<cuts.length;j++){
   const l=crossSection(cuts[j-1]),r=crossSection(cuts[j])
   const t=(cuts[j-1]+cuts[j])*.5
   const joint=Math.min(Math.abs(t-1/3),Math.abs(t-2/3))<slit
   for(let i=1;i<rows.length;i++){
     const a=rows[i-1],b=rows[i]
     const A=mix(...l,a),B=mix(...l,b),C=mix(...r,b),D=mix(...r,a)
     cell([A,B,C,D],joint||i===2?-32:-6)
     if(i===1)skirt(D,A)
     if(i===3)skirt(B,C)
     if(j===1)skirt(A,B)
     if(j===cuts.length-1)skirt(C,D)
   }
 }
 if(Math.abs(area-44.06241)>.0001)throw Error('Review west slab area '+area)
 return m
}
