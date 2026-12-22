// Small seasonal details. Never change the recorded pavement or extend a
// root over the drive, ramp, curb face, drains or a public walk.
import plan from '../../../src/lane-fronts.json' with {type:'json'}
import {Model} from '../../../src/models.js'
import {random} from '../../../src/geo.js'
import {height} from '../../graded-height.mjs'
import {loopSites,driveGap} from '../../loop-sites.mjs'
import {curbGap} from '../../house-sites.mjs'
import {droppedEdge,landingGap} from '../../walk-landings.mjs'
import {prepareSurface} from '../../frontage-surfaces.mjs'
import {sidewalk} from '../../path-clearance.mjs'
import {leaf} from './leaf.mjs'
import assert from 'node:assert/strict'

const skins=Array.from(loopSites.values()).flatMap(h=>[h.drive.surface,h.drive.surface.walk]).filter(Boolean)
const paving=(x,z,pad)=>skins.some(s=>x>s.bounds[0]-pad&&x<s.bounds[2]+pad&&z>s.bounds[1]-pad&&z<s.bounds[3]+pad&&driveGap(s,x,z)<pad)
const mix=['#64713b','#788241','#667438','#899347','#818845','#938449','#a79e57','#6a7934']
const dark=['#454321','#3f4b22','#475522','#564826','#4d5021']
const twopi=Math.PI*2
const ids=[2431,2433,2434,2442,2445,2446,2450,2451]
function blades(m,x,z,r){
 const stem=r()*twopi,h=.039+.076*r()**1.5
 for(let k=0,n=4+Math.floor(5*r());k<n;k++){
   const t=stem+2.4*k,u=Math.cos(t),v=Math.sin(t),len=h*(.62+.58*r())
   const a=x+.029*r()*u,b=z+.029*r()*v,y=height(a,b)-.006
   const w=.0024+.0046*r(),s=len*(.14+.55*r()),vx=w*v,vz=-w*u
   const left=[a-vx,y,b-vz],right=[a+vx,y,b+vz]
   const mid=[a+u*s*.33,y+len*.56,b+v*s*.33]
   const l=[mid[0]-vx*.72,mid[1],mid[2]-vz*.72],q=[mid[0]+vx*.72,mid[1],mid[2]+vz*.72]
   const tip=[a+u*s+.008,y+len,b+v*s+.004]
   m.quad(left,right,q,l,dark[Math.floor(r()*dark.length)])
   m.tri(l,q,tip,mix[Math.floor(r()*mix.length)])
 }
}
export function vergeBytes(){
 const groups=new Map()
 const model=(x,z)=>{
   const key=[Math.floor(x/24),Math.floor(z/24)].join(',')
   if(!groups.has(key))groups.set(key,new Model())
   return groups.get(key)
 }
 const summary={}
 for(const [id,outer] of plan.walks){
   if(!ids.includes(id))continue
   const poly=prepareSurface({ring:outer.slice(0,-1)})
   const r=random(id*0x9317),record=summary[id]={grass:0,leaves:0}
   for(let i=0;i<outer.length-1;i++){
     if(droppedEdge(id,i))continue
     const [x,z]=outer[i],[a,b]=outer[i+1],span=Math.hypot(a-x,b-z)
     if(span<.003)continue
     const u=(a-x)/span,v=(b-z)/span
     function place(s,d){
       return [x+u*s-v*d,z+v*s+u*d]
     }
     // Clusters vary in density with two independent long waves. All
     // decisions are local to this sidewalk record.
     const intensity=(x,z)=>.44+.27*Math.cos(x*1.49+.71*z)+.23*Math.sin(2.8*z-x*.6)
     for(let j=0,n=Math.ceil(span*3.2);j<n;j++){
       const along=(j+r())*span/n
       const [a,b]=place(along,0)
       if(r()>intensity(a,b))continue
       const batch=1+Math.floor(r()*4)
       for(let k=0;k<batch;k++){
         const [l,w]=place(along+.22*(r()-.5),.079+.257*r()**2)
         if(sidewalk(l,w,.074)||paving(l,w,.16)||landingGap(l,w)<.19||curbGap(l,w)<.58)continue
         blades(model(l,w),l,w,r);record.grass++
       }
     }
     for(let j=0,n=Math.ceil(span*1.42);j<n;j++){
       const along=(j+r())*span/n
       if(r()>.6*intensity(...place(along,0)))continue
       const gust=r()>.53,theta=r()*twopi
       for(let k=0,t=gust?3+Math.floor(r()*6):1;k<t;k++){
         const radius=.033+r()*.043
         const [l,w]=place(along+(r()-.5)*(gust?.71:.25),(r()>.41?1:-1)*(.083+.45*r()**2))
         const gap=driveGap(poly,l,w)
         if(Math.abs(gap)<radius+.03||paving(l,w,.12)||landingGap(l,w)<.19||curbGap(l,w)<.51)continue
         if(gap>0&&sidewalk(l,w,.10))continue
         const y=gap<0?.031:0
         leaf(model(l,w),l,w,theta+1.8*(r()-.5),radius,r,(x,z)=>height(x,z)+y)
         record.leaves++
       }
     }
   }
 }
 assert.equal(Object.keys(summary).length,ids.length)
 const ints=(...n)=>Buffer.from(Int32Array.from(n).buffer)
 const chunks=[Buffer.from('SVG1'),ints(groups.size)]
 for(const [key,m] of groups){
   const [x,z]=key.split(',').map(Number)
   assert(m.pos.length===m.col.length&&m.pos.length%9===0&&m.pos.length<3*65536)
   assert(m.pos.every(Number.isFinite)&&m.col.every(v=>v>=0&&v<=1))
   chunks.push(ints(Math.floor(x/6),Math.floor(z/6),8*m.pos.length),
               Buffer.from(Float32Array.from(m.pos).buffer),Buffer.from(Float32Array.from(m.col).buffer))
 }
 return {bytes:Buffer.concat(chunks),summary}
}
