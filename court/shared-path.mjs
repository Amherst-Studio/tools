import approach from '../../src/court/approach.json' with {type:'json'}
import {plane} from '../site-tools.mjs'
import {height} from '../graded-height.mjs'
import assert from 'node:assert/strict'
// SWALK 1733. Match the private concrete aprons at 14 mm and fade
// down at the cut lines against the existing raster paths.
export function sharedPath(m){
 let area=0
 for(const tri of approach.triangles)plane(tri,points=>{
   for(let i=2;i<points.length;i++){
     let [a,b,c]=[points[0],points[i-1],points[i]]
     const det=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
     if(Math.abs(det)<1e-7)continue
     area+=Math.abs(det)/2
     for(const [x,z] of det<0?[a,b,c]:[a,c,b]){
       const edge=Math.min(138.5-x,-455-z,z+492.62-.15*(x-124.9))
       const lift=.003+.011*Math.max(0,Math.min(1,edge/.9))
       m.pos.push(x,height(x,z)+lift,z)
       m.col.push(-32,(.8*x+.6*z)/4.75,(.8*z-.6*x)/4.75)
     }
   }
 })
 assert(Math.abs(area-approach.area)<.001)
}
