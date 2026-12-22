// Preserve the established eight planting stations. Border species and
// flowers consume a stream shared with the other Cherry Lane properties.
// As before, Cherry's final drive/walk filter rejects the two inner ones.
import {random} from '../../../src/geo.js'
import {height} from '../../graded-height.mjs'
import {frontage4591} from './entry.mjs'

// Only for *seeding* detached gardens, crowns and the original lawn stripe
// direction. Geometry and the exclusion test always use the fitted site.
export function garden4591(h){
 const g=frontage4591(h),seed=g.drive.surface.landcover
 if(!seed||seed.id!==1090)throw Error('Missing prior bend yard')
 // Previous step from Stroll plan.json sites[4591].physical.previousStep.
 const surface={...seed,walk:{...seed.walk,step:[721.088,-1115.962]}}
 return {...g,drive:{...g.drive,surface}}
}
export function bendHedge(m,h,plantings,lot){
 if(h.id!==87||h.yaw!==.57029)throw Error('Expected the retained 1090 guide frame')
 const rnd=random(Math.imul(2654435761,h.id+119))
 // Offset measured against Eastbank frontYard before replacing the shell.
 for(let k=0;k<77;k++)rnd()
 const [l,,r,b]=h.parts[0]
 for(let j=0;j<10;j++){
   const u=l+.6+j*(r-l-1.2)/9,v=b+(1.24+rnd()*.61)
   if(j===4||j===5)continue
   const [x,z]=h.world(u,v),a=h.yaw+(rnd()-.5)*.63,size=.51+rnd()*.48
   if(lot)lot.border(m,h,u,v,j)
   plantings.push([6+(h.id+j%2)%3,x,height(x,z)-.075,z,a,size*.253,.092*size+.01,size*.186])
 }
}
