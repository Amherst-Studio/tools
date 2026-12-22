// Campus Center is built into a bank. The coarse DEM follows the top of
// that bank across the service road. Locate the cut using the mapped
// centerlines and the nearest USGS ground returns on each entrance.
import {clamp,mix} from '../src/geo.js'
import survey from '../src/garage-survey.json' with {type:'json'}
import {baseHeight as height} from './graded-height.mjs'
import map from './map-native.mjs'
const roads=map.roads.filter(r=>r[1]>=0)
const {anchor:[X,Z],angle}=survey,c=Math.cos(angle),s=Math.sin(angle)
export const local=(x,z)=>[(x-X)*c+(z-Z)*s,(z-Z)*c-(x-X)*s]
export const world=(u,v)=>[X+u*c-v*s,Z+u*s+v*c]
export const deck=survey.deck.p50
const lane=id=>survey.lanes[id].stations.map(([x,z,q])=>[x,z,q.p50])
const lower=lane(888),turn=lane(2674),north=lane(919)
export const floor=lower.at(-1)[2],ramp=turn.at(-1)[2],entry=lane(2675)[0][2]
const tip=roads[5060][2]
if(tip.length!==4||tip[0]!==lower.at(-1)[0]||roads[888][0]!==survey.lanes[888].name)
 throw Error('Review campus garage survey')
const smooth=t=>(t=clamp(t),t*t*(3-2*t))
function section(x,z,rows){
 let y,d=Infinity
 for(let k=1;k<rows.length;k++){
   const [a,b,h]=rows[k-1],[i,j,q]=rows[k],u=i-a,v=j-b
   const t=clamp(((x-a)*u+(z-b)*v)/(u*u+v*v))
   const r=Math.hypot(x-a-t*u,z-b-t*v)
   if(r<d){d=r;y=mix(h,q,t)}
 }
 return [y,d]
}
export function garageGrade(verts){
 // Continue the last observed level beneath the covered end. Returns
 // above the cover measure the roof rather than the running surface.
 const path=[...lower,[...tip.slice(2),floor],[...world(-31,18.6),floor]]
 const secondary=[...lane(2671),...lane(2672).slice(1),turn.at(-1)]
 const curb=[...north,[...world(21,-42),-25.9]]
 let n=0
 for(let x=-1296;x<=-1155;x+=3)for(let z=-210;z<=-57;z+=3){
   const [u,v]=local(x,z),base=height(x,z)
   let y=base
   const [ground,off]=section(x,z,path)
   if(off<12){
     const strength=smooth((u+125)/29)*smooth((-u-26)/10)*smooth((10.4-off)/5.1)
     y=mix(y,ground,strength)
   }
   // Upper approaches feed separate openings in the north and west walls.
   if(v< -5&&v> -56&&u< -11){
     let [Y,d]=section(x,z,secondary)
     y=mix(y,Y,smooth((9.8-d)/5.2)*smooth((u+75)/21))
     const [top,across]=section(x,z,curb)
     const northFace=smooth((-v-20)/6)*smooth((u+49)/12)*smooth((-u-17)/6)
     y=mix(y,top,Math.max(smooth((10-across)/5)*smooth((u+97)/24)*smooth((-u-11)/15),northFace))
   }
   if(Math.abs(y-base)<.0005)continue
   verts.push(x/3+3600+(z/3+3100)*11000,Math.round(y*1000));n++
 }
 return n
}
