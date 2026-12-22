// 4591. Surveyed edges and roof heights come from the shell. Except for
// the service entrance, openings and all finishes are interpretations.
// Retain the old game's ivory trim and divided lights. The wider pairs
// share a sill and cap. The narrower service wing uses fewer divisions.
import {world,ground,record,openings} from './house.mjs'
import {pane} from '../../loop-detail.mjs'

const ivory='#ebe4d4',sun='#f8f3e7',linen='#dbd4c5',shade='#a9aba2',zinc='#939287'
const graphite='#434548',clay='#a59479',bronze='#775c36'
const rolled='#ded7c8',fold='#c1bdae'
const windows=openings.filter(o=>o.type==='window')
const rear=openings.find(o=>o.type==='rear')
const view=(o)=>[o.wall,o.u,o.v,o.y].join('/')
const viewer=o=>o.wall==='ring10'||o.wall==='ring12'||o.wall==='ring14'||o.wall.startsWith('upper')

// Locate close-coupled lights along their own wall, including reversed
// rear frames. Ordinary openings stay independent. No second glass layer.
function coupled(){
 const result=[],used=new Set()
 for(const a of windows)if(!used.has(a)){
   const group=[{o:a,t:0}]
   for(const b of windows){
     if(b===a||b.wall!==a.wall||b.y!==a.y||b.h!==a.h||used.has(b))continue
     const t=(b.u-a.u)*Math.cos(a.a)+(b.v-a.v)*Math.sin(a.a)
     if(Math.abs(t)-(a.w+b.w)/2<.26)group.push({o:b,t})
   }
   group.sort((a,b)=>a.t-b.t)
   if(group.length>2)throw Error('Unexpected coupled opening at '+view(a))
   for(const {o} of group)used.add(o)
   result.push({a,group})
 }
 return result
}

// Exclude the narrow rear-facing closure on the low entry roof. Eaves
// along the same line share one extrusion. Mitre the internal turns.
function eaves(){
 const spans=record.edges.filter(e=>e.kind==='eave'||e.kind==='overlapEdge'&&Math.abs(e.start[1]-e.end[1])<.001)
   .filter(e=>Math.hypot(e.end[0]-e.start[0],e.end[2]-e.start[2])>.45)
   .map(({start:[u,h,v],end:[x,,z],face})=>{
     const w=Math.hypot(x-u,z-v)
     return {u,v,x,z,h,w,face,dx:(x-u)/w,dz:(z-v)/w}
   })
 const touches=(a,b)=>Math.hypot(a.x-b.u,a.z-b.v,a.h-b.h)<.0005
 for(const a of spans){
   if(a.skip)continue
   const next=spans.find(b=>!b.skip&&touches(a,b)&&a.dx*b.dx+a.dz*b.dz>.9999)
   if(next){a.x=next.x;a.z=next.z;a.w+=next.w;next.skip=true}
 }
 const runs=spans.filter(a=>!a.skip)
 for(const a of runs){
   const prev=runs.find(b=>touches(b,a)),next=runs.find(b=>touches(a,b))
   const mitre=b=>b?Math.round(a.dz*b.dx-a.dx*b.dz):0
   a.start=mitre(prev);a.end=mitre(next)
 }
 return runs
}
const heads=coupled()
export const gutterRuns=eaves()

