import {detachedGarden} from './field/east/garden.mjs'
// Ground-level planting around the loop. Keep the tree survey separate
// from the inferred crown catalogue to preserve all existing assignments.
import records from '../src/orchard-records.json' with {type:'json'}
import {height} from './graded-height.mjs'
import {random,clamp} from '../src/geo.js'
import {plantingKit} from './bed-plants.mjs'
import {curbGap} from './house-sites.mjs'
import {sidewalk} from './path-clearance.mjs'
import {driveGap} from './frontage-surfaces.mjs'
import {court} from './orchard-court.mjs'

export function yardKit(m,sites,lots,stamp){
 const rnd=random(97020),{hosta,hydrangea,edgeStone}=plantingKit(rnd,11,4)
 const homes=Array.from(sites.values(),detachedGarden)
 const clear=(x,z,d)=>!sidewalk(x,z,d)&&homes.every(h=>{
   if(Math.abs(x-h.x)>48||Math.abs(z-h.z)>49)return true
   const lot=h.drive.surface
   return driveGap(lot,x,z)>d&&(!lot.walk||driveGap(lot.walk,x,z)>d)
 })
 court(m,lots,stamp)
 // Keep only trunks supported by both the survey and a clear patch of
 // ground. 7331 is behind the current edge of the mapped carriageway.
 for(const [id,kind] of [[7320,3],[7322,10],[7327,8],[7334,5],[7977,0]]){
   const [x,z]=records.TREE[id][1][0],[h,samples]=records.crowns[id]
   if(samples<70||h<4||curbGap(x,z)<.74||!clear(x,z,.56))throw Error('Tree conflict '+id)
   lots.trees.push([id,x,z,h,kind])
   const radius=Math.min(1.13,.63+.066*h,curbGap(x,z)-.27)
   stamp([[x,z],[x+.09,z]],radius*1.6,246,234,117,radius*.44)
   m.frame()
   // Exposed, tapering roots. End each branch on the terrain triangle.
   for(let k=0;k<9;k++){
      const a=k*2.4+rnd()*.41
      const f=(d,t)=>[x+Math.cos(a+t)*d,z+Math.sin(a+t)*d]
      const p=(d,y,t)=>{let [a,b]=f(d,t);return [a,height(a,b)+y,b]}
      const root=Math.min(1,h*.085),w=.045+root*(.021+.012*Math.sin(2*a))
      let reach=radius*(.55+rnd()*.39)*root
      while(reach>.26&&!clear(...f(reach,-.09),.08))reach-=.07
      const joint=p(reach*.47,.001+w*.21,.08)
      m.rod(p(.036,.085+root*.075,0),joint,w,w*.59,'#514031',7)
      m.rod(joint,p(reach,-.025,-.09),w*.58,.009,'#493b2c',6)
   }
   // Accumulate leaves in windrows and under the tree crown.
   for(let k=0;k<148;k++){
      const a=rnd()*6.283,d=radius*(.26+3.04*rnd()**2)
      const u=x+Math.sin(a)*d,v=z+Math.cos(a)*d
      if(curbGap(u,v)<.4||!clear(u,v,.1))continue
      const y=height(u,v)+.012
      m.frame(u,y,v,rnd()*6.28)
      const w=.026+rnd()*.045
      const hue=['#81492c','#bb6e35','#ae7432','#8d632b','#c89749'][k%5]
      m.tri([-w,.006,0],[0,.014,w],[w,.009,0],hue)
      m.tri([w,.009,0],[0,0,-w*1.39],[-w,.006,0],hue)
   }
 }
 // Four recorded stone borders. The two at the home driveway and the
 // long bank behind the gallery are already hand-fitted in door-yard.
 for(const id of [1294,1988,1989,1991]){
    const points=records.WALL[id][1]
    let length=0
    for(let i=1;i<points.length;i++){
       const [a,b]=points[i-1],[u,v]=points[i]
       const d=Math.hypot(u-a,v-b),n=Math.ceil(d/.57),angle=Math.atan2(v-b,u-a)
       for(let j=0;j<n;j++){
         const t=(j+.5)/n,x=a+(u-a)*t,z=b+(v-b)*t
         if(!clear(x,z,.11))continue
         const size=d/n
         m.frame(x,height(x,z),z,angle)
         for(let r=0;r<3;r++){
           const color=['#89786b','#917f72','#837566','#766c60','#9a8775'][Math.floor(rnd()*5)]
           m.box(0,r*.125-.032,.02*(rnd()-.5),size-.014,.121,.263+rnd()*.043,color)
         }
         m.box(0,.303,0,size-.009,.054,.318,'#baa894')
         length+=size
       }
    }
    if(length>0)stamp(points,.188,182,112,26,.39)
    lots.walls.push([id,+length.toFixed(2)])
 }
 // Irregular perennials at the mailbox and the outsides of front beds.
 // Use the baked walk and flared garage openings as exclusion polygons.
 for(const h of homes){
   const [x,z]=h.world(...h.drive.mail),t=h.yaw
   if(h.x!==662){
     let count=0
     for(let j=0;j<9;j++){
        const a=t+j*2.4,d=.327+.067*j
        const u=x+d*Math.cos(a),v=z+d*Math.sin(a)
        if(curbGap(u,v)<.92||!clear(u,v,.46))continue
        hosta(m,u,v,.17+.095*rnd(),j%3)
        stamp([[x,z],[u,v]],.48,216,244,22,.46)
        count++
        if(count>=4)break
     }
   }
   const [l,,r,b]=h.parts[0]
   for(const s of [-1,1]){
      const p=s<0?l+.71:r-.71
      const bed=[]
      for(let k=0;k<7;k++){
         const u=p-s*(k*.402),v=b+1.12+.47*Math.sin(k*.52)+rnd()*.1
         const [a,c]=h.world(u,v)
         if(!clear(a,c,.653)||h.parts.some(([L,T,R,B])=>u>L-.51&&u<R+.51&&v>T-.51&&v<B+.51))continue
         if(h.x===662&&u>-.51&&u<4.71)continue
         bed.push([a,c])
         if(k%4===0)hydrangea(m,a,c,.396+rnd()*.11,h.id%5)
         else hosta(m,a,c,.214+rnd()*.132,k%3)
         if(h.id%3===1)edgeStone(m,...h.world(u,v+.39),t,.397)
      }
      if(bed.length>=2)stamp(bed,1.23,242,245,92,.357)
   }
 }
}

