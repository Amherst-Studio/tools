// TOA09 4623 only. +v faces Cherry Lane. The rails, support layout and
// finishes are design choices. See REAR.md for the two lidar height bands.
import data from './rear.json' with {type:'json'}
const {x:X,base:Y,z:Z,yaw,plates,runs,rails,supports,split}=data
const c=Math.cos(yaw),s=Math.sin(yaw),world=([u,v])=>[X+c*u-s*v,Z+s*u+c*v]
const lerp=([u,v],[x,z],t)=>[u+(x-u)*t,v+(z-v)*t]
const edge=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const at=([u,v],h)=>[u,h,v]
export function rearSolids(){
 return rails.map(([a,b])=>[...world(lerp(a,b,.5)),edge(a,b)+.098,.098,
    yaw+Math.atan2(b[1]-a[1],b[0]-a[0]),[]])
}
const board=['#a68467','#9e795e','#ad8c6f','#a8856c','#a9805e','#9e7960']
const wood='#86654b',dark='#644a38',sun='#bb9876',post='#ad8868',trim='#997151'
function cut(p,limit,sign){
 const ring=[]
 for(let i=0;i<p.length;i++){
   const a=p[i],b=p[(i+1)%p.length],l=sign*(a[1]-limit),r=sign*(b[1]-limit)
   if(l>=0)ring.push(a)
   if(l*r<0)ring.push(lerp(a,b,l/(l-r)))
 }
 return ring
}
export function rear(m,detail=true){
 const home=()=>m.frame(X,Y,Z,yaw)
 const box=(a,b,h,thick,w,tint)=>{
   const [x,z]=world(lerp(a,b,.5))
   m.frame(x,Y,z,yaw+Math.atan2(b[1]-a[1],b[0]-a[0]))
   m.box(0,h,0,edge(a,b),thick,w,tint)
   home()
 }
 home()
 // Preserve the complete -30 WalkLift cap as the structural contact
 // surface. Six-millimetre timber veneers sit below the avatar sole offset.
 function cap({h,ring,faces},step,toeBase){
   for(const f of faces){
     const xy=f.map(i=>ring[i])
     if(!detail){m.tri(...xy.map(p=>at(p,h)),wood);continue}
     for(const [u,v] of xy){m.pos.push(...m.point(u,h,v));m.col.push(-30,u/2.41,v/2.41)}
     if(step){m.tri(...xy.map(p=>at(p,h+.006)),board[Math.abs(Math.round(h*127))%6]);continue}
     const v=xy.map(p=>p[1])
     for(let j=Math.floor(Math.min(...v)/.145);j<=Math.floor(Math.max(...v)/.145);j++){
       const q=cut(cut(xy,j*.145+.002,1),(j+1)*.145-.002,-1)
       for(let i=2;i<q.length;i++){
         const [a,b,c]=[q[0],q[i-1],q[i]]
         if(Math.abs((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]))<.000001)continue
         m.tri(at(a,h+.006),at(b,h+.006),at(c,h+.006),board[Math.abs(j)%6])
       }
     }
   }
   for(let j=0;j<ring.length;j++){
     const a=ring[j],b=ring[(j+1)%ring.length]
     const back=step&&Math.abs(a[0]-b[0])<.001
     const seam=!step&&Math.abs(a[0]-split)<.0001&&Math.abs(b[0]-split)<.0001
     if(seam&&h===plates[1].h)continue
     const bottom=toeBase??(seam?plates[1].h:back?h-.139:h-(step?.151:.227))
     m.quad(at(a,h),at(a,bottom),at(b,bottom),at(b,h),step?trim:wood)
   }
   if(!step)for(const f of faces)m.tri(...f.slice().reverse().map(i=>at(ring[i],h-.227)),dark)
 }
 for(const p of plates)cap(p,false)
 for(const {treads,centerV,toe,crest,peak,grade,rise} of runs){
   // Seat the first riser through both the live and distant ground.
   for(const t of treads)cap(t,true,t===treads[0]?grade-.88:undefined)
   // Follow the tread pitch, one riser lower than the landing. The
   // rectangular section stays 42 mm below the walking cap at each
   // uphill edge. Bury the low end inside the first riser and notch
   // the other end into the deck fascia, keeping both ends supported.
   const direction=Math.sign(crest-toe)
   const section=(u,v)=>{
     const y=grade-.042+(u-toe)*(peak-rise-grade)/(crest-toe)
     return [[u,y,v-.038],[u,y,v+.038],[u,y-.222,v+.038],[u,y-.222,v-.038]]
   }
   for(const side of [-1,1]){
     const v=centerV+side*.341
     const start=toe+direction*.012,end=crest+direction*.105
     const a=section(Math.min(start,end),v),b=section(Math.max(start,end),v)
     for(let i=0;i<4;i++){
       const j=(i+1)%4
       m.quad(a[i],a[j],b[j],b[i],dark)
     }
     m.quad(a[3],a[2],a[1],a[0],dark)
     m.quad(b[0],b[1],b[2],b[3],dark)
   }
 }
 for(const [u,v,grade] of supports){
   const top=(u<split?.83:.70)-.223,base=grade-.88
   m.box(u,(top+base)/2,v,.153,top-base,.153,dark)
   if(detail){
     // Preserve the top of the exposed concrete at +136.5 mm.
     // The inactive terrain falls away by up to 0.73 m under these feet.
     const cap=grade+.1365
     m.box(u,(cap+base)/2,v,.235,cap-base,.235,'#858078')
     m.box(u,top-.088,v,.19,.152,.193,wood)
   }
 }
 // Use shared corner posts, with real sloping guards on each outside stringer.
 const seen=new Set()
 for(const [a,b,ha,hb] of rails){
   const length=edge(a,b),n=Math.ceil(length/1.63)
   const h=t=>ha+(hb-ha)*t
   for(let j=0;j<=n;j++){
     const t=j/n,[u,v]=lerp(a,b,t),key=u.toFixed(3)+','+v.toFixed(3)
     if(seen.has(key))continue
     seen.add(key)
     m.box(u,h(t)+.397,v,.092,1.14,.092,post)
     if(detail)m.box(u,h(t)+.971,v,.116,.041,.116,sun)
   }
   if(ha===hb){
     box(a,b,ha+.929,.063,.098,sun)
     if(detail)box(a,b,ha+.134,.067,.052,wood)
   }else{
     for(const lift of [.929,.134])m.rod(at(a,ha+lift),at(b,hb+lift),lift>.5?.052:.031,lift>.5?.052:.031,lift>.5?sun:wood,6)
   }
   const k=n*Math.ceil(length/n/.145)
   for(let i=1;i<k;i++){
     if(i%(k/n)===0||(!detail&&i%3))continue
     const t=i/k,[u,v]=lerp(a,b,t)
     m.box(u,h(t)+.515,v,.033,.79,.033,trim)
   }
 }
 m.frame()
 return m
}
