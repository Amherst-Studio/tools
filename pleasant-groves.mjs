// Keep all 3DEP heights on the new grade. Filter aerial crown positions
// through the built street, driveways, fitted footprints and services.
import plan from '../src/pleasant-fronts.json' with {type:'json'}
import {onPaving,yardSolids} from './gable-gardens.mjs'
import {curbGap,lots} from './house-sites.mjs'
import {height} from './graded-height.mjs'
import {poles,extension} from './north-utilities.mjs'
import {random,project} from '../src/geo.js'
import map from './map-native.mjs'
const hardware=[...poles,...extension]
const edges=yardSolids.filter(([x,z])=>x>=-110&&x<58&&z< -990&&z> -1700)
const drives=map.roads.filter(([,t,p])=>t===-1&&p.some((z,j)=>j%2&&z> -1730&&z< -942&&Math.abs(p[j-1])<130))
const touches=(p,x,z)=>{
  for(let i=2;i<p.length;i+=2)
    if(project(x,z,{x:p[i-2],z:p[i-1]},{x:p[i],z:p[i+1]}).d<2.5)return true
  return false
}
export const groves=new Map()
let total=0,historic=0
for(const [fid,x,z,h] of plan.trees){
 const key=[Math.floor(x/144),Math.floor(z/144)].join()
 const gap=curbGap(x,z)
 if(gap<1.95||onPaving(x,z,.99)||drives.some(([,t,p])=>touches(p,x,z)))continue
 if(hardware.some(([a,b])=>Math.hypot(a-x,b-z)<3.25))continue
 if(edges.some(([a,b,w,d])=>Math.hypot(a-x,b-z)<w*.5+.44))continue
 if((lots.get(key)||[]).some(lot=>{
   const [a,b]=lot.local(x,z)
   if(lot.parts.some(([l,t,r,s])=>a>l-1.94&&a<r+1.94&&b>t-1.94&&b<s+1.94))return true
   return lot.drive?.line.some(([u,v,w])=>Math.hypot(u-a,v-b)<w+1.06)
 }))continue
 if(map.buildings.some(([a,b,w,d])=>Math.abs(a-x)<31&&Math.abs(b-z)<31&&Math.hypot(a-x,b-z)<Math.hypot(w,d)*.5+1))continue
 const rng=random(fid||Math.round((1700+z)*17729+x*127))
 const evergreen=gap>7&&h>13&&rng()<.14
 const variety=gap<6.5?9+Math.floor(6*rng()):evergreen?15+Math.floor(3*rng()):Math.floor(rng()*15)
 const w=+Math.min(1.58,.46+.049*gap,(.16+.048*h)*(.82+.32*rng())*(fid?1.16:1)).toFixed(3)
 if(!groves.has(key))groves.set(key,[])
 groves.get(key).push([6+variety,x,+(height(x,z)-.13).toFixed(3),z,+(rng()*6.283).toFixed(3),w,1,w,h])
 total++
 if(fid)historic++
}
console.log('East Pleasant trees',total,'historic matches',historic)
