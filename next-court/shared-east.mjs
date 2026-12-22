// Town 2009 SWALK 1733. Continue to walk 771 without laying a second
// surface over drive 3438. Anchor coordinates are metres east/south.
import east from './east.json' with {type:'json'}
import {plane} from '../../scripts/site-tools.mjs'
import {height} from '../../scripts/graded-height.mjs'
import assert from 'node:assert/strict'
const {zone:[west,,,south],roadEdge,publicEdge:[a,b]}=east
function edge(x,z,A,B){
 const u=B[0]-A[0],v=B[1]-A[1],s=x-A[0],t=z-A[1]
 const f=Math.max(0,Math.min(1,(s*u+t*v)/(u*u+v*v)))
 return Math.hypot(s-f*u,t-f*v)
}
export function eastLift(x,z){
 let fade=Math.min(1,(x-west)/.8,(south-z)/.2,edge(x,z,a,b)/.2)
 if(z< -473.5)for(let i=1;i<roadEdge.length;i++)
   fade=Math.min(fade,edge(x,z,roadEdge[i-1],roadEdge[i])/.65)
 return .003+.011*Math.max(0,fade)
}
export function sharedEast(m){
 let area=0
 for(const tri of east.triangles)plane(tri,p=>{
   for(let i=2;i<p.length;i++){
     const [a,b,c]=[p[0],p[i-1],p[i]]
     const det=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
     if(Math.abs(det)<1e-7)continue
     area+=Math.abs(det)/2
     for(const [x,z] of det<0?[a,b,c]:[a,c,b]){
       m.pos.push(x,height(x,z)+eastLift(x,z),z)
       m.col.push(-32,(.8*x+.6*z)/4.75,(.8*z-.6*x)/4.75)
     }
   }
 })
 assert(Math.abs(area-east.area)<.00001)
}
