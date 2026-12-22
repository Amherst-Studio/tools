// School approach. Reuse the existing drawn symbols and UV layout. Keep
// the separate East Pleasant and Strong Street warning assemblies intact.
import plan from './posts.json' with {type:'json'}
import {height} from '../graded-height.mjs'
const {panelM,arrowWidthM,arrowHeightM,bottomM}=plan.dimensions
export const drivewayPosts=plan.posts.map(p=>[...p.point,...p.normal,'school','left'])
export function standDatum(post){
 const [x,z]=post.point,[u,v,rise]=post.reference
 return bottomM+Math.max(height(u,v)+rise,height(...post.roadEdge),height(x,z))
}
export function drivewayStand(m,post){
 const [x,z]=post.point,[dx,dz]=post.normal
 const origin=height(x,z)
 const bottom=standDatum(post)-origin
 const foot=bottom+arrowHeightM/2
 const upper=bottom+arrowHeightM+.018+panelM/2
 const top=upper+.20
 m.frame(x,origin,z,Math.atan2(-dx,dz))
 // The metal channel is open at the back. The small collar follows
 // the soil rather than hanging below the clearance reference.
 const steel='#878985',rim='#a7a9a7',sides='#666d6f'
 m.box(0,(top-.18)*.5,.015,.050,top+.18,.010,steel)
 for(const side of [-1,1]){
   m.box(side*.026,(top-.17)*.5,-.004,.006,top+.17,.047,sides)
   m.box(side*.032,(top-.17)*.5,-.025,.017,top+.17,.007,rim)
 }
 m.rod([0,-.115,0],[0,.039,0],.086,.074,'#897d74',14)
 m.rod([0,.039,0],[0,.041,0],.074,0,'#a39b92',14)
 // Spaced perforations. Recessed rather than coincident with the upright.
 for(let y=.118;y<bottom-.02;y+=.051)m.box(0,y,.020,.012,.015,.003,'#4d5351')
 function plate(center,slot,w,h,points){
   const full=points.map(([a,b])=>[a*w,center+b*h,.055])
   const back=full.map(([a,b])=>[a,b,.048])
   for(let j=0;j<full.length;j++){
     let k=(j+1)%full.length
     for(const [a,b] of [[0,0],points[j],points[k]]){
       m.pos.push(...m.point(w*a,center+h*b,.055))
       m.col.push(-29,(slot+.5+a*.93)/3,1-(.5-b*.93)/2)
     }
     m.tri([0,center,.048],back[k],back[j],'#898e8d')
     m.quad(full[j],back[j],back[k],full[k],rim)
   }
   for(const d of [-.34,.24]){
     const y=center+d*h
     m.box(0,y,.034,.078,.031,.028,sides)
     m.rod([0,y,.054],[0,y,.058],.012,.012,rim,10)
     m.rod([0,y,.058],[0,y,.062],.009,.007,steel,6)
     m.rod([0,y,.062],[0,y,.064],.007,0,rim,6)
     m.box(0,y,-.008,.014,.014,.058,steel)
   }
 }
 plate(upper,0,panelM,panelM,[[-.5,-.5],[.5,-.5],[.5,.105],[0,.5],[-.5,.105]])
 plate(foot,1,arrowWidthM,arrowHeightM,[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]])
}
export function postedSchool(x,z){
 return plan.posts.find(p=>p.point[0]===x&&p.point[1]===z)
}
