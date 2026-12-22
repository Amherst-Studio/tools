// Structure 4591. Town drive 1090 and walk 2454 fix the doorway positions.
// Landing size and rise are the roof study's fit to grade. Door styles,
// hardware, materials and the inferred fixtures are original art choices.
import data from './lot.json' with {type:'json'}
import {record,openings,world,ground} from './house.mjs'
import {prepareSurface} from '../../frontage-surfaces.mjs'
import {height} from '../../graded-height.mjs'

export const {lot:lot4591}=data
const {x,z,base,yaw,outline:P}=record
const [front,garage]=openings, {u:axis,v:wall}=front
const {prior,light}=data, c=Math.cos(prior.yaw),s=Math.sin(prior.yaw)
const old=(u,v)=>[x+c*u-s*v,z+s*u+c*v]
const local=(a,b)=>[(a-x)*c+(b-z)*s,(b-z)*c-(a-x)*s]
// Retain the grain, parked vehicle and public road cut independently of the
// refitted sill. Only the last approach differs from the original driveway.
export const guide4591=d=>old(prior.u,prior.v+d)
export function grain4591(){
 return prepareSurface({id:1090,ring:prior.ring,walk:prepareSurface({ring:prior.walk})})
}
export function frontage4591(h){
 if(h.townStructure!==4591||h.drive.surface.id!==1090)throw Error('Unexpected bend frontage')
 const d=h.drive,line=d.worldLine.map(([a,b,w])=>[...local(a,b),w])
 return {...h,yaw:prior.yaw,parts:prior.parts,world:old,local,drive:{...d,line,
   u:prior.u,v:prior.v,wing:prior.parts[1],mail:local(...h.world(...d.mail))}}
}
export const entry4591={i:0,l:P[11][0],r:P[10][0],side:0,u:axis,d:wall,
 base:world(axis,wall),step:world(axis,wall+.72),depth:.72}
export const stairs4591=[[axis-.695,axis+.695,wall,wall+.72,front.y]]

// Exact stations at changes of grade along a straight section of the
// garage weatherstrip. Match the terrain's 3 m x, z and x+z triangle cuts.
export function seal4591(){
 const {w,u,v,a}=garage
 const at=t=>world(u+t*Math.cos(a)-.039*Math.sin(a),v+t*Math.sin(a)+.039*Math.cos(a))
 const axes=([x,z])=>[x,z,x+z]
 const A=axes(at(-w/2)),B=axes(at(w/2)),cuts=[-w/2,w/2]
 for(let i=0;i<3;i++){
   let l=Math.min(A[i],B[i]),r=Math.max(A[i],B[i])
   for(let k=(Math.floor(l/3)+1)*3;k<r;k+=3)cuts.push(w*((k-A[i])/(B[i]-A[i])-.5))
 }
 return cuts.sort((a,b)=>a-b).map(t=>[t,height(...at(t))+.026-base])
}

