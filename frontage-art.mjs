// Cook the private paths into the cells under them. WalkLift looks up the
// tile beneath the player and a 7m margin, independent of a home's origin.
import green from '../src/valley-green.json' with {type:'json'}
import front from '../src/lane-fronts.json' with {type:'json'}
import {homeAt,curbGap} from './house-sites.mjs'
import {protectWalk} from './curb-margins.mjs'
import {onFrontage} from './frontage-surfaces.mjs'
import {sidewalk,mailSite} from './path-clearance.mjs'
import {random} from '../src/geo.js'
import {height} from './graded-height.mjs'
import {terrainPatch} from './hillside.mjs'
const mail=[],trees=[]
const streetLots=[...homeAt.values()].filter(h=>h.drive?.surveyed)
export const drivewayCars=green.cars.map(([,kind,x,z,a])=>[kind,x,height(x,z)+.012,z,a,1,1,1])
export function plantStreets(block){
 for(const h of streetLots){
   const walk=h.drive.surface.walk
   mail.push(h.world(...mailSite(h,curbGap)))
   for(const tri of walk.triangles){
      const x=(tri[0][0]+tri[1][0]+tri[2][0])/3,z=(tri[0][1]+tri[1][1]+tri[2][1])/3
      const m=block(x,z).mesh
      m.frame()
      terrainPatch(m,tri,.036,(mesh,pts)=>{
        const k=mesh.pos.length
        for(const [x,y,z] of pts){
           mesh.pos.push(x,y,z);mesh.col.push(-17,x/3.4,z/3.4)
        }
        protectWalk(mesh.pos,k)
      })
   }
 }
 for(const car of drivewayCars)block(car[1],car[3]).trees.push(car)
 for(const [id,x,z,h]of green.trees){
   const gap=curbGap(x,z)
   if(x<47||gap<1.87||gap>34||onFrontage(x,z,1.67)||sidewalk(x,z,1.68))continue
   if(mail.some(([a,b])=>Math.hypot(a-x,b-z)<2.83))continue
   if(front.hardware.some(([,,a,b])=>Math.hypot(a-x,b-z)<3.26))continue
   if(!id&&(gap>27||gap<3.35||trees.some(([a,b])=>Math.hypot(x-a,z-b)<8.4)))continue
   // Leave a view from the curb to the front steps. Retain measured
   // trunk positions even when a crown projects above the front lawn.
   if(!id&&streetLots.some(q=>{
      if(Math.abs(q.x-x)>48||Math.abs(q.z-z)>48)return false
      const [u,v]=q.local(x,z)
      return v>0&&v<q.nearLocal[1]+2&&Math.abs(u)<5.5
   }))continue
   const r=random(id||Math.round(x*1171-z*23411)),tall=h>14
   const evergreen=gap>8&&tall&&r()<.12
   const kind=evergreen?15+Math.floor(r()*3):gap<8?9+Math.floor(r()*6):Math.floor(r()*15)
   const width=Math.min(.5+gap*.062,.23+h*.05,1.43)*(.86+r()*.28)
   block(x,z).trees.push([6+kind,x,height(x,z)-.13,z,r()*6.28,width,1,width,h])
   trees.push([x,z,id])
 }
 console.log('Residential survey',trees.length,'trees including',trees.filter(q=>q[2]).length,'recorded positions,',drivewayCars.length,'parked vehicles')
}
