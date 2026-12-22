// Keep a house on its mapped footprint. Give tight setbacks a small
// stone landing and a shallow hood in place of the full-width porch.
import {project} from '../src/geo.js'
import {lineWidth} from './widths.mjs'
export function fitEntrance(row,geo){
 const [id,x,,z,yaw,sx,,sz]=row
 if(id<24||id>=38)return row
 const c=Math.cos(yaw),s=Math.sin(yaw)
 for(const l of geo.local(x,z).lines){
   if(l.t<0)continue
   for(const v of [5.5,6.53,7.57]){
     for(let k=-10;k<=10;k++){
       const u=k*.2305
       const p=project(x+u*c*sx-v*s*sz,z+u*s*sx+v*c*sz,l.a,l.b)
       if(p.d<lineWidth(l,p)/2+.3)return [id+26,...row.slice(1)]
     }
   }
 }
 return row
}
