// Main Street at Whitney. Only new utility supports belong to 3,10.
// Each pole is rooted on the final game grade. See SUPPORTS.md for the
// distinction between fitted profiles and illustrative overhead hardware.
import survey from './support-evidence.json' with {type:'json'}
import {height} from '../../graded-height.mjs'
import {Model} from '../../../src/models.js'

const owner='3,10'
const rows=survey.poles.slice(0,4)
export function junctionSolids(key){
 return key===owner?rows.map(({xz})=>[...xz,.26,.26,0,[]]):[]
}
const zinc='#8f9695',slate='#44494b',galvanized='#787b75',black='#282728',glass='#53746c'
const palette=['#66523f','#624c3c','#6f5844','#745c49','#6b5441','#68503c','#604b3b','#765e4a']
function timber(m,p){
 const {x,y,z,H,id}=p
 const yaw=id===14323?Math.PI+.116:Math.PI/2+.037
 m.frame(x,y,z,yaw)
 const band=(i,h,r)=>[r*Math.sin(i*Math.PI/8),h,r*Math.cos(i*Math.PI/8)]
 for(let i=0;i<16;i++){
   const color=palette[(i*5+id+(i>>2))%palette.length]
   const rings=[[-.24,.137],[.095,.137],[.54,.134],[H-.11,.095]]
   for(let j=1;j<4;j++){
      const [a,r]=rings[j-1],[b,s]=rings[j]
      m.quad(band(i,a,r),band(i+1,a,r),band(i+1,b,s),band(i,b,s),j===1?'#473b31':j===2?'#554333':color)
   }
   m.tri([0,H-.11,0],band(i,H-.11,.095),band(i+1,H-.11,.095),'#92765a')
 }
 // Tapered wood checks under the tag and at irregular heights.
 for(let k=0;k<9;k++){
   const i=(id+7*k)%16,a=.24+(13*k+id)%24*.256,b=a+.245+.119*(k%4)
   const rad=h=>h<=.54?.137-.003*(h-.095)/.445:.134-.039*(h-.54)/(H-.65)
   m.tri(band(i,a,rad(a)+.0024),band(i+.095,a+.12,rad(a+.12)+.0024),band(i,b,rad(b)+.0024),'#493829')
 }
 // Galvanized bands and the small brass survey tag on the street side.
 for(const a of [0.077,1.63,H-.955])m.rod([0,a,0],[0,a+.036,0],a>2?.111:.141,a>2?.111:.141,slate,12)
 m.box(.136,1.512,0,.011,.156,.094,'#b49158')
 for(const s of [-1,1])m.box(.144,1.512+s*.052,0,.009,.013,.013,zinc)
 m.box(0,H-.348,0,2.405,.143,.127,'#685340')
 for(const s of [-1,1]){
   m.rod([0,H-.936,-.067],[s*.784,H-.343,-.067],.021,.021,galvanized,6)
   m.box(s*.784,H-.343,-.079,.064,.086,.03,zinc)
 }
 for(const d of [-.95,0,.95]){
   m.rod([d,H-.332,0],[d,H,0],.023,.021,slate,6)
   for(let j=0;j<3;j++){
      const a=H-.231+.078*j
      m.rod([d,a,0],[d,a+.053,0],.072,.051,glass,8)
      m.rod([d,a+.053,0],[d,a+.078,0],.046,.047,'#384c4b',8)
   }
 }
 p.upper=[-.95,0,.95].map(d=>m.point(d,H,0))
 if(id!==14323){
   const [w,e]=survey.spans.map(s=>s.heightAndSag)
   const h=id===14299?w[0]:id===14300?(w[1]+e[0])*.5:e[1]
   m.rod([0,h-.048,0],[0,h+.048,0],.124,.124,black,12)
   m.box(-.148,h,0,.122,.111,.128,galvanized)
   p.tie=m.point(-.19,h,0)
   for(const s of [-1,1])m.box(-.212,h,s*.044,.028,.019,.019,zinc)
 }
}
function light(m,p){
 // The Main Street head has three possible laser returns. The North
 // Whitney light is based on the street normal and the adjacent fixture.
 const [,x,z,h]=p.head||[0,-2.06,-.24,7.847]
 const d=Math.hypot(x,z)
 m.frame(p.x,p.y,p.z,Math.atan2(z,x))
 const arc=[[.11,h-.652,0],[.62,h-.317,0],[1.10,h-.106,0],[1.46,h-.02,0],[d-.2,h,0]]
 for(let k=1;k<arc.length;k++)m.rod(arc[k-1],arc[k],.046,.044,zinc,10)
 for(const y of [h-.65,h-1.06]){
   m.rod([0,y-.04,0],[0,y+.04,0],.124,.124,slate,12)
   m.box(.137,y,0,.089,.13,.20,galvanized)
   for(const s of [-1,1])m.box(.193,y,s*.073,.023,.035,.036,slate)
 }
 m.rod([.12,h-1.06,0],arc[2],.025,.025,galvanized,8)
 // Cast housing with separate gasket, diffuser and photo-control.
 m.box(d-.258,h,0,.245,.142,.161,slate)
 m.ball(d,h+.041,0,.414,.127,.194,'#91928e',true)
 m.box(d,h-.014,0,.707,.034,.339,slate)
 m.ball(d+.063,h-.027,0,.252,.117,.149,'#dedccb',true)
 m.box(d-.146,h+.161,0,.079,.062,.074,slate)
 for(let j=-2;j<3;j++)m.box(d-.216+j*.03,h+.133,0,.013,.027,.144,galvanized)
}
function span(m,A,B,sag,r){
 const n=Math.ceil(Math.hypot(B[0]-A[0],B[2]-A[2])/2.38)
 let prev=A
 for(let j=1;j<=n;j++){
   const t=j/n,q=A.map((x,i)=>x+t*(B[i]-x))
   q[1]-=4*sag*t*(1-t)
   if(q[1]-height(q[0],q[2])<4.7)throw Error('Review junction overhead clearance')
   m.rod(prev,q,r,r,'#292726',5)
   prev=q
 }
}
export function junctionPoles(key,m=new Model()){
 if(key!==owner)return m
 const poles=rows.map(({id,xz:[x,z],top,possibleHead:head})=>({id,x,z,y:height(x,z),H:top,head}))
 for(const p of poles)timber(m,p)
 light(m,poles[1])
 light(m,poles[3])
 m.frame()
 for(const [index,run]of survey.spans.entries()){
   const a=poles[index],b=poles[index+1],sag=run.heightAndSag[2]
   span(m,a.tie,b.tie,sag,.019)
   // Only the lower strand is confidently traceable. The three upper
   // strands reuse the adjacent kit and the lower line's curvature.
   for(let j=0;j<3;j++)span(m,a.upper[j],b.upper[j],sag,.011)
 }
 return m
}
