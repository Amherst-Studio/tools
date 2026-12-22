// Approximate parking layout from the 2025 spring ortho. Paint geometry
// follows the same 3 m terrain triangles used by the driving surface.
import {Model} from '../src/models.js'
import {random,project} from '../src/geo.js'
import {plane} from './site-tools.mjs'
import {world,grade,A} from './hadley-frame.mjs'
import {height} from './graded-height.mjs'
const white='#e3dfcf',concrete='#0000ff',gold='#e4ba5d',blue='#4d8fc0',brown='#312c2b',grey='#8e8a84'
export function parking(region){
 const m=new Model(),instances=[],boxes=[],rng=random(149712)
 let stalls=0,standing=0
 function patch(p,col,h){
   m.frame()
   plane(p.map(([u,v])=>world(u,v)),cell=>{
      const points=cell.map(([x,z])=>[x,height(x,z)+h,z])
      for(let i=1;i+1<points.length;i++){
        const a=points[0],b=points[i],c=points[i+1]
        const cross=(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0])
        if(cross>1e-7)m.tri(a,c,b,col)
        if(cross< -1e-7)m.tri(a,b,c,col)
      }
   })
 }
 const pad=(l,t,r,b,c,h)=>patch([[l,t],[l,b],[r,b],[r,t]],c,h)
 function line(x,z,u,v,w=.115,col=white,h=.023){
   const f=w*.5/Math.hypot(u-x,v-z),dx=(z-v)*f,dz=(u-x)*f
   patch([[x+dx,z+dz],[u+dx,v+dz],[u-dx,v-dz],[x-dx,z-dz]],col,h)
 }
 function curb(x,z,u,v,h=.13){
   line(x,z,u,v,.18,concrete,h)
   const n=Math.ceil(Math.hypot(u-x,v-z)),a=(u-x)/n,b=(v-z)/n
   const end=(i,h)=>[...world(x+i*a,z+i*b),grade(x+i*a,z+i*b)+h]
   const pt=(i,h)=>{const [x,z,y]=end(i,h);return [x,y,z]}
   for(let i=0;i<n;i++)m.quad(pt(i,-.055),pt(i,h),pt(i+1,h),pt(i+1,-.055),'#9b927e')
 }
 function walk(l,t,r,b,step=2.32){
   pad(l,t,r,b,concrete,.098)
   for(let j=l+step;j<r;j+=step)line(j,t,j,b,.026,'#948d7d',.105)
   for(let j=t+step;j<b;j+=step)line(l,j,r,j,.025,'#948d7d',.105)
   curb(l,t,r,t)
 }
 walk(-185,12.4,-130,18.4);walk(-130,21.9,-94,28.78)
 walk(-94,18.78,-81.1,24.66);walk(-81.1,-5.9,-54,-1.91)
 walk(-54,-8.95,-38.5,-6.47);walk(-38.5,-5.9,-20,-2.12)
 walk(-20,11.16,5.26,17.92);walk(5.26,-4.91,53.54,-.58)
 walk(53.54,14.78,72.05,19.97);walk(72.05,10.7,81.6,16.05)
 walk(81.6,7.64,87.73,13.85);walk(87.73,5.97,109.14,12.05)
 walk(109.14,8.57,147,13.55);walk(147,11.9,166.9,16.5);walk(166.9,13.8,186.9,18.2)
 walk(-10.56,-142.5,-6.1,-108.04);walk(-5.67,-109.91,-2.68,-101.84)
 function place(u,v){
   const [x,z]=world(u,v)
   m.frame(x,height(x,z),z,A)
   return [x,z]
 }
 function pole(u,v,d=11.9){
   const [x,z]=place(u,v)
   boxes.push([x,z,.58,.58,A,[]])
   m.rod([0,-.11,0],[0,.78,0],.34,.3,grey,10)
   m.box(0,.78,0,.49,.084,.49,brown)
   m.box(0,d/2+.37,0,.164,d-.48,.164,brown)
   for(let a of [0,Math.PI*.5,Math.PI,Math.PI*1.5]){
     m.frame(x,height(x,z),z,A+a)
     m.box(.315,d,0,.54,.103,.11,brown)
     m.box(.72,d,0,.62,.184,.41,brown)
     m.box(.72,d-.094,0,.54,.05,.37,'#f1e5c8')
   }
 }
 // Front drive crossing and red concrete spheres at the eastern entrance.
 walk(90.1,-110,94.6,-6.4,3.3)
 curb(90.1,-6.4,90.1,-110);curb(94.6,-110,94.6,-6.4)
 for(let i=0;i<9;i++)line(90.04+i*.94,-6.28,90.04+i*.94,5.9,.47,white,.027)
 for(let u of [88.3,90.56,92.82,95.08,97.34,99.6,101.86,104.12,106.38,108.64]){
   const [x,z]=place(u,6.91)
   m.ball(0,.503,0,.412,.412,.412,'#c32021',true)
   boxes.push([x,z,.73,.73,A,[]])
 }
 for(let [u,v]of [[-47,-9.07],[-88,18.6],[63,14.63],[28,-5.19]]){
   for(let i=-2;i<=2;i++)line(u+i*.84,v,u+i*.84,v-(v>0?10:8),.39,white,.026)
 }
 // Narrow planting strip dividing entering and exiting traffic at Route 9.
 // Rounded returns and exposed curb faces follow the grade, even when wet.
 const cap=[]
 for(let k=0;k<=12;k++)cap.push([193.09-1.02*Math.cos(k*Math.PI/12),-174.2-1.02*Math.sin(k*Math.PI/12)])
 for(let k=0;k<=12;k++)cap.push([193.09+1.02*Math.cos(k*Math.PI/12),-132.28+1.02*Math.sin(k*Math.PI/12)])
 patch(cap,'#7e7147',.114)
 for(let i=0;i<cap.length;i++)curb(...cap[i],...cap[(i+1)%cap.length],.153)
 for(let j=0;j<12;j++){
    const [x,z]=world(193.09,-133.8-j*3.5)
    instances.push([10+j%3,x,height(x,z)-.096,z,j*2.08,.145,.059+j%4*.009,.158])
 }
 // West, central, east and rear parking aisles, in site coordinates.
 // The road clearance test below also excludes mapped service roads.
 const rows=[
   [-176,-66,-6,.035],[-156.8,-84,-6,.039],[-136.4,-87,-6,.031],[-116.8,-87,-6,.046],
   [-97.1,-87,-17,.075],[-78.9,-87,-17,.076],[-57.5,-87,-17,.18],[-37.6,-87,-17,.14],
   [-17.35,-87,-17,.081],[5.38,-86,-20,.069,2.31],[26.1,-86,-17,.084],[46.2,-86,-17,.106],
   [69.1,-84,-17,.116,2.3],[92.35,-106,-8,.34,2.6],[116.16,-106,-8,.259],[135.49,-106,-8,.131],
   [155.1,-106,-8,.087],[174.46,-106,-8,.062],[193.6,-106,-8,.042],[212.6,-106,-8,.02],[231.8,-105,-13,.016],
   [-122,131,172,.061],[-102,129,182,.12],[-82,126,212,.134],[-63.3,166,219,.095],
   [101.4,150,219,.088],[120.9,150,219,.066],[141.1,143,219,.018],[161,137,216,.013],[180,132,211,.012],
   [-65.9,-142,-114,.21],[-55.2,-142,-114,.26]
 ]
 const poles=[[-156.8,-46],[-97.1,-55],[-57.5,-42],[-17.35,-55],[26.1,-41],[69.1,-63],[92.35,-28],[92.35,-84],[135.49,-48],[174.46,-78],[174.46,-27],[212.6,-60],[-102,149],[-82,192],[101.4,166],[141.1,196],[180,161],[-65.9,-129]]
 const clear=[[-10,-72],[-15,-72],[-163,-19],[-53,-38],[22,-35],[103,-22],[85,-46],[10,-89]]
 for(const [u,top,bottom,density,gap=0]of rows){
    const n=Math.round((bottom-top)/2.75),pitch=(bottom-top)/n
    const accessible=top<0&&bottom> -30&&u>=-80&&u<143
    if(!gap)line(u,top,u,bottom,.112)
    for(const side of [-1,1]){
       const start=u+side*gap,end=start+side*5.32
       if(gap)line(start,top,start,bottom,.124)
       for(let j=0;j<=n;j++){
          const z=top+pitch*j
          const reserved=accessible&&j>=n-3
          line(start+side*.065,z,end,z,reserved?.136:.113,reserved?blue:white)
          if(j===n)continue
          stalls++
          if(reserved&&j===n-2){
             for(let i=0;i<5;i++)line(start+side*(i+.04),z+.09,start+side*(i+1.05),z+pitch-.09,.098,blue)
             continue
          }
          const chance=rng(),x=start+side*(2.66+(rng()-.5)*.26),v=z+pitch*.5+(rng()-.5)*.17
          if(chance>=density*(j>n*.5?1.32:.84)||clear.some(([a,b])=>Math.hypot(x-a,v-b)<6))continue
          const [east,south]=world(x,v),cell=region.local(east,south)
          const occupied=cell.lines.some(l=>l.t>=0&&project(east,south,l.a,l.b).d<6.55)
          // Pull back from the service drive without changing the choice
          // of vehicles or their locations elsewhere in the lot.
          if(poles.some(([a,b])=>Math.abs(x-a)<3.11&&Math.abs(v-b)<1.66))continue
          const a=A+side*Math.PI*(rng()>.24?.5:-.5)+(rng()-.5)*.058,size=.89+rng()*.096
          const car=[44+Math.floor(rng()*6),east,height(east,south)+.012,south,a,size,1+rng()*.05,size]
          if(occupied)continue
          instances.push(car)
          standing++
       }
    }
 }
 for(const [u,v]of poles)pole(u,v)
 // Raised planting islands. Retain gaps along the central approaches.
 for(let [u,v,d]of [[5.38,-84,64],[69.1,-83,65],[155.1,-111,4],[174.46,-111,4],[193.6,-111,4],[212.6,-111,4]]){
    pad(u-2.1,v,u+2.1,v+d,'#786440',.073)
    curb(u-2.11,v,u-2.11,v+d);curb(u+2.11,v+d,u+2.11,v)
    for(let z=v+2;z<v+d;z+=14){
       if(poles.some(([a,b])=>Math.hypot(u-a,z-b)<7))continue
       const [x,t]=place(u,z)
       instances.push([11+Math.floor(rng()*4),x,grade(u,z),t,rng()*6.28,.48,.54+rng()*.16,.48])
    }
 }
 for(let u of [-118,-113,-108,-103,-98,56,70,76,83,112,117,122,127]){
    const z=u<0?16:u<77?10:6.5
    pad(u-2.31,z-1,u+2.31,z+1,'#635340',.063)
    for(let j=-2;j<=2;j++){
        const [x,t]=world(u+j*.81,z+(rng()-.5)*.46)
        instances.push([10+Math.floor(rng()*3),x,height(x,t)-.12,t,rng()*6.28,.2+rng()*.065,.083+rng()*.055,.21])
    }
 }
 console.log({stalls,standing,lamps:poles.length,parkingTriangles:m.pos.length/9})
 return {m,boxes,instances}
}
