// Drape the actual remaining PARKING 111 and the separate side entrance
// on the same terrain triangles and UV grid as northern PARKING 111.
import assert from 'node:assert/strict'
import {plane} from '../../scripts/site-tools.mjs'
import {height} from '../../scripts/graded-height.mjs'
import {Model} from '../../src/models.js'
import south from './lot-exit.json' with {type:'json'}
import throat from './throat.json' with {type:'json'}

function lift(x,z,{nodes,join,halfWidth}){
 // Both sides of the northern cut spring from the same 3 mm edge.
 // Road clearance runs to a 3 mm lip, including the circular end cap.
 let fade=Math.min(1,Math.abs(z-join)/.2)
 for(let i=1;i<nodes.length;i++){
   const [a,b]=nodes[i-1],[u,v]=[nodes[i][0]-a,nodes[i][1]-b]
   const t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v)))
   fade=Math.min(fade,(Math.hypot(x-a-t*u,z-b-t*v)-halfWidth-.002)/.55)
 }
 return .003+.011*Math.max(0,fade)
}

function drape(spec){
 const m=new Model()
 let area=0
 for(const tri of spec.triangles)plane(tri,p=>{
   for(let i=2;i<p.length;i++){
     const [a,b,c]=[p[0],p[i-1],p[i]]
     const d=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
     if(Math.abs(d)<1e-7)continue
     area+=Math.abs(d)/2
     for(const [x,z] of d<0?[a,b,c]:[a,c,b]){
       m.pos.push(x,height(x,z)+lift(x,z,spec),z)
       m.col.push(-32,(.8*x+.6*z)/4.75,(.8*z-.6*x)/4.75)
     }
   }
 })
 assert(Math.abs(area-spec.area)<.00001,'Review lot exit drape')
 return m
}
export const southExit=()=>drape(south)
export const eastThroat=()=>drape(throat)