export function sash(m,detail=true){
 if(record.townStructure!==4591||record.record!=='117164_906002'||!rear||windows.length!==36)
   throw Error('Check 4591 opening registration')
 const position=(u,v,y,a)=>{
   const [x,z]=world(u,v)
   m.frame(x,record.base+y,z,record.yaw+a)
 }
 const at=o=>position(o.u,o.v,o.y,o.a)
 const box=(...a)=>m.box(...a)
 const rect=(u,y,w,h,d)=>[[u-w*.5,y-h*.5,d],[u+w*.5,y-h*.5,d],[u+w*.5,y+h*.5,d],[u-w*.5,y+h*.5,d]]
 const face=(u,y,w,h,d,c)=>m.quad(...rect(u,y,w,h,d),c)
 function mould(u,y,w,h,rings){
   let prev
   for(const [t,d,c] of rings){
     const q=rect(u,y,w-2*t,h-2*t,d)
     if(prev)for(let i=0;i<4;i++){
       const j=(i+1)%4
       m.quad(prev[i],prev[j],q[j],q[i],c)
     }
     prev=q
   }
 }
 // Extrude a convex vertical profile. End offsets also cut the mitres.
 function profile(l,r,shape,left=0,right=0){
   const row=(x,k)=>shape.map(([h,d])=>[x+k*d,h,d])
   const a=row(l,left),b=row(r,right),n=a.length
   for(let i=0;i<n;i++){
     const j=(i+1)%n
     m.quad(a[i],b[i],b[j],a[j],shape[i][2])
   }
   for(let i=1;i<n-1;i++){
     if(!left)m.tri(a[0],a[i],a[i+1],linen)
     if(!right)m.tri(b[0],b[i+1],b[i],linen)
   }
 }
 // Thin muntins are three-sided, with both ends let into the rails.
 function bar(u,y,d,w,h){
   const n=rect(u,y,w,h,d),b=rect(u,y,w,h,d-.026)
   m.quad(...n,ivory)
   for(const i of w<h?[1,3]:[0,2]){
     const j=(i+1)%4
     m.quad(b[i],b[j],n[j],n[i],i===0?shade:linen)
   }
 }
 const roomKeys=new Set()
 function light(o){
   at(o)
   const {w,h}=o,H=h*.5,front=viewer(o)
   const casing=front?ivory:rolled
   // Back of the cut wall is -167 mm. A single full-height glass ID
   // behind the stepped tracks keeps the interior continuous as you move.
   // Use height above the house datum rather than relative height
   // inside the jamb, so stacked windows get independent roller shades.
   const first=m.col.length
   position(o.u,o.v,0,o.a)
   pane(m,0,o.y+H,-.078,w-.106,h-.106)
   at(o)
   const raw=Math.floor(m.col[first+1])
   let key=raw
   while(roomKeys.has(key))key=(key+97)%251
   roomKeys.add(key)
   if(key!==raw)for(let i=first+1;i<m.col.length;i+=3)m.col[i]+=key-raw
   mould(0,H,w+.128,h+.128,detail?
     [[0,-.004],[0,.051,shade],[.007,.059,ivory],[.047,.059,casing],[.056,.047,sun],
      [.069,.047,linen],[.069,-.017,shade],[.113,-.017,casing],[.12,-.025,sun],
      [.12,-.065,shade],[.123,-.069,ivory],[.123,-.083,graphite]]:
     [[0,.051],[.123,.051,casing],[.123,-.083,shade]])
   const W=w-.114,service=o.wall==='ring15'||o.wall==='ring1'
   const cols=service?2:3
   // Garage gable pair and small return have a divided upper sash above
   // a clearer lower light. The taller front rooms retain six over six.
   const clearLower=o.wall==='ring14'||o.wall==='rearReturn'
   if(detail){
     for(const sign of [-1,1]){
       box(sign*(w*.5-.032),h*.25,.002,.044,H-.022,.042,casing)
       box(sign*(w*.5-.034),h*.75,-.015,.042,H-.019,.026,linen)
     }
     box(0,.042,-.002,W,.066,.047,ivory)
     box(0,h-.038,-.02,W,.053,.031,linen)
     box(0,H,-.002,W,.062,.056,casing)
     box(0,H+.021,.028,W,.016,.016,sun)
     if(front&&o.y<3){
       for(const side of [-1,1])box(w*.263*side,.053,.028,.072,.013,.017,bronze)
       box(0,H+.036,.011,.067,.019,.037,zinc)
     }
   }else face(0,H,W,.063,.026,casing)
   for(const upper of [false,true]){
      if(!upper&&clearLower)continue
      const d=upper?-.03:.003
      const lo=upper?H+.025:.059,hi=upper?h-.057:H-.025
      for(let k=1;k<cols;k++){
        const u=W*(k/cols-.5)
        if(detail)bar(u,(lo+hi)/2,d+.0155,.021,hi-lo)
        else face(u,(lo+hi)/2,.022,hi-lo,d+.0155,ivory)
      }
      if(detail)bar(0,(lo+hi)/2,d+.0195,W,.022)
      else face(0,(lo+hi)/2,W,.024,d+.0195,ivory)
   }
 }
 function stool({a,group}){
   at(a)
   const {h}=a,l=group[0].t-group[0].o.w/2,r=group.at(-1).t+group.at(-1).o.w/2
   const x=(l+r)/2,w=r-l
   if(group.length>1){
     const a=group[0].t+group[0].o.w/2,b=group[1].t-group[1].o.w/2
     if(b-a<.135)throw Error('Overlapping 4591 paired casings')
     if(detail)box((a+b)/2,h/2,.035,b-a-.121,h+.083,.038,linen)
     else face((a+b)/2,h/2,b-a-.121,h+.083,.043,linen)
   }
   if(!detail){
     face(x,-.052,w+.196,.071,.131,linen)
     face(x,h+.068,w+.179,.052,.089,ivory)
     return
   }
   // Continuous sloped weather sill with a cut back drip, eased nose
   // and head cap carried into both horns instead of per-pane copies.
   profile(l-.098,r+.098,[[-.085,.009,shade],[-.085,.134,shade],
     [-.073,.147,linen],[-.035,.147,sun],[-.026,.14,ivory],[-.01,.009,linen]])
   box(x,-.089,.115,w+.13,.012,.017,shade)
   box(x,h+.058,.051,w+.157,.044,.079,ivory)
   profile(l-.091,r+.091,[[h+.078,.007,shade],[h+.078,.103,zinc],
     [h+.095,.103,rolled],[h+.104,.007,shade]])
 }
 function service(){
   at(rear)
   const {w,h}=rear
   // White half-light service door, shallow metal threshold and two
   // dark inset panels. Keep the sill flush with the adjacent landing.
   const leaf=w-.086,y=h*.672
   if(detail)box(0,h/2,-.084,leaf,h-.03,.046,linen)
   else face(0,h/2,leaf,h-.03,-.061,linen)
   const glaze=leaf-.195
   if(detail)mould(0,y,glaze+.063,.937,[[0,-.061],[.014,-.04,ivory],[.023,-.04,sun],[.034,-.056,shade]])
   face(0,y,glaze,.871,-.055,'#ffff00')
   for(const k of [-1,1]){
     if(detail){
       box(k*glaze/6,y,-.042,.023,.879,.022,ivory)
       box(0,y+k*.145,-.039,glaze,.022,.022,ivory)
       mould(k*leaf*.225,.46,leaf*.369,.687,[[0,-.06],[.016,-.047,ivory],[.031,-.059,shade],[.048,-.053,linen]])
       face(k*leaf*.225,.46,leaf*.369-.096,.591,-.052,ivory)
       box(k*(w*.5-.019),h/2,-.028,.048,h,.12,rolled)
       box(k*(w*.5+.043),h/2,.033,.087,h-.006,.052,ivory)
     }else face(k*(w*.5+.018),h/2,.14,h,.053,ivory)
   }
   if(detail){
     box(0,.008,-.044,w,.016,.196,zinc)
     box(0,h-.022,-.036,w,.048,.135,rolled)
     box(0,h+.039,.037,w+.18,.091,.066,ivory)
     box(0,h+.09,.053,w+.219,.019,.11,zinc)
     box(-leaf*.424,.986,-.049,.054,.206,.028,bronze)
     m.rod([-leaf*.424,.96,-.046],[-leaf*.424,.96,.014],.022,.017,clay,8)
     m.rod([-leaf*.424,.96,.01],[-leaf*.307,.96,.01],.018,.014,bronze,8)
   }else face(0,h+.018,w+.18,.136,.056,ivory)
 }
 for(const o of windows)light(o)
 for(const group of heads)stool(group)
 service()
 // Rolled gutter return, folded rim and deep trough. Exposed runs
 // are independent of the canted garage and stack. The two shorter
 // gables drain on the lower roof, with no invented unsupported pipes.
 for(const g of gutterRuns){
   position(g.u,g.v,g.h,Math.atan2(g.dz,g.dx))
   if(detail){
     profile(0,g.w,[[-.145,.008,shade],[-.145,.085,fold],
       [-.12,.108,rolled],[-.077,.134,ivory],[-.057,.143,sun],
       [-.033,.143,graphite],[-.033,.008,shade]],g.start,g.end)
     profile(0,g.w,[[-.051,.137,shade],[-.051,.151,ivory],
       [-.03,.151,sun],[-.03,.137,fold]],g.start,g.end)
     const n=Math.floor((g.w-.41)/.85)+1
     for(let j=0;j<n;j++)box((j+.5)*g.w/n,-.033,.074,.026,.013,.124,zinc)
   }else{
     profile(0,g.w,[[-.145,.008,shade],[-.145,.096,rolled],
       [-.032,.149,shade],[-.032,.008,shade]],g.start,g.end)
   }
 }
 // Each collector has a measured fascia position and a separate wall
 // return. The inferred leaders follow the wall before turning out at
 // grade. Avoid the rear stairs, garage lights and front approach.
 function leader(face,u,v,edge,depth){
   const g=gutterRuns.find(t=>t.face===face&&
     Math.abs(t.dx)>.9&&u>=Math.min(t.u,t.x)&&u<=Math.max(t.u,t.x)||
     t.face===face&&Math.abs(t.dz)>.9&&v>=Math.min(t.v,t.z)&&v<=Math.max(t.v,t.z))
   if(!g)throw Error('Check downpipe position at '+face)
   const angle=Math.atan2(g.dz,g.dx)
   const over=(g.u-u)*-g.dz+(g.v-v)*g.dx
   if(Math.abs(over-edge)>.003)throw Error('Check wall setback '+face)
   position(u,v,0,angle)
   const tip=.257,finish=Math.max(ground(u,v),ground(u-g.dz*tip,v+g.dx*tip))+.139
   const above=g.h-.138,slope=over+.067,lower=above-.115-(slope-depth)
   // Flattened ribbed rectangular sections meet on shared elbow rings
   // rather than overlapping tubular rods at the angled joints.
   const chain=[[above,slope],[above-.115,slope],[lower,depth],
          [finish+.125,depth],[finish,tip-.055],[finish,tip]]
   const section=detail?[[-.035,-.031],[.035,-.031],[.045,-.022],[.045,.024],
       [.034,.033],[-.034,.033],[-.045,.024],[-.045,-.022]]:
      [[-.044,-.03],[.044,-.03],[.044,.032],[-.044,.032]]
   const rings=chain.map(([y,z],j)=>{
      const [a,b]=chain[Math.max(0,j-1)],[c,d]=chain[Math.min(j+1,chain.length-1)]
      const L=Math.hypot(d-b,a-c)
      return section.map(([x,w])=>[x,y+w*(d-b)/L,z+w*(a-c)/L])
   })
   if(!detail){
     for(let i=0;i<rings.length-1;i++){
       const a=rings[i],b=rings[i+1]
       for(let j=1;j<4;j++)m.quad(a[j],a[(j+1)%4],b[(j+1)%4],b[j],rolled)
     }
     return
   }
   for(let i=0;i<rings.length-1;i++){
     const a=rings[i],b=rings[i+1]
     for(let j=0;j<a.length;j++){
       const k=(j+1)%a.length
       m.quad(a[j],a[k],b[k],b[j],[shade,fold,rolled,sun,ivory,rolled,fold,shade][j])
     }
   }
   const tipRing=rings.at(-1)
   for(let j=1;j<tipRing.length-1;j++)m.tri(tipRing[0],tipRing[j],tipRing[j+1],graphite)
   for(const y of [lower-.273,finish+.424]){
     box(0,y,depth-.034,.137,.032,.065,zinc)
     box(0,y,depth,.095,.029,.073,rolled)
   }
 }
 leader('frontLow',11.573,6.734,.217,.083)
 leader('mainCross.left',-1.093,6.158,.251,.081)
 leader('garage.rear',-8.738,-6.146,.284,.082)
 leader('backLow',9.674,-9.891,.193,.084)
 leader('main.rear',11.28,-6.485,.239,.085)
 return m.frame()
}