// Bake a soft occlusion field, alternating cuts per lawn and crown edges
// into the existing 25 cm map. No new textures or additional render passes.
export function lawnFinish(bytes,sites,lots,orchard,plants){
 const w=864,h=768
 const shade=new Float32Array(w*h),turf=new Float32Array(w*h),weight=new Float32Array(w*h)
 function window(x,z,r,callback){
   const a=4*(x-552)-.5,b=4*(z+1176)-.5,d=r*4
   for(let j=Math.max(0,Math.floor(b-d));j<=Math.min(h-1,b+d);j++)
    for(let i=Math.max(0,Math.floor(a-d));i<=Math.min(w-1,a+d);i++)
      callback(j*w+i,(i-a)/4,(j-b)/4)
 }
 for(const h of sites.values()){
   const mowing=detachedGarden(h).yaw, c=Math.cos(mowing),s=Math.sin(mowing)
   const offset=[-.029,.063,-.038,-.078,.08,.023,-.062,.03,-.053][h.id-80]
   const axis=h.id%2?.39:-.18
   window(h.x,h.z,45,(i,x,z)=>{
      const u=x*c+z*s,v=z*c-x*s
      const d=Math.hypot(u*.89,Math.max(Math.abs(v-6)-6,0))
      if(d>=33)return
      const a=(1-d/33)**2
      const line=Math.cos((u+v*axis+.09*Math.sin(v*.25)+.078*Math.sin(u*.83))*(2.53+.14*(h.id%4)))
      turf[i]+=a*(offset+Math.tanh(1.7*line)*.065)
      weight[i]+=a
      const [su,sv]=h.townStructure===4571?h.local(h.x+x,h.z+z):[u,v]
      for(let [l,t,r,b] of h.parts){
         const k=Math.hypot(Math.max(l-su,0,su-r),Math.max(t-sv,0,sv-b))
         if(k<4.5)shade[i]=Math.max(shade[i],.708*Math.exp(-k*.83))
      }
   })
 }
 function shadow(x,z,r,amt){
   window(x,z,r,(k,u,v)=>{
      const fall=clamp(1-(u*u+v*v)/(r*r))
      shade[k]=1-(1-shade[k])*(1-amt*fall*fall)
   })
 }
 for(let [x,z,r]of orchard.concat(lots.trees.map(row=>row.slice(1,4)))){
   shadow(x,z,Math.min(9,r*.42+1.76),.327)
   shadow(x,z,1.78,.517)
 }
 for(let [,x,,z,,a,b]of plants)shadow(x,z,.91+4.8*a,b<.14?.33:.562)
 for(let [x,z,r,d]of lots.floors)shadow(x,z,Math.hypot(r,d)+.91,.528)
 for(let i=0;i<shade.length;i++){
    const q=4*i
    bytes[q]=Math.max(bytes[q],Math.round(255*shade[i]))
    const light=turf[i]/Math.max(.041,weight[i])
    bytes[q+3]=Math.round(255*clamp(.5+light*2.76))
 }
}
