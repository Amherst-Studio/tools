import {north,south,edge,spaces} from './main-plan.mjs'
import {height} from './graded-height.mjs'
import {stone} from './curbstone.mjs'
import {floor,meter} from './district-walk.mjs'
import {raised} from './site-tools.mjs'
import {clamp} from '../src/geo.js'
// Only replace the panels on Main. Leave both side streets on their
// own measured base lines and preserve each block's random sequence.
export function mainEdge(name,x,z,s){
 if(name!=='Main Street'||z<1565||z>1595)return false
 return x>(s<0?-307.2:-318)&&x< -158.6
}
const iron='#2f393a',zinc='#8b908c',white='#eeeae0',black='#21272b'
function rise(x,s){
 const ramps=s<0?[[-277.4,1.3],[-269.95,1.42],[-257.9,1.67],[-162.4,1.57]]:
  [[-296.12,4.44],[-257.86,1.62],[-162.55,1.68]]
 let h=1
 for(const [a,w]of ramps)h=Math.min(h,clamp((Math.abs(x-a)-w)/.89))
 return .026+.103*h
}
function depth(x,s){
 if(s<0){
    if(x< -283)return 3.66+clamp((-283-x)/23)*1.08
    if(x< -265)return 3.03
    return 2.36+clamp((-x-238)/21)*.45
 }
 if(x< -302)return 2.33
 if(x< -260)return 2.05
 return 2.38
}
function walk(m,a,b,s,id){
 m.frame()
 const h=rise(a,s),H=rise(b,s),v=edge(a,s),V=edge(b,s)
 const w=depth(a,s),W=depth(b,s),p=(x,z,d,y)=>[x,z+s*d,y]
 const face=(n,N,g,G,y,Y,k,K,slot)=>floor(m,[
   p(a,v,n,y),p(b,V,N,Y),p(b,V,G,K),p(a,v,g,k)
 ],slot)
 const y=.135,Y=.135
 face(.158,.158,w-.345,W-.345,h,H,y,Y,-6)
 face(w-.345,W-.345,w,W,y,Y,y,Y,-18)
 // Granite blocks turn with the curb. Front and top share an edge.
 const pt=(x,z,d,t)=>[x,height(x,z+s*d)+t,z+s*d]
 const l=pt(a,v,0,h),r=pt(b,V,0,H)
 stone(m,pt(a,v,0,-.048),pt(b,V,0,-.048),r,l,id,.015,.59,s===1)
 stone(m,l,r,pt(b,V,.16,H),pt(a,v,.16,h),id,.59,.959,s===1)
 const end=(d,lift)=>pt(a,v,d,lift)
 if(h>.1){
   m.quad(end(.177,h+.003),end(w-.35,.138),pt(a+.012,v,w-.35,.138),pt(a+.012,v,.177,h+.003), '#847e78')
 }
}
function post(m,x,z,t,side){
 m.frame(x,height(x,z)+.117,z,t)
 const r=(a,b,d,c=iron,n=9)=>m.rod(a,b,d,d,c,n)
 r([0,-.15,0],[0,.083,0],.19)
 m.rod([0,.061,0],[0,.836,0],.147,.098,iron,10)
 m.rod([0,.806,0],[0,6.54,0],.082,.057,iron,10)
 for(const h of [.136,.72,.82,4.33,6.15,6.51])r([0,h,0],[0,h+.052,0],h<1?.149:.091)
 const lamp=[0,6.18,-side*2.42]
 r([0,6.1,0],[0,6.27,-side*1.77],.046)
 r([0,6.27,-side*1.77],lamp,.046)
 r([0,5.23,0],[0,6.27,-side*1.77],.032)
 m.box(0,6.119,-side*2.34,.394,.136,.716,iron)
 m.box(0,6.041,-side*2.34,.311,.047,.594,'#dddaca')
 // Bracket-mounted cloth banners in the downtown palette.
 for(const y of [3.37,4.91])r([0,y,0],[.844,y,0],.022)
 m.box(.421,4.14,0,.688,1.48,.016,'#345c72')
 for(const y of [3.54,4.72])m.box(.421,y,0,.68,.028,.021,'#caac6e')
 const step=.688/11
 for(let i=0;i<11;i++){
    const h=.114+.377*Math.sin(Math.PI*i/10)
    m.box(.108+i*step,3.63+h/2,0,step*.88,h,.022,'#a7c2b6')
 }
}
function board(m,x,z){
 m.frame(x,height(x,z)+.121,z,-Math.PI/2-.1)
 m.rod([0,-.18,0],[0,2.946,0],.031,.031,zinc,9)
 m.box(0,2.59,.049,.795,.956,.035,'#cad1cc')
 m.box(0,2.59,.071,.761,.928,.014,black)
 m.box(0,2.59,.082,.731,.897,.012,white)
 for(const [i,label]of ['LEFT LANE','MUST','TURN LEFT'].entries())
   raised(m,label,0,2.806-.256*i,.049,i===1?.381:.649,.112,black,74)
}
function grate(m,x,s){
 const a=Math.atan2(edge(x+.32,s)-edge(x-.32,s),.64),z=edge(x,s)-s*.313
 m.frame(x,height(x,z)+.033,z,a)
 const g=(u,v,h)=>[u,h+height(x+u*Math.cos(a)-v*Math.sin(a),z+u*Math.sin(a)+v*Math.cos(a))-height(x,z),v]
 const quad=(w,h,l,r,y,color)=>m.quad(g(w,l,y),g(w,r,y),g(h,r,y),g(h,l,y),color)
 quad(-.452,.452,-.24,.24,.002,'#524f49')
 quad(-.41,.41,-.196,.196,.005,'#252524')
 for(let k=0;k<12;k++)quad(-.39+k*.067,-.366+k*.067,-.196,.196,.009,'#625f59')
 quad(-.414,.414,-.021,.021,.011,'#746a5b')
}
export function mainStreet(blocks){
 const at=(x,z)=>blocks.get(Math.floor(x/144)+','+Math.floor(z/144))
 for(const s of [-1,1]){
   const path=s<0?north:south
   for(let i=1;i<path.length;i++){
     const a=path[i-1][0],b=path[i][0]
     if(s<0&&(a< -307.3||a===-276.86)||s>0&&a===-298.8)continue
     const n=Math.ceil((b-a)/1.46)
     for(let j=0;j<n;j++){
        const x=a+(b-a)*j/n,u=a+(b-a)*(j+1)/n
        walk(at(x,edge(x,s)).mesh,x,u,s,i+j)
     }
   }
 }
 for(const {x,z,side,yaw,model,id}of spaces){
   if(model)at(x,z).instances.push([model,x,height(x,z)+.015,z,side*Math.PI/2+yaw,.916,1,.916])
   if([880,943,1008,905,1010,1102,1154,1187,1210,1244,1265,1308,1160,1196,1250,1268,1295].includes(id)){
      const u=x+.69,v=edge(u,side)+.626*side
      meter(at(u,v).mesh,u,v,yaw+(side>0?Math.PI:0))
   }
 }
 for(const [x,s]of [[-303.86,-1],[-247.63,-1],[-220.41,-1],[-191.07,-1],[-280.33,1],[-227.67,1],[-175.33,1]]){
   const z=edge(x,s)+s*.803
   post(at(x,z).mesh,x,z,-.065,s)
 }
 for(const [x,s] of [[-290,-1],[-254,-1],[-213,-1],[-168,-1],[-287,1],[-238,1],[-202,1],[-175,1]])grate(at(x,edge(x,s)).mesh,x,s)
 // Replant the verge trees outside the parking strip.
 for(const [x,s,id,size]of [[-312.49,-1,18,.91],[-295.15,-1,17,.81],[-266.05,-1,20,1.18],
  [-239.15,-1,17,1.32],[-216.72,-1,18,1.14],[-189.36,-1,16,1.23],
  [-285.6,1,20,.86],[-236.3,1,20,.87],[-198.64,1,19,.9],[-180.51,1,17,.92]]){
   const z=edge(x,s)+s*(s<0&&x> -267?3.83:.895)
   const {instances,mesh:m}=at(x,z)
   instances.push([id,x,height(x,z)-.04,z,Math.abs(x)%6.23,size*.69,size,size*.69])
   if(s<0&&x> -267)continue
   m.frame(x,height(x,z)+.146,z,-.067)
   m.box(0,-.026,0,1.19,.09,1.13,'#49413b')
   for(let j=0;j<15;j++)m.box((j-7)*.076,.023,0,.039,.026,1.11,iron)
   for(const f of [-1,1])m.box(0,.03,f*.54,1.2,.038,.061,iron)
 }
 board(at(-348.62,1581.27).mesh,-348.62,1581.27)
}
