import {plane} from '../site-tools.mjs'
import {stone} from '../curbstone.mjs'
import {height} from '../graded-height.mjs'
import {protectWalk} from '../curb-margins.mjs'
import {greenEdge} from '../curb-margins.mjs'
import {accessPanels,divider} from './access.mjs'
function point([x,z,h],off=0){return [x,height(x,z)+h+off,z]}
export function accessMesh(key,m){
 if(key==='0,-4')greenEdge(divider)
 let seed=0
 accessPanels(key,(a,b,c,d)=>{
   for(const t of [[a,b,c],[a,c,d]])plane(t,polygon=>{
     for(let j=2;j<polygon.length;j++){
       const start=m.pos.length
       for(const p of [polygon[0],polygon[j-1],polygon[j]]){
         const [x,z]=p
         m.pos.push(...point(p))
         m.col.push(-32,(x*.8+z*.6)/4.75,(-x*.6+z*.8)/4.75)
       }
       protectWalk(m.pos,start)
     }
   })
   for(const [s,t] of [[d,a],[b,c]])stone(m,point(s),point(t),point(t,-.13),point(s,-.13),++seed,.49,.235,false)
 },protectWalk)
}
