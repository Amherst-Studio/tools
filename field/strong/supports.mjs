// The Strong Street utility crossing is local to cell 0,1. All positions
// use the terrain sampled by the car, including the bases of both spans.
import records from './pole-evidence.json' with {type:'json'}
import plan from './placements.json' with {type:'json'}
import {height} from '../../graded-height.mjs'
import {Model} from '../../../src/models.js'
import {strict as assert} from 'node:assert'
const iron='#353537',zinc='#949998',dull='#61645f',cap='#c3bdad'
const cord='#242424',ceramic='#54766e',rubber='#323033'
const members=plan.placements.map((p,i)=>{
 const o=records.poles[i]
 assert(p.id===o.infra&&Math.hypot(p.x-o.eastSouth[0],p.z-o.eastSouth[1])<.81)
 return {...p,y:height(p.x,p.z),H:o.topMedian,light:o.candidateHead}
})
export const supportSolids=()=>members.map(({x,z,radius:r})=>[x,z,2*r,2*r,0,[]])
const shades=['#72573f','#66523d','#745c4a','#634d3c','#634f3e','#7a5f46','#82674a','#6a513b']
function timber(m,{x,z,y,radius:r,armYaw,H,id}){
 m.frame(x,y,z,armYaw)
 const ring=(i,h)=>{
    const a=i*Math.PI/10
    const radius=r-(r-.098)*Math.max(0,h)/H
    return [Math.sin(a)*radius,h,Math.cos(a)*radius]
 }
 for(let i=0;i<20;i++){
    const shade=shades[(i*5+id)%8]
    const knots=[[-.18,.14,'#45372a'],[.14,.49,'#584839'],[.49,H,shade]]
    for(const [a,b,c]of knots)m.quad(ring(i,a),ring(i+1,a),ring(i+1,b),ring(i,b),c)
    m.tri([0,H,0],ring(i,H),ring(i+1,H),'#927559')
 }
 // Galvanized bands, numbered-plate backing, fasteners and seam clips.
 for(const [h,w] of [[1.69,.035],[H-.45,.052],[H-.1,.04]]){
   const radius=r-(r-.098)*h/H+.006
   m.rod([0,h,0],[0,h+w,0],radius,radius,iron,16)
   m.box(0,h+w/2,radius,.042,w+.008,.012,zinc)
 }
 m.box(0,1.456,r-.004,.111,.159,.014,'#b09356')
 for(const level of [1.4,1.51])m.box(0,level,r+.004,.016,.016,.008,iron)
 for(const q of [-1,1]){
    m.rod([0,H-1.19,0],[q*.791,H-.375,0],.022,.022,dull,6)
    m.box(.809*q,H-.38,0,.054,.174,.158,'#60584c')
 }
 m.box(0,H-.38,0,2.23,.152,.136,'#887358')
 for(const u of [-.947,0,.947]){
   m.rod([u,H-.303,0],[u,H+.043,0],.024,.025,iron,7)
   for(let i=0;i<3;i++){
     const t=H-.209+i*.076
     m.rod([u,t,0],[u,t+.05,0],.078,.054,ceramic,10)
     m.rod([u,t+.05,0],[u,t+.076,0],.054,.069,'#425a53',10)
   }
 }
}
function luminaire(m,{x,y,z,radius,light}){
 const {reach,unit,meanAboveGround:h}=light
 const start=h-.446
 m.frame(x,y,z,Math.atan2(unit[1],unit[0]))
 for(const t of [start,start-.49]){
   m.box(radius,t,0,.062,.103,.214,dull)
   m.rod([0,t-.035,0],[0,t+.035,0],.126,.126,iron,18)
   for(const s of [-1,1])m.box(radius+.037,t,s*.077,.015,.035,.028,cap)
 }
 const points=[[.125,start,0],[.72,h-.182,0],[1.02,h-.057,0],[1.27,h,0],[reach-.17,h,0]]
 for(let i=1;i<points.length;i++)m.rod(points[i-1],points[i],.045,.041,zinc,12)
 m.rod([radius,start-.49,0],points[2],.026,.026,dull,8)
 m.box(reach-.25,h,0,.208,.14,.159,dull)
 // Pressed aluminum head, gasket, glass diffuser and small photocell.
 m.ball(reach,h+.047,0,.4,.107,.184,'#898b89',true)
 m.box(reach,h-.012,0,.693,.036,.303,iron)
 m.ball(reach+.058,h-.034,0,.241,.084,.135,'#dedfce',true)
 m.box(reach-.132,h+.163,0,.068,.056,.071,'#494c50')
 for(let i=-2;i<=2;i++)m.box(reach-.21+i*.025,h+.122,0,.011,.034,.159,dull)
}
function connect(m,A,B,sag,w){
 const n=Math.ceil(Math.hypot(B[0]-A[0],B[2]-A[2])/2.35)
 let prev=A
 for(let j=1;j<=n;j++){
   const t=j/n,q=A.map((v,i)=>v+(B[i]-v)*t)
   q[1]-=4*t*(1-t)*sag
   assert(q[1]-height(q[0],q[2])>4.9,'Low span at '+q)
   m.rod(prev,q,w,w,cord,5)
   prev=q
 }
}
export function strongPoles(m=new Model()){
 for(const pole of members){
   timber(m,pole)
   if(pole.light)luminaire(m,pole)
 }
 for(const [i,p]of members.entries()){
   // One common messenger attachment on the shared light pole.
   const t=i===0?records.spans[0].attachA:i===2?records.spans[1].attachB:6.65
   m.frame(p.x,p.y,p.z,p.armYaw)
   m.rod([0,t-.046,0],[0,t+.046,0],.128,.128,rubber,16)
   m.box(0,t,.131,.149,.156,.105,dull)
   p.lower=m.point(0,t,.146)
   p.upper=[-.947,0,.947].map(dx=>m.point(dx,p.H+.012,0))
 }
 m.frame()
 for(const [i,{sag,infra}]of records.spans.entries()){
   const a=members[i],b=members[i+1]
   assert.deepEqual(infra,[a.id,b.id])
   connect(m,a.lower,b.lower,sag,.019)
   for(let j=0;j<3;j++)connect(m,a.upper[j],b.upper[j],sag*.75,.0105)
 }
 return m
}
