// Continue the shared bituminous walk to the third 3515 entrance in
// cell 1,-3. Leave the prior parking and road models untouched.
import assert from 'node:assert/strict'
import {height} from '../../scripts/graded-height.mjs'
import {plane} from '../../scripts/site-tools.mjs'
import spec from './walk-1703.json' with {type:'json'}

export function walk1703(m){
 const [[a,b],[c,d]]=spec.cut
 const slope=(d-b)/(c-a)
 let area=0
 for(const tri of spec.triangles)plane(tri,p=>{
   for(let i=2;i<p.length;i++){
     const [A,B,C]=[p[0],p[i-1],p[i]]
     const det=(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0])
     if(Math.abs(det)<1e-7)continue
     area+=Math.abs(det)/2
     for(const [x,z] of det<0?[A,B,C]:[A,C,B]){
       const lift=.003+.011*Math.max(0,Math.min(1,(b+(x-a)*slope-z)/1.5))
       m.pos.push(x,height(x,z)+lift,z)
       m.col.push(-32,(.8*x+.6*z)/4.75,(.8*z-.6*x)/4.75)
     }
   }
 })
 assert(Math.abs(area-spec.area)<.00001,'Check SWALK 1733 by PWALK 1703')
 return m
}
