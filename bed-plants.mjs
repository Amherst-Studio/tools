// Shared botanical kit. Seed per lot so changing one yard leaves the rest intact.
import {height} from './graded-height.mjs'
export function plantingKit(rnd,leaves=19,stems=9){
const tau=Math.PI*2
function hosta(m,x,z,r,sun){
 const y=height(x,z)
 m.frame(x,y-.06,z,rnd()*tau)
 // Fan out each leaf along its own raised central vein.
 for(let i=0;i<leaves;i++){
  const a=i*2.399963,c=Math.cos(a),s=Math.sin(a),len=r*(.36+rnd()*.64)
  const rise=r*(.76+rnd()*.35)-len*.46+.12
  const leaf=(k,d,v)=>[c*k*len-s*v*r,d*rise,s*k*len+c*v*r]
  const stem=leaf(0,0,0),knee=leaf(.45,1,0),tip=leaf(1,.57,0)
  const shades=sun?['#66772e','#75823b','#99a34b','#677735']:['#485e36','#596f43','#6b7b40','#465633']
  for(let side of [-1,1]){
    const left=leaf(.33,.81,side*.12),flare=leaf(.7,.68,side*.15)
    const tint=shades[(i+(side>0?1:0))%4]
    m.tri(stem,knee,left,tint);m.tri(left,knee,flare,tint);m.tri(tip,flare,knee,tint)
  }
 }
}
function hydrangea(m,x,z,r,shade){
 const c=['#b47b51','#a25b3f','#cba56a','#b98877','#a99562']
 for(let j=0;j<stems;j++){
   const a=2.4*j,k=Math.sqrt(j/stems)*r,x0=x+Math.sin(a)*k,z0=z+Math.cos(a)*k
   m.frame(x0,height(x0,z0)-.042,z0,a)
   const h=.38+r*.83+.13*rnd()-.27*k
   m.rod([0,-.04,0],[0,h,0],.013,.008,'#63543a',4)
   for(let i=0;i<9;i++){
     const t=i*2.4,l=.14+.07*rnd(),u=Math.sin(t)*l,v=Math.cos(t)*l,y=(.26+i*.067)*h
     const a=[0,y,0],b=[u,y+.083,v],tip=[u*1.54,y+.061,v*1.54]
     for(let j of [-1,1]){
        const d=[u*.9-j*v*.38,y+.019,v*.9+j*u*.38]
        const tint=['#5a6730','#657734','#9c7135','#674924','#735437'][(i+j+3)%5]
        m.tri(a,b,d,tint);m.tri(d,b,tip,tint)
     }
   }
   for(let i=0;i<21;i++){
     const t=i*2.4,f=Math.sqrt(i/21)
     const u=Math.sin(t)*.122*f,v=Math.cos(t)*.122*f,y=h+.162*(1-f)
     let col=c[(shade+(i%4===0?1:0))%5]
     m.tri([u-.042,y-.032,v-.01],[u+.05,y+.019,v+.009],[u+.003,y+.052,v-.044],col)
     m.tri([u-.01,y-.04,v-.051],[u+.026,y+.032,v+.04],[u-.031,y+.042,v+.014],col)
   }
 }
}
function edgeStone(m,x,z,yaw,w){
 const r=rnd(),h=.09+.045*r
 m.frame(x,height(x,z)-.033,z,yaw)
 const tint=['#897b6a','#8a8378','#706962','#9a8c7b'][Math.floor(r*4)]
 const face=(u,y,v)=>[u*w,y,v*.118]
 for(let side of [-1,1]){
   const a=face(-.5,-.09,side),b=face(.5,-.09,side),c=face(.49,h-.024,side),d=face(-.49,h-.024,side)
   m.quad(a,b,c,d,tint);m.quad(d,c,face(.43,h,side*.72),face(-.43,h,side*.72),tint)
   m.quad(face(.5*side,-.09,-1),face(.5*side,-.09,1),face(.49*side,h-.024,1),face(.49*side,h-.024,-1),tint)
   m.quad(face(.49*side,h-.024,-1),face(.49*side,h-.024,1),face(.43*side,h,.72),face(.43*side,h,-.72),tint)
 }
 m.quad(face(-.43,h,-.72),face(-.43,h,.72),face(.43,h,.72),face(.43,h,-.72),tint)
}
return {hosta,hydrangea,edgeStone}
}
