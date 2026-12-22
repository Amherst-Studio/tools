// Wildwood TOA09 PARKING 999, western and eastern planted heads and SWALK 7386.
// Carry all surveyed corners into the renderer. The 160 mm concrete, chamfer,
// joints and ramp profile are inferred construction details. No change to
// grades, car physics, poles or the road graph.
import assert from 'node:assert/strict'
import {height} from './graded-height.mjs'
import {plane} from './site-tools.mjs'
import {schoolFrame} from './school-sites.mjs'
import packet from '../src/wildwood-parking.json' with {type:'json'}

const mix=(a,b,t)=>a.map((x,k)=>x+t*(b[k]-x))
const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1])
const raised=([x,z,h])=>[x,height(x,z)+h,z]
const lip=.115,bevel=.106,width=.16
const landing=.104,edge=.016
// The southbound pavement descends ~40 cm over the 6 m link. Give the
// downhill end more ramp than the uphill side to soften that descent.
// Use the same interpolation fractions on both curb faces and the walk.
const profile=[[0,edge],[.25,landing],[.61,landing],[1,edge]]
function contours({world}){
 const {median,link,registration:{offsetUV:[du,dv]}}=packet
 assert.equal(median.id,999)
 assert.equal(link.id,7386)
 assert.equal(link.type,'BITUMINOUS')
 const ring=median.ring
 assert.deepEqual(ring[0],ring.at(-1))
 assert.deepEqual([113,112,1,0,113].map(i=>ring[i]),link.ring)
 const points=ring.map(([u,v])=>world(u+du,v+dv))
 return {west:points.slice(1,113),east:points.slice(113)}
}
// The school campus mesh accepts the blue concrete marker. Keep the curb
// inside the planting footprint, including the two turns at each cut.
function outline(m,points,west){
 const n=points.length
 const normals=points.map(([x,z],i)=>{
  const b=points[(i+1)%n],d=distance([x,z],b)
  assert(d>.02)
  return [(b[1]-z)/d,(x-b[0])/d]
 })
 const corners=points.map(([x,z],i)=>{
  const a=normals[(i+n-1)%n],b=normals[i],q=1+a[0]*b[0]+a[1]*b[1]
  assert(q>.18,'Review sharp Wildwood curb miter')
  const at=w=>[x+w*(a[0]+b[0])/q,z+w*(a[1]+b[1])/q]
  // The first east nose tangent is 233 mm long. Ease the inside of
  // that single acute return so its miters cannot reverse or overlap.
  const nose=!west&&(i===6||i===7)
  return [at(0),at(.014),at(nose?.142:width)]
 })
 function surface(poly,color){
  // Clip every horizontal and bevel surface to the actual grading lattice.
  plane(poly,p=>{
   for(let i=2;i<p.length;i++){
    const a=p[0],b=p[i-1],c=p[i]
    const det=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    if(Math.abs(det)<1e-9)continue
    assert(det<0,'Inverted Wildwood curb cap')
    m.tri(raised(a),raised(b),raised(c),color)
   }
  })
 }
 function wall(a,b,low,high,top,color){
  // Split both edges at each terrain triangle seam. This also keeps the
  // curb against the low edge of the walk without a coplanar skirt.
  const cuts=[0,1]
  for(const [s,t]of [[a[0],b[0]],[a[1],b[1]],[a[0]+a[1],b[0]+b[1]]]){
   for(let k=Math.ceil(Math.min(s,t)/3)*3;k<Math.max(s,t);k+=3)cuts.push((k-s)/(t-s))
  }
  cuts.sort((a,b)=>a-b)
  const at=f=>{
   const p=mix(a,b,f)
   return [raised([...p,low+f*(high-low)]),raised([...p,top])]
  }
  for(let j=1;j<cuts.length;j++){
   if(cuts[j]-cuts[j-1]<1e-6)continue
   const [p,q]=at(cuts[j-1]),[r,s]=at(cuts[j])
   m.quad(p,r,s,q,color)
  }
 }
 let station=0
 for(let i=0;i<n;i++){
  const j=(i+1)%n,start=corners[i],end=corners[j],length=distance(points[i],points[j])
  // Each closing edge follows one LONG side of the walk. The two short
  // ends never receive a curb, including on the skew northern approach.
  const ramps=west?profile.map(([t,h])=>[1-t,h]).reverse():profile
  const link=j===0
  const cut=[0,1]
  if(link)cut.push(ramps[1][0],ramps[2][0])
  // A narrow tooled joint sits within the same face, with no paint layer.
  for(let s=Math.ceil((station+.032)/2.1)*2.1;s<station+length-.032;s+=2.1){
   const t=s-station
   if(cut.some(q=>Math.abs(q*length-t)<.032))continue
   cut.push((t-.005)/length,(t+.005)/length)
  }
  cut.sort((a,b)=>a-b)
  const foot=t=>{
   if(!link)return -.028
   const k=t<=ramps[1][0]?0:t<=ramps[2][0]?1:2
   const [u,a]=ramps[k],[v,b]=ramps[k+1]
   return a+(b-a)*(t-u)/(v-u)
  }
  for(let k=1;k<cut.length;k++){
   const s=cut[k-1],t=cut[k]
   const joint=(t-s)*length<.011
   const concrete=joint?'#827d73':'#0000ff'
   const [a,b,c]=start.map((v,j)=>mix(v,end[j],s))
   const [d,e,f]=start.map((v,j)=>mix(v,end[j],t))
   surface([[...a,bevel],[...d,bevel],[...e,lip],[...b,lip]],concrete)
   surface([[...b,lip],[...e,lip],[...f,lip],[...c,lip]],concrete)
   wall(a,d,foot(s),foot(t),bevel,concrete)
   wall(f,c,-.028,-.028,lip,joint?'#776f63':'#988e7e')
  }
  station+=length
 }
}
export function buildWildwoodIsland(m,frame=schoolFrame('wild')){
 const {west,east}=contours(frame)
 m.frame()
 outline(m,west,true)
 outline(m,east,false)
 return m
}
// Dedicated world surface, not a campus swatch. -32 selects CommonBitumen
// and contributes each triangle to the pedestrian floor in Neighborhood.
export function wildwoodLink(m,frame=schoolFrame('wild')){
 const {west,east}=contours(frame)
 const pair=([t,h])=>[[...mix(west[0],west.at(-1),t),h],[...mix(east.at(-1),east[0],t),h]]
 let area=0
 for(let k=1;k<profile.length;k++){
  const [a,b]=pair(profile[k-1]),[c,d]=pair(profile[k])
  // Interpolate the small skew from the survey as two explicit triangles.
  for(const tri of [[a,c,d],[a,d,b]])plane(tri,p=>{
   for(let i=2;i<p.length;i++){
    const A=p[0],B=p[i-1],C=p[i]
    const det=(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0])
    if(Math.abs(det)<1e-8)continue
    assert(det<0,'Inverted Wildwood walk surface')
    area-=det/2
    for(const q of [A,B,C]){
     const [x,y,z]=raised(q)
     assert(x>99&&x<106&&z>252&&z<260,'Review SWALK 7386 owner cell')
     m.pos.push(x,y,z)
     m.col.push(-32,(.8*x+.6*z)/4.75,(.8*z-.6*x)/4.75)
    }
   }
  })
 }
 assert(Math.abs(area-18.909259)<.00001,'Review SWALK 7386 area')
 return m
}
