// The town edges delimit pavement. Grass between them is inferred, using
// school photographs only as references for appearance. Render it during
// ground composition, leaving C-CAP, grip and the occupancy bit intact.
import assert from 'node:assert/strict'
import outer from '../../src/wildwood-outer.json' with {type:'json'}
import {westRing} from './connector.mjs'
import survey from './walk-west.json' with {type:'json'}
import pad from './pad.json' with {type:'json'}

function distance(ring){
 const edges=ring.map(([x,y],i)=>{
  const [a,b]=ring[(i+1)%ring.length],dx=a-x,dy=b-y
  return {x,y,b,dx,dy,q:1/(dx*dx+dy*dy||1)}
 })
 return (u,v)=>{
   let inside=false,d=Infinity
   for(const {x,y,b,dx,dy,q} of edges){
     const s=u-x,t=v-y
     if((y>v)!==(b>v)&&s<dx*t/dy)inside=!inside
     const h=Math.max(0,Math.min(1,(s*dx+t*dy)*q))
     d=Math.min(d,(s-h*dx)**2+(t-h*dy)**2)
   }
   return (inside?1:-1)*Math.sqrt(d)
 }
}
export function westGround(frame,stamp){
 const [du,dv]=outer.registration.offsetUV
 assert.deepEqual([frame.x,frame.z,frame.a],survey.axes.origin)
 assert.deepEqual(survey.offsetAlreadyApplied,[du,dv])
 assert(survey.registered&&pad.registered&&survey.id===7330&&outer.id===999)
 const green=distance(outer.ring.map(([u,v])=>[u+du,v+dv]))
 const service=distance(survey.context.find(x=>x.id===990).ring)
 const aisle=distance(survey.context.find(x=>x.layer==='ROAD'&&x.id===5).ring)
 const walk=distance(westRing())
 const slab=distance(pad.ring)
 const hall=distance(survey.context.find(x=>x.id===7397).ring)
 let samples=0
 for(let j=566;j<684;j++)for(let i=80;i<244;i++){
   const x=(i+.5)*.5,z=(j+.5)*.5
   const [u,v]=frame.local(x,z)
   if(u< -119||u>=-56||v< -26||v>=14.75)continue
   // Keep the end of the main entrance strip under the existing concrete,
   // and taper out on grass before the main wall and field paths.
   const w=walk(u,v),b=slab(u,v),s=service(u,v)
   const court=u>=-91.6&&u< -66.5&&v>=-11.5&&v<14.6
   const entrance=u>=-66.5&&u< -56&&v>=-10.8&&v<.8
   const lot=u>=-119&&u< -89&&v>=-2.5&&v<5.8
   if(!court&&!lot&&!entrance&&w< -3.5)continue
   // Position the asphalt to grass boundary from the public rings.
   // A short setback conceals the terrain edge beneath the 35 mm
   // raised pads instead of leaving black slivers outside the slab.
   const d=Math.max(aisle(u,v),green(u,v),s,w-.10,b-.10,hall(u,v)-.10)
   const g=2*Math.round(Math.max(4,Math.min(254,127.5-198*d))*.5)
   stamp(i,j,0,g,false)
   samples++
 }
 return samples
}
