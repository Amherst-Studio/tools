// Wildwood west frontage. Three crowns only, not a repeated foundation
// planting. Registration is included in these school-local U,V estimates.
// See the survey receipt for source, dimensions and remaining uncertainty.
// Each spray is a Native Understory.Brush instance, not a separate shrub.
// [atlas family, offset U,V, turn radians, plan scales X,Z, relative apex]
import {height} from '../../scripts/graded-height.mjs'
export const shrubs=[
 {u:-88.53491,v:-4.44305,h:.936,sprays:[
   [6,0,0,-.105,.11,.158,1],
   [8,-.024,-.455,.16,.092,.123,.899],
   [7,.024,.455,3.045,.097,.121,.843]
 ]},
 {u:-70.62649,v:-3.56992,h:.935,sprays:[
   [7,0,0,.735,.158,.169,1],
   [6,-.207,-.398,-.832,.15,.124,.952],
   [8,.207,.398,2.038,.161,.135,.898]
 ]},
 {u:-66.04571,v:-4.37325,h:1.059,sprays:[
   [8,0,0,-.041,.096,.177,1],
   [7,.114,-.503,3.217,.108,.121,.924],
   [6,.114,.503,.031,.128,.141,.902]
 ]}
]
// Vertex maxima of the 29 bent shoots in Understory.cs, prior to the
// alpha cutout. A small buried base brings the low shoots into the soil.
const peaks=[12.2542934,11.6037689,12.1443668]
export function westShrubs({world,a}){
 const out=[]
 for(const {u,v,h,sprays} of shrubs){
  const grade=height(...world(u,v))
  for(const [id,du,dv,turn,w,d,f] of sprays){
    const [x,z]=world(u+du,v+dv)
    const y=height(x,z)-.121
    const sy=(grade+h*f-y)/peaks[id-6]
    if(!(sy>.05&&sy<.12&&x>=0&&x<144&&z>=288&&z<432))throw Error('Review west Wildwood shrub survey')
    // Authored roots in the strip between SWALK and the rack pad would
    // otherwise be removed by the coarse wild-plant exclusion mask.
    out.push([id,x,y,z,a+turn,w,sy,d,0,1])
  }
 }
 return out
}
