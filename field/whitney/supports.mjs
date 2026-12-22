// North Whitney and Harvard. Geometry is scenery, not an engineering
// drawing. Town positions and the 2015 bands are in support-evidence.json.
// Timber profiles, hardware, conductor count and colour are inferred.
import survey from './support-evidence.json' with {type:'json'}
import {height} from '../../graded-height.mjs'
import {Model} from '../../../src/models.js'

const members=survey.poles.map(({id,xz:[x,z],top,possibleHead:head})=>
 ({id,x,z,y:height(x,z),H:top,head}))
const [north,junction,south,east,west]=members
const poles=members.slice(0,4)
export const whitneySolids=()=>poles.map(({x,z})=>[x,z,.26,.26,0,[]])
const zinc='#8f9695',slate='#44494b',galvanized='#787b75',black='#282728',glass='#53746c'
const palette=['#66523f','#624c3c','#6f5844','#745c49','#6b5441','#68503c','#604b3b','#765e4a']
function timber(m,p){
 const {x,y,z,H,id}=p
 const yaw=id===10263?1.685:.123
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
 // Galvanized bands and the small brass survey tag on the street side.
 for(const a of [0.077,1.63,H-.955])m.rod([0,a,0],[0,a+.036,0],a>2?.111:.141,a>2?.111:.141,slate,12)
 m.box(-.136,1.512,0,.011,.156,.094,'#b49158')
 for(const s of [-1,1])m.box(-.144,1.512+s*.052,0,.009,.013,.013,zinc)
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
 p.tie={}
 for(const h of id===10267?[5.85,7.81]:id===10265?[5.89,6.265,7.605]:id===10266?[6.566,8.678]:[8.223]){
   m.rod([0,h-.044,0],[0,h+.044,0],.124,.124,black,12)
   m.box(-.151,h,0,.121,.106,.125,galvanized)
   p.tie[h]=m.point(-.191,h,0)
 }
}
function light(m,p){
 // Seven western returns near the intersection constrain the first
 // head. At 10263 the north-facing arm is estimated from its road.
 const [,x,z,h]=p.head||[0,.204,-2.086,8.27]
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
   if(q[1]-height(q[0],q[2])<4.7)throw Error('Review Whitney overhead clearance')
   m.rod(prev,q,r,r,'#292726',5)
   prev=q
 }
}
export function whitneyPoles(m=new Model()){
 for(const p of poles)timber(m,p)
 light(m,junction)
 light(m,east)
 m.frame()
 const [N1,N2,S1,S2,S3,W,E]=survey.spans.map(b=>b.heightAndSag[2])
 for(let j=0;j<3;j++){
   // The northern high returns have short station coverage. Transfer
   // only the shape of the adjacent, longer observed upper run.
   span(m,north.upper[j],junction.upper[j],S3,.011)
   span(m,junction.upper[j],south.upper[j],S3,.011)
 }
 span(m,north.tie[5.85],junction.tie[5.89],N1,.019)
 span(m,north.tie[7.81],junction.tie[7.605],N2,.014)
 span(m,junction.tie[6.265],south.tie[6.566],S1,.019)
 span(m,junction.tie[7.605],south.tie[8.678],S2,.014)
 // The existing Wayside lamp in 3,7 owns 10279. Meet its actual 6.572 m
 // messenger eye without spawning a second support or touching the asset.
 span(m,[west.x,west.y+6.572,west.z],junction.tie[7.605],W,.015)
 span(m,junction.tie[7.605],east.tie[8.223],E,.015)
 return m
}
