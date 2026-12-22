// Town parking inventory + 2025 orthophoto. North curb and flares on
// Main are reconstructed separately from the through-road centerline.
import {plane} from './site-tools.mjs'
import {stone} from './curbstone.mjs'
import {height} from './graded-height.mjs'
import records from '../src/town-records.json' with {type:'json'}
import {random} from '../src/geo.js'
export const mainBays=[574,604,619,659,681,737,756].map((key,i)=>{
 const [,x,z]=records.parking.find(p=>p[0]===key)
 const angle=[-.062,-.066,-.064,-.061,-.108,-.157,-.171][i]
 return {key,x,z,angle,id:[48,0,46,45,0,47,44][i]}
})
const iron='#38403c',black='#202523',wood='#9f6947'
const main=[
 // eastward along Main. [x, facade, curb, rise]
 [-389.48,1581.38,1585.63,.124],[-387.32,1581.21,1586.11,.104],
 [-386.49,1581.16,1586.24,.026],[-385.59,1581.1,1586.31,.026],[-384.77,1581.027,1586.46,.024],
 [-382.22,1580.91,1586.39,.024],[-381.21,1580.81,1586.37,.126],
 [-378.5,1580.64,1586.19,.126],[-374.72,1580.3,1584.34,.126],
 [-371.8,1580.18,1584.05,.126],[-363.1,1579.56,1583.42,.126],
 [-356.2,1578.76,1583.05,.126],[-348.5,1577.93,1582.56,.126],
 [-342.11,1576.93,1581.58,.126],[-331.2,1575.16,1579.85,.126],
 [-327.6,1574.53,1579.23,.126],[-325.46,1574.17,1578.89,.026],
 [-323.1,1573.81,1578.58,.026],[-321.87,1573.67,1578.3,.126],
 [-314.71,1572.45,1577.19,.126],[-307.29,1571.21,1576.04,.126]
]
export function floor(m,poly,mat=-6){
 plane(poly,pts=>{
  for(let j=2;j<pts.length;j++){
   const [a,b,c]=[pts[0],pts[j-1],pts[j]]
   const det=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
   if(Math.abs(det)<1e-7)continue
   for(const [x,z,h]of det<0?[a,b,c]:[a,c,b]){
     const k=mat===-26?6.24:mat===-18||mat===-11?2.49:3.62
     m.pos.push(x,height(x,z)+h,z)
     m.col.push(mat,(x+390)/k,(z-1600)/k)
   }
  }
 })
}
function mainWalk(m){
 m.frame()
 for(let j=1;j<main.length;j++){
   const [x,z,v,y]=main[j-1],[X,Z,V,Y]=main[j]
   const r=.126
   const f=Math.min(.49,(v-z)*.36),F=Math.min(.49,(V-Z)*.36)
   floor(m,[[x,z-.08,r],[X,Z-.08,r],[X,Z+F,r],[x,z+f,r]],-18)
   floor(m,[[x,z+f,r],[X,Z+F,r],[X,V-.154,Y],[x,v-.154,y]])
   const n=Math.ceil((X-x)/1.626)
   for(let k=0;k<n;k++){
     const point=(l,d,top)=>{
       const t=l/n,u=x+(X-x)*t,w=v+(V-v)*t-d
       return [u,height(u,w)+(top?y+(Y-y)*t:-.026),w]
     }
     const a=point(k,0,true),b=point(k+1,0,true)
     stone(m,point(k,0,false),point(k+1,0,false),b,a,k+j,.01,.65)
     stone(m,a,b,point(k+1,.156,true),point(k,.156,true),k+j,.65,.99)
   }
 }
}
export function meter(m,x,z,angle){
 m.frame(x,height(x,z)+.124,z,angle)
 m.rod([0,0,0],[0,1.028,0],.043,.033,iron,8)
 m.box(0,1.125,0,.167,.223,.127,iron)
 m.ball(0,1.219,0,.101,.093,.076,iron)
 m.box(0,1.146,.063,.115,.062,.023,'#879b95')
 m.box(0,1.036,.066,.057,.028,.018,'#c1b9a6')
}
function planter(m,x,z,a,seed){
 m.frame(x,height(x,z)+.106,z,a)
 const rnd=random(seed)
 m.rod([0,0,0],[0,.511,0],.295,.424,iron,12)
 m.rod([0,.457,0],[0,.539,0],.447,.447,black,12)
 m.ball(0,.51,0,.435,.092,.435,'#52382a')
 for(let j=0;j<18;j++){
   const h=j*2.399,r=.12+.332*rnd(),u=r*Math.cos(h),v=r*Math.sin(h),y=.797-r*.36+rnd()*.119
   m.ball(u,y-.072,v,.159,.154,.161,['#48642a','#758443','#445b36'][j%3],true)
   for(let k=0;k<3;k++)m.ball(u+.054*Math.cos(2.094*k),y+.042,v+.054*Math.sin(2.094*k),.041,.036,.037,['#e79948','#d46654','#efbf7b','#dfd1aa'][j%4])
   m.ball(u,y+.067,v,.022,.018,.023,'#edcb67')
 }
}
function bicycle(m,x,z,a,color){
 m.frame(x,height(x,z)+.112,z,a)
 const line=(p,q,r,c)=>m.rod(p,q,r,r,c,5)
 const s=Math.PI/9
 for(const v of [-.56,.56]){
   for(let k=0;k<18;k++){
     const p=j=>[v+Math.sin(j*s)*.353,.37+Math.cos(j*s)*.353,.061]
     line(p(k),p(k+1),.025,black)
     if(k%3===0)line(p(k),p(k+9),.006,'#bab9ac')
   }
 }
 const ped=[-.072,.318,.051],fork=[.361,.874,.06],rear=[-.56,.37,.06],post=[-.212,.854,.06]
 for(const [p,q]of [[rear,ped],[rear,post],[post,ped],[post,fork],[ped,fork],[fork,[.56,.37,.06]]])line(p,q,.025,color)
 m.box(-.212,.918,.063,.246,.063,.117,black)
 line(fork,[.391,1.06,.06],.021,iron)
 line([.391,1.064,-.18],[.391,1.064,.298],.021,black)
 for(let j of [-1,1])line([j*.324,0,-.11],[j*.324,.749,-.11],.04,iron)
 line([-.324,.75,-.11],[.324,.75,-.11],.041,iron)
}
function board(m,x,z,a){
 m.frame(x,height(x,z)+.085,z,a)
 for(let s of [-1,1]){
  for(const u of [-.337,.337])m.rod([u,0,.251*s],[u,1.123,0],.034,.034,wood,5)
  const p=(x,y)=>[x,y,.229*s*(1.123-y)]
  const line=(x,y,w,h,d,c)=>{
   const a=p(x-w*.5,y),b=p(x+w*.5,y),c1=p(x+w*.5,y+h),e=p(x-w*.5,y+h)
   for(const i of [a,b,c1,e])i[2]+=d*s
   m.quad(...(s>0?[a,b,c1,e]:[e,c1,b,a]),c)
  }
  line(0,.216,.654,.839,0,'#253630')
  for(let j=0;j<6;j++)line(0,.341+j*.105,[.29,.412,.358,.423,.22,.46][j],j===5?.042:.014,.011,j===5?'#f6b873':'#d8d8b8')
 }
}
function hydrant(m,x,z){
 m.frame(x,height(x,z)+.117,z)
 const c='#b93e33',grey='#594339'
 m.rod([0,0,0],[0,.739,0],.119,.137,c,10)
 m.ball(0,.731,0,.147,.107,.147,c,true)
 for(const h of [.073,.643])m.rod([0,h,0],[0,h+.039,0],.166,.166,grey,10)
 for(let s of [-1,1])m.rod([0,.49,0],[s*.231,.49,0],.093,.078,c,8)
 m.rod([0,.524,.088],[0,.524,.174],.096,.096,grey,8)
}
export function districtWalk(blocks,geo,trees,clearance){
 const use=(x,z)=>blocks.get([Math.floor(x/144),Math.floor(z/144)].join())
 mainWalk(use(-364,1580).mesh)
 for(const {key,x,z,id,angle} of mainBays){
   const {mesh:m,instances}=use(x,z)
   if(id)instances.push([id,x,height(x,z)+.03,z,-Math.PI/2+angle,.913,1,.913])
   // White stall ends on the parking strip, parallel to the block.
   for(let side of [-1,1]){
     const p=(u,v)=>[x+u*Math.cos(angle)-v*Math.sin(angle),z+v*Math.cos(angle)+u*Math.sin(angle),.034]
     const u=side*2.613
     plane([p(u,-1.04),p(u+.093,-1.04),p(u+.093,.948),p(u,.948)],points=>{
       for(let i=2;i<points.length;i++){
         const [a,b,c]=[points[0],points[i],points[i-1]].map(([x,z,y])=>[x,height(x,z)+y,z])
         m.frame();m.tri(a,b,c,'#d5d1bd')
       }
     })
   }
   if([574,619,681,756].includes(key))meter(m,x-.64,z-1.948,angle)
 }
 // Clipped infill meets existing raised sidewalks from the building side.
 // Depth is limited by the nearest road including intersecting side streets.
 for(const [a,b,c,d,maxDepth]of [
   [-413,1621.86,-413.42,1671.8,7.04],[-413.32,1671.84,-413.32,1681.4,7],
   [-414.63,1684.91,-415.33,1708.82,8.52],[-419.58,1497.81,-419.18,1514.01,7.36],
   [-416.56,1520.35,-416.4,1528.81,5.54],[-419.59,1528.91,-419.48,1545.6,9.26],
   [-426.31,1466.24,-426.03,1480.57,14],[-423.51,1440.51,-423,1464.2,10.2],
   [-425.47,1417.24,-425.18,1423.28,10.6],[-422.91,1423.24,-422.42,1436.64,9],
   [-425.81,1312.92,-425.4,1324.32,10],[-425.12,1292.44,-424.92,1312.75,8.58],
   [-390.46,1306.77,-391.72,1251.43,7.21],[-388.09,1430.71,-388.09,1418.01,7.46],
   [-387.14,1534.03,-387.14,1515.07,5.54],[-386.6,1508.03,-386.89,1493.74,6.38],
   [-388.48,1493.72,-388.77,1472.45,4.91],
   [-385.79,1363.39,-386.09,1355.14,9.74],[-380.04,1393.04,-380.1,1388.77,6.68]
 ]){
   const m=use(a,b).mesh
   const n=Math.ceil(Math.hypot(c-a,d-b)/1.268),sgn=Math.sign(d-b)
   let prev
   for(let j=0;j<=n;j++){
     const x=a+(c-a)*j/n,z=b+(d-b)*j/n
     let depth=maxDepth
     for(const line of geo.local(x,z).lines)depth=Math.min(depth,clearance(x,z,line)-.518)
     const h=a===-426.31?.077:.103
     const pt=(dist,y)=>[x+sgn*dist,z,y]
     const next=[pt(-.073,h),pt(.682,h),pt(depth,h)]
     if(prev&&depth>.782&&Math.abs(prev[2][0]-prev[0][0])>.88){
       floor(m,[prev[0],prev[1],next[1],next[0]],-18)
       floor(m,[prev[1],prev[2],next[2],next[1]])
     }
     prev=next
   }
 }
 for(const [x,z,size,id]of [[-378.48,1584.27,.671,16],[-362.2,1582.18,.65,15],[-338.46,1579.91,.79,17],[-311.8,1575.45,.76,18],
  [-409.88,1638.68,.813,16],[-409.74,1660.3,.756,17],[-410.6,1687.54,.693,15],[-411.37,1708.11,.88,16],
  [-414.35,1504.59,.73,18],[-413.33,1543.2,.82,17],[-383.36,1378.7,1.11,8],[-385.14,1406.72,1.04,11],
  [-391.63,1278.79,.731,16],[-393.69,1298.4,.712,17]]){
   if(trees.some(([u,v])=>Math.hypot(u-x,v-z)<5.5))continue
   const {mesh:m,instances}=use(x,z)
   trees.push([x,z]);instances.push([id,x,height(x,z)-.072,z,x%3,.71*size,size,.72*size,0,1])
   m.frame(x,height(x,z)+.136,z)
   m.box(0,-.053,0,1.271,.125,1.041,'#483e31')
   for(let i=-7;i<=7;i++)m.box(i*.08,.016,0,.037,.018,1.031,black)
 }
 for(const [x,z] of [[-388.9,1582.26],[-376.18,1581.49],[-365.4,1580.91],[-349.2,1579.15],[-326.4,1575.52],[-412.2,1633.31],[-412.34,1656],[-411.63,1671.16],[-413.43,1692.6],[-418.3,1509.78],[-391.7,1267.8]])planter(use(x,z).mesh,x,z,0,Math.round(3491*z))
 for(const [x,z,a,c] of [[-372.096,1582.68,-.15,'#588379'],[-358.81,1582.18,.14,'#a55a3b'],[-410.4,1653.03,-1.55,'#78332c'],[-410.1,1683.86,-1.65,'#27768a'],[-390.24,1498.07,1.52,'#925242']])bicycle(use(x,z).mesh,x,z,a,c)
 for(const [x,z,a]of [[-378.51,1582.38,-.63],[-364.19,1581.16,.34],[-355.3,1580.26,-.44],[-327.64,1576.06,.48],[-411.48,1661.02,-1.23],[-411.74,1646.28,-1.37],[-413.38,1699.62,-1.952]])board(use(x,z).mesh,x,z,a)
 hydrant(use(-381,1585).mesh,-380.04,1585.32)
}
