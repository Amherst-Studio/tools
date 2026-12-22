// 606229 sheet 18, rows 5/6. See ../crossing/WARNING.md for the shared
// E 107.6.5 cast-iron interpretation. Locations, joints and finish are
// estimates. RGB triangles only. The concrete remains the contact floor.
import {lips} from './landing.mjs'

const inch=.0254,depth=24*inch,pitch=2.3*inch,radius=1.25*inch/2
const lift=.003,relief=.2*inch
const ring=Array.from({length:6},(_,i)=>[Math.cos(i*Math.PI/3),Math.sin(i*Math.PI/3)])
const tones=['#8d8374','#8a8176','#908679','#8b8378','#90887f']
const det=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])

// Keep the scored edge bevels even at grade breaks. Clip each facet
// against the actual ramp mesh, interpolating the offset at its cuts.
function clip(path,a,b){
 if(!path.length)return path
 const out=[]
 let p=path.at(-1),u=det(a,b,p)
 for(const q of path){
   const v=det(a,b,q)
   if((u<0)!==(v<0))out.push(p.map((x,k)=>x+(q[k]-x)*u/(u-v)))
   if(v<=0)out.push(q)
   p=q;u=v
 }
 return out
}
export function appendStrongWarnings(m){
 const contact=[]
 for(let i=0;i<m.pos.length;i+=9){
   if(m.col[i]!==-6)continue
   const p=[0,3,6].map(k=>[m.pos[i+k],m.pos[i+k+2],m.pos[i+k+1]])
   if(p[0][0]<33||p[0][0]>62||p[0][1]<195||p[0][1]>213)continue
   const [a,b,c]=p,d=det(a,b,c)
   if(d< -1e-10)contact.push({a,b,c,d})
 }
 m.frame()
 for(const [id,[a,b]]of lips.entries()){
   const width=Math.hypot(b[0]-a[0],b[1]-a[1]),side=id?1:-1
   const u=(b[0]-a[0])/width,v=(b[1]-a[1])/width
   const span=(id?60:72)*inch,start=id?.055:.086,offset=id?0:-.19
   // The west skew narrows to the south. Shift the rectangle north
   // along the lip instead of extending over the asphalt branch.
   const n=Math.floor(span/pitch)
   function project(s,t,h){
      return [(a[0]+b[0])/2+u*(t+offset)+side*v*s,
              (a[1]+b[1])/2+v*(t+offset)-side*u*s,h]
   }
   function point(p){
      for(const {a,b,c,d} of contact){
         const i=det(a,p,c)/d,j=det(a,b,p)/d
         if(i>=-1e-8&&j>=-1e-8&&i+j<=1+1e-8)
            return [p[0],a[2]+i*(b[2]-a[2])+j*(c[2]-a[2])+p[2],p[1]]
      }
      throw Error('Warning plate outside Strong concrete '+p)
   }
   function face(a,b,c,color){
      const d=(b[0]-a[0])*(c[2]-a[2])-(c[0]-a[0])*(b[2]-a[2])
      if(d< -1e-11)m.tri(a,b,c,color)
      if(d>1e-11)m.tri(a,c,b,color)
   }
   function facet(q,color){
      for(const {a,b,c} of contact){
         const poly=clip(clip(clip(q,a,b),b,c),c,a).map(point)
         for(let i=2;i<poly.length;i++)face(poly[0],poly[i-1],poly[i],color)
      }
   }
   const seam=(id?4:5.5)*pitch,cuts=[-span/2,-seam,seam,span/2]
   for(let j=0;j<3;j++){
      const rect=(t,h)=>[project(start+t,cuts[j]+t,h),project(start+t,cuts[j+1]-t,h),
          project(start+depth-t,cuts[j+1]-t,h),project(start+depth-t,cuts[j]+t,h)]
      const top=rect(.0055,lift),rim=rect(0,.0003)
      facet(top,['#736e64','#766f65','#746e63'][j])
      for(let i=0;i<4;i++){
         const k=(i+1)%4
         facet([top[i],rim[i],rim[k],top[k]],'#514d47')
      }
   }
   // Castings meet the actual slope at every vertex, including where
   // a base spans two concrete triangles.
   for(let i=0;i<10;i++)for(let j=0;j<n;j++){
      const s=start+depth*.5+(i-4.5)*pitch,t=(j-(n-1)*.5)*pitch
      const around=(r,h)=>ring.map(([x,z])=>point(project(s+r*x,t+r*z,h)))
      const foot=around(radius,lift),top=around(radius*.55,lift+relief)
      const tint=tones[(i*19+j*41+i*j*13)%tones.length]
      for(let i=0;i<6;i++){
         const k=(i+1)%6
         face(foot[i],top[i],top[k],'#726b61')
         face(foot[i],top[k],foot[k],'#726b61')
      }
      for(let i=2;i<6;i++)face(top[0],top[i-1],top[i],tint)
   }
 }
 return m
}