export function approach4591(m,detail=true){
 const linen='#ebe4d4',shade='#bab3a5',chalk='#f6efe2',milk='#d7d1c2',bronze='#554437'
 const coal='#292a2c',red='#713827',redEdge='#9b5036',dark='#421f1a',glass='#ffff00'
 const rect=(u,h,w,b,v)=>[[u-w/2,h-b/2,v],[u+w/2,h-b/2,v],[u+w/2,h+b/2,v],[u-w/2,h+b/2,v]]
 const panel=(u,h,w,b,v,col)=>m.quad(...rect(u,h,w,b,v),col)
 function raised(u,h,w,b,v,edge,flat,tint){
   const a=rect(u,h,w,b,v),q=rect(u,h,w-2*edge,b-2*edge,v+.017)
   if(detail)for(let i=0;i<4;i++)m.quad(a[i],a[(i+1)%4],q[(i+1)%4],q[i],tint)
   m.quad(...(detail?q:rect(u,h,w,b,v+.003)),flat)
 }
 function frame(o){
   const {u,v,w,h,a,y}=o,[a1,b1]=world(u,v)
   m.frame(a1,base,b1,yaw+a)
   for(const sign of [-1,1]){
     const edge=sign*(w/2+.031)
     const low=o===garage?ground(u+edge,v)-.04:y
     if(!detail)panel(edge,(low+h+y)/2,.127,y+h-low,.07,linen)
     else m.box(edge,(low+h+y)/2,.022,.127,y+h-low,.096,linen)
     if(detail){
       m.box(edge+sign*.046,(low+h+y)/2,.076,.017,y+h-low,.014,milk)
       m.box(edge-sign*.053,(low+h+y)/2,.071,.014,y+h-low,.01,chalk)
     }
   }
   if(!detail)panel(0,y+h+.041,w+.219,.137,.077,linen)
   else m.box(0,y+h+.041,.028,w+.219,.137,.098,linen)
   if(detail)m.box(0,y+h+.126,.051,w+.257,.032,.146,chalk)
 }
 // A soft ivory diffuser in a bronze square lantern. No new light sources.
 function lantern(u,h,v,scale=1){
   if(!detail){m.box(u,h,v,.173*scale,.274*scale,.173*scale,bronze);return}
   const band=(r,y)=>[[-r,-r],[-r,r],[r,r],[r,-r]].map(([x,z])=>[u+x*scale,h+y*scale,v+z*scale])
   let q
   for(const [r,y,tint] of [[.049,-.166],[.093,-.12,bronze],[.085,.106,'#e7cea0'],[.116,.115,coal],[.032,.198,bronze]]){
     const next=band(r,y)
     if(q)for(let j=0;j<4;j++){
       const k=(j+1)%4
       m.quad(q[j],q[k],next[k],next[j],tint)
       if(tint==='#e7cea0'&&detail)m.rod(q[j],next[j],.008,.008,coal,4)
     }
     else m.quad(...next.slice().reverse(),coal)
     q=next
   }
   m.quad(...q,coal)
 }
 function lamp(u,h){
   if(!detail)return
   m.box(u,h,.054,.098,.234,.085,bronze)
   m.box(u,h-.1,.113,.056,.055,.142,coal)
   lantern(u,h,.178,.84)
 }
 // Precast stoop. Continue the faces into the grade and close the underside.
 m.frame(x,base,z,yaw)
 for(const [l,r,t,b,h] of stairs4591){
   const q=[[l,h,t],[l,h,b],[r,h,b],[r,h,t]]
   const bed=Math.min(...q.map(([u,,v])=>ground(u,v)))-.08
   for(const i of [0,1,2,2,3,0]){
     const [u,y,v]=q[i]
     m.pos.push(...m.point(u,y,v));m.col.push(-30,u/2.41,v/2.41)
   }
   const row=y=>q.map(([u,,v])=>[u,y,v])
   const lo=row(bed),lip=row(h-.039)
   for(let j=0;j<3;j++){
     m.quad(lo[j],lo[j+1],lip[j+1],lip[j],'#a19b8f')
     m.quad(lip[j],lip[j+1],q[j+1],q[j],'#c1bbaf')
   }
   m.quad(...lo.reverse(),'#91887c')
 }
 // Front door with two long fields below a three-light sash.
 frame(front)
 const {y,w,h}=front
 if(!detail)panel(0,y+h/2,w-.04,h-.018,-.052,red)
 else m.box(0,y+h/2,-.082,w-.04,h-.018,.06,red)
 if(detail)m.box(0,y+.019,-.006,w-.056,.038,.193,shade)
 for(const sign of [-1,1]){
   raised(sign*.216,y+.699,.382,1.079,-.051,.033,redEdge,dark)
   if(detail)panel(sign*.216,y+.699,.266,.971,-.033,red)
   if(detail)panel(sign*.388,y+1.661,.026,.625,-.023,redEdge)
   if(detail)panel(sign*.131,y+1.661,.026,.599,-.023,redEdge)
   lamp(sign*.78,y+1.621)
 }
 panel(0,y+1.661,.763,.597,-.029,glass)
 if(detail)for(const d of [-1,1])m.box(0,y+1.661+d*.306,-.035,.804,.036,.033,redEdge)
 if(detail){
   m.box(.448,y+.984,-.043,.066,.217,.027,bronze)
   m.rod([.448,y+.944,-.046],[.448,y+.944,.039],.024,.021,'#b08b51',8)
   m.rod([.448,y+.944,.039],[.329,y+.944,.039],.019,.014,'#c5a376',8)
   m.rod([.448,y+1.037,-.043],[.448,y+1.037,-.012],.023,.023,'#b08b51',8)
 }
 // Five-bay sectional door. The jamb is level but the asphalt climbs
 // towards the right. Fit the kick plate and rubber sweep to that slope.
 frame(garage)
 const a=garage.w,b=garage.y+garage.h,low=garage.y+.149
 if(detail)m.box(0,(low+b)/2,-.064,a-.028,b-low,.104,'#b2ac9f')
 else panel(0,(low+b)/2,a-.028,b-low,.0245,linen)
 const cuts=seal4591()
 for(let j=1;j<cuts.length;j++){
   const [l,p]=cuts[j-1],[r,q]=cuts[j]
   m.quad([l,p-.016,.039],[r,q-.016,.039],[r,q+.031,.039],[l,p+.031,.039],coal)
   m.quad([l,p+.031,.039],[r,q+.031,.039],[r,q+.031,.021],[l,p+.031,.021],bronze)
   m.quad([l,p+.031,.021],[r,q+.031,.021],[r,low,.021],[l,low,.021],milk)
 }
 const row=(b-low)/4,step=(a-.16)/5
 for(let j=0;j<4;j++){
   const center=low+(j+.5)*row
   if(detail)m.box(0,center,.001,a-.057,row-.014,.047,linen)
   for(let i=-2;i<=2;i++){
     const u=i*step
     if(j===3){
       if(detail)panel(u,center,.804,.299,.026,bronze)
       panel(u,center,.767,.259,.028,glass)
       if(detail)for(let k of [-1,1])m.box(u+k*.129,center,.035,.022,.26,.019,milk)
     }else if(detail)raised(u,center,step-.121,row-.134,.025,.033,'#e0dbcd',shade)
   }
 }
 for(const pos of [-2.8,2.79])lamp(pos,garage.y+1.71)
 if(detail)m.box(0,low+.139,.052,.154,.026,.032,bronze)
 // LIGHT 4700. Two returns at 2.21 and 2.29 over surveyed ground .78.
 // Re-anchor at the rendered lawn. The shape is illustrative.
 const [lx,lz]=light
 m.frame(lx,height(lx,lz),lz,yaw)
 if(detail)m.box(0,.107,0,.163,.31,.163,bronze)
 m.box(0,.605,0,.087,1.436,.087,coal)
 if(detail)m.box(0,1.182,0,.139,.072,.139,bronze)
 lantern(0,1.302,0)
 m.frame()
}
