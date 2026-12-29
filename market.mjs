// Amity, Pleasant and Main. The curb and building lines are independent
// so the width can change through a landing or around a building corner.
import {height} from './graded-height.mjs'
import {stone} from './curbstone.mjs'
import {floor} from './district-walk.mjs'
import {inside} from '../src/geo.js'
import {pairs,crossings} from './market-plan.mjs'

export function marketEdge(name,x,z,side){
 return name==='North Pleasant Street'&&z>1535&&z<1594||
   name==='South Pleasant Street'&&z<1618&&(side===-1||z<1605)||
   name==='Amity Street'&&x> -429.8||
   name==='Main Street'&&x< -388.25&&x> -399
}
// The road flares away from the through lanes. Extend its aggregate
// under the kerbs, preserving the fourth (land cover) channel.
const flares=[
 [-411,1544,-407,1544,-405.9,1595,-412,1589,-418,1581,-430,1580,-430,1565.9,-415,1565.92,-411,1561.9],
 [-397,1577,-392,1577,-389.2,1584.2,-382,1586,-378.5,1585.8,-374.7,1583.9,
  -371.8,1583.5,-347.7,1582.1,-307.3,1575.64,-307.3,1581.3,-342,1587,-358,1590,-397,1591],
 [-399,1596,-384,1596,-384,1603,-389,1605.1,-390,1612,-399,1612]
]
export function pavement(x,z){
 return x>=-430&&x< -307&&z>=1544&&z<=1612&&flares.some(p=>inside(x,z,p))
}
export function flaredSurface(key,pixels){
 if(key!=='-3,10'&&key!=='-3,11')return
 const north=key==='-3,10'?1440:1584
 for(let i=0;i<288*288;i++)
   if(pavement(-432+(i%288+.5)/2,north+(Math.floor(i/288)+.5)/2))pixels.set([89,86,101],4*i)
}
// Each station records curb x,z, rear x,z and the optional ramp lip.
const corners=[
 [
  [-391.83,1534.63,-389.65,1534.63],[-391.44,1543,-389.55,1543],
  [-391.05,1556.57,-389.3,1556.57],[-391.94,1558.85,-389.28,1558.85],[-393.11,1560.41,-389.24,1560.41,.027],
  [-393.01,1563.13,-387.67,1563.13,.027],[-392.96,1564.43,-387.53,1564.43],
  [-392.9,1565.56,-387.5,1565.56],[-392.84,1566.25,-390.38,1566.25],
  [-392.61,1574.28,-389.91,1574.28],[-392.22,1581.15,-389.53,1581.15],
  [-391.88,1582.91,-389.48,1581.3],[-391.3,1584.26,-389.48,1581.3],
  [-390.48,1585.03,-389.48,1581.3],[-389.48,1585.63,-389.48,1581.3]
 ],[
  [-410.28,1534.63,-419.45,1534.63],[-410.67,1545.59,-419.45,1545.59],
  [-410.76,1558.9,-419.43,1558.9],[-410.69,1560.23,-419.43,1560.23,.027],
  [-410.55,1562.79,-419.36,1562.79,.027],[-411.13,1564.29,-420.51,1562.75],
  [-412.23,1565.57,-421.58,1562.48],[-413.43,1566.28,-422.3,1561.53],
  [-414.58,1566.55,-423.1,1561.44,.026],[-416.24,1566.53,-423.93,1561.39,.026],
  [-417.69,1566.59,-424.62,1561.3],[-430.04,1567.11,-430.04,1561.31]
 ],[
  [-430.04,1579.84,-430.04,1584.62],[-417.69,1579.53,-421.11,1584.62],
  [-416.24,1579.56,-420.03,1584.71,.027],[-413.81,1580.17,-419.36,1584.89,.027],
  [-412.96,1581.02,-418.19,1585.12],[-409.11,1587.72,-415.77,1589.74],
  [-407.47,1590.71,-413.73,1593.06],[-406.74,1593.22,-412.38,1596.72],
  [-406.56,1604.37,-412.26,1604.37],[-406.52,1605.78,-412.61,1605.78,.027],
  [-406.47,1608.49,-412.64,1608.49,.027],[-406.43,1609.87,-412.74,1609.87],
  [-406.29,1617.75,-412.71,1617.75]
 ],[
  [-383.7,1602.25,-383.7,1604.59,.029],[-386.42,1602.59,-385.75,1605.48,.029],
  [-388.27,1603.11,-386.43,1606.22],[-389.37,1603.83,-386.79,1606.43],
  [-390.12,1604.91,-387.08,1606.85],[-390.36,1605.81,-387.28,1607.39,.029],
  [-390.38,1608.46,-387.62,1608.46,.029],[-390.15,1610.1,-387.66,1610.1],
  [-389.36,1613.32,-387.61,1613.32]
 ]
]
function sidewalk(m,stations){
 m.frame()
 for(let j=1;j<stations.length;j++){
   const [a,b,c,d,h=.124]=stations[j-1],[x,z,u,v,H=.124]=stations[j]
   const length=Math.hypot(x-a,z-b),n=Math.ceil(length/1.59)
   const reverse=(x-a)*(d-b)>(z-b)*(c-a)
   function at(t,f,rise){
     const X=a+(x-a)*t,Z=b+(z-b)*t,U=c+(u-c)*t,V=d+(v-d)*t
     const k=f/Math.hypot(U-X,V-Z)
     return [X+(U-X)*k,Z+(V-Z)*k,rise??(h+(H-h)*t)]
   }
   const inner=(t)=>[c+(u-c)*t,d+(v-d)*t,.124]
   floor(m,[at(0,.153),at(1,.153),inner(1),inner(0)])
   for(let i=0;i<n;i++){
     const pt=(l,f,low=false)=>{
       const [x,z,y]=at(l/n,f)
       return [x,height(x,z)+(low?-.03:y),z]
     }
     const A=pt(i,0),B=pt(i+1,0)
     stone(m,pt(i,0,true),pt(i+1,0,true),B,A,i+j,.01,.65,reverse)
     stone(m,A,B,pt(i+1,.157),pt(i,.157),i+j,.65,.99,reverse)
   }
 }
}
const enamel='#253031',rim='#39413f'
function lamp(m,x,z,a){
 m.frame(x,height(x,z)+.107,z,a)
 const ring=(y,t,r,s,c=enamel)=>m.rod([0,y,0],[0,t,0],r,s,c,12)
 for(let [lo,hi,w,d]of [[-.15,.107,.314,.307],[.107,.183,.326,.318],[.183,.32,.307,.268],
   [.32,.65,.268,.143],[.65,.93,.143,.136],[.93,1.055,.155,.155],[1.055,5.83,.118,.079],
   [5.83,6.52,.079,.073],[6.52,6.624,.114,.114],[6.63,6.89,.107,.014]])ring(lo,hi,w,d)
 for(let h of [.316,.883,1.114,5.8,6.33])ring(h,h+.047,h<1?.18:.128,h<1?.18:.128,rim)
 for(let i=0;i<10;i++){
   const r=i*.2*Math.PI,c=Math.cos(r),s=Math.sin(r)
   m.rod([.268*c,.308,.268*s],[.142*c,.651,.142*s],.022,.017,rim,5)
 }
 // Curled bracket, tapered shade and frosted globe.
 let prev=[0,5.97,0]
 for(let j=1;j<=10;j++){
   const t=j*Math.PI/10,pt=[.421*(1-Math.cos(t)),5.97+.311*Math.sin(t),0]
   m.rod(prev,pt,.036,.036,enamel);prev=pt
 }
 m.rod([.842,5.773,0],[.842,5.992,0],.102,.062,rim)
 m.rod([.842,5.638,0],[.842,5.784,0],.302,.113,enamel,12)
 m.ball(.842,5.613,0,.236,.152,.236,'#dfd6b6',true)
 m.box(.119,1.173,0,.075,.25,.161,'#b6ac91')
 m.rod([.156,1.155,0],[.181,1.155,0],.055,.055,rim,10)
}
function cover(m,x,z){
 m.frame(x,height(x,z)+.019,z)
 // Recessed concentric rings and raised bars of a round utility cover.
 const circle=(r,y,c)=>m.rod([0,y-.026,0],[0,y,0],r,r,c,22)
 circle(.395,.006,'#615d56');circle(.355,.012,'#383733');circle(.322,.017,'#504c47')
 for(let i=-4;i<=4;i++)m.box(i*.065,.019,0,.023,.006,Math.sqrt(.092-i*i*.004225)*2,'#393735')
}
export function market(blocks){
 const tile=(x,z)=>blocks.get([Math.floor(x/144),Math.floor(z/144)].join()).mesh
 for(const pts of corners)sidewalk(tile(...pts[0]),pts)
 // Close the two short seams between the bank entrances and their landings.
 floor(tile(-426,1560),[[-430.04,1556.93,.122],[-423.71,1556.93,.122],
  [-419.39,1553.16,.122],[-419.36,1562.79,.122],[-423.1,1561.46,.122],[-430.04,1561.34,.122]])
 floor(tile(-411,1620),[[-412.73,1617.69,.123],[-406.3,1617.69,.123],
  [-406.36,1621.92,.123],[-412.93,1621.92,.123]])
 for(const [id,[p,q,w]] of crossings){
   const m=tile(...p)
   const dx=q[0]-p[0],dz=q[1]-p[1],L=Math.hypot(dx,dz)
   const point=(s,u,y)=>[p[0]+dx*s-dz*u/L,p[1]+dz*s+dx*u/L,y]
   // At the north crossing the curb line bends inside the stone band.
   // Follow each curb segment on both approaches, retaining the lip width.
   const ends=id===6302552831?[corners[1].slice(2,6),corners[0].slice(3,7)]:null
   const offset=([x,z])=>((z-p[1])*dx-(x-p[0])*dz)/L
   function edge(row,u,h){
      const i=row.findIndex(v=>offset(v)>=u)
      if(i<1)throw Error('Check North Pleasant curb returns')
      const A=row[i-1],B=row[i],t=(u-offset(A))/(offset(B)-offset(A))
      return [A[0]+t*(B[0]-A[0]),A[1]+t*(B[1]-A[1]),h]
   }
   function strip(a,b,mat,h){
      if(!ends)return floor(m,[point(0,a,h),point(0,b,h),point(1,b,h),point(1,a,h)],mat)
      const cuts=[a,b,...ends.flat().map(offset).filter(u=>u>Math.min(a,b)&&u<Math.max(a,b))]
      cuts.sort((x,y)=>(x-y)*(b-a))
      const [west,east]=ends
      for(let i=1;i<cuts.length;i++){
         const s=cuts[i-1],t=cuts[i]
         floor(m,[edge(west,s,h),edge(west,t,h),edge(east,t,h),edge(east,s,h)],mat)
      }
   }
   strip(.194-w/2,w/2-.194,-26,.019)
   for(const side of [-1,1]){
     const f=w/2*side
     strip(f,f-side*.194,-11,.019)
   }
 }
 for(const [i,[x,z]] of [pairs[923][0],pairs[923][1],pairs[600][0],pairs[600][1],pairs[4879][1],pairs[637][1]].entries())
   lamp(tile(x,z),x,z,[.44,-2.13,2.83,.84,2.97,-.57][i])
 for(const [x,z]of [[-396.16,1582.26],[-402.12,1577.22],[-391.42,1599.72],[-408.15,1564.49],
  [-398.11,1604.2],[-377.13,1591.72],[-401.32,1552.79]])cover(tile(x,z),x,z)
}
