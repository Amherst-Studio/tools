// Reviewed roadside end faces in the registered 2009 Amherst SWALK rings.
// Leave every original coordinate intact. Only fill the clearance strip
// between these ends and the rendered road. The taper is an interpretation,
// not inventoried paint, regulation, ramp construction or ADA certification.
import plan from '../src/lane-fronts.json' with {type:'json'}
import {clamp,inside} from '../src/geo.js'
import {curbGap} from './house-sites.mjs'

const ends=[
 [2071,36,37],[2071,41,42],[2618,57,58],[2158,4,5],[2617,7,10],
 [2445,56,57],[2446,12,13],
 // On the two measured corner arcs, the back of the granite already
 // meets the face. Drop the existing stones instead of covering them.
 [2086,5,11,1],[2464,7,16,2]
]
export const landings=ends.map(([fid,first,last,corner])=>{
 const r=plan.walks.find(([id])=>id===fid)[1],a=r[first],b=r[last]
 const len=Math.hypot(a[0]-b[0],a[1]-b[1]),u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
 const width=([x,z])=>{
    // Along the outward normal to the short end, intersect the same
    // variable-width registered centerline as the shoulder generator.
    let lo=0,hi=.92
    if(curbGap(x,z)<.19||curbGap(x-v*hi,z+u*hi)>-.02)
       throw Error('Review walk end '+fid+' '+first)
    for(let i=0;i<20;i++){
       const d=(lo+hi)/2
       if(curbGap(x-v*d,z+u*d)>-.012)lo=d
       else hi=d
    }
    return hi
 }
 if(corner!==undefined)return {fid,first,last,a,b,corner,len}
 const w=width(a),h=width(b),c=[b[0]-v*h,b[1]+u*h],d=[a[0]-v*w,a[1]+u*w]
 const path=[a,b,c,d],flat=path.flat()
 return {fid,first,last,a,b,c,d,len,w,h,path,flat}
})
export function droppedEdge(id,j){
 return landings.some(l=>l.fid===id&&j>=l.first&&j<l.last)
}
export function landingGap(x,z){
 let result=20
 for(const l of landings){
   if(!l.path||Math.abs(l.a[0]-x)>10||Math.abs(l.a[1]-z)>10)continue
   let ds=400
   for(let a=l.d,i=0;i<4;i++){
      const b=l.path[i],u=b[0]-a[0],v=b[1]-a[1],dx=x-a[0],dz=z-a[1]
      const f=clamp((u*dx+v*dz)/(u*u+v*v))
      ds=Math.min(ds,(dx-u*f)**2+(dz-v*f)**2)
      a=b
   }
   result=Math.min(result,(inside(x,z,l.flat)?-1:1)*Math.sqrt(ds))
 }
 return result
}
export function dropProfile(id,curve,length){
 const site=landings.find(l=>l.corner===id)
 if(!site)return null
 function station([x,z]){
   // Fit by distance along the measured curve, including the blend
   // towards the registered road edge near the end of a return.
   let best=1e6,t
   for(let i=0;i<=1000;i++){
     const [u,v]=curve(i*.001,.216),dist=Math.hypot(u-x,v-z)
     if(dist<best){best=dist;t=i*.001}
   }
   if(best>.06)throw Error('Review corner terminal '+site.fid)
   return t
 }
 const a=station(site.a),b=station(site.b)
 if(!(a<b))throw Error('Review curve direction '+id)
 return t=>{
    const f=clamp((length*Math.max(a-t,t-b)-.07)/1.16)
    return f*f*(3-2*f)
 }
}
