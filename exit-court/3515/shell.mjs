// 497 East Pleasant, TOA09 3515. The 24 perimeter stations and six planes
// belong to this building, as do the step returns beside the B/C overlap.
// Hardware, exposure, trim, offsets and floor heights are interpretations.
import {property3515} from './roof.mjs'
import {height} from '../../../scripts/graded-height.mjs'
const clay=['#b5a38d','#b5a38d','#b6a48e','#b4a28c','#b5a38d']
const beige=['#d1c0a7','#d1c0a7','#d2c1a8','#d0bfa6','#d1c0a7']
const trim='#bfae98',shadow='#998975',metal='#afa18d',sill=.295,pitch=.145
const entries=new Set([4,8,14])
// Station numbers follow the outward-facing course, i to i−1. Paired
// outlets split the long west eave above decks 3833, 3831 and 3828.
// Distances along local v are inferred and clear the walks and decks.
export const outlets3515=[[2,-13.90],[4,-11.356],[6,-6.622],[8,2.554],
 [10,3.059],[12,7.592],[14,12.362],[16,14.962],
 [20,10.119],[22,-9.059],[22,1.889]]

// Recover the perimeter from projected top edges. A stepped roof's two
// edge elevations can disagree while still belonging to one internal edge.
export function walls(roof,record){
 const key=p=>p[0]+' '+p[2],border=new Map()
 for(const f of roof.faces)if(f.tag==='roof'){
  for(let i=0;i<3;i++){
   const a=f.local[i],b=f.local[(i+1)%3],k=[key(a),key(b)].sort().join('/')
   if(!border.delete(k))border.set(k,{a,b,plane:f.plane})
  }
 }
 const edges=[...border.values()],next=new Map(edges.map(e=>[key(e.a),e]))
 const at=(q,[u,v])=>Math.hypot(q[0]-u,q[2]-v)<.00023
 const strips=[]
 for(const [id,origin] of record.localRing.entries()){
  let e=edges.find(q=>at(q.a,origin))
  const end=record.localRing[(id+23)%24]
  let len=0
  const parts=[]
  for(let n=0;n<edges.length;n++){
   const last=parts.at(-1)
   if(!e)throw Error('3515 incomplete perimeter '+id)
   if(last&&last.plane===e.plane)last.b=e.b
   else parts.push({...e,id})
   len+=Math.hypot(e.b[0]-e.a[0],e.b[2]-e.a[2])
   if(at(e.b,end))break
   e=next.get(key(e.b))
  }
  if(Math.abs(len-Math.hypot(origin[0]-end[0],origin[1]-end[1]))>.0004)throw Error('3515 shifted perimeter '+id)
  parts[0].first=true
  parts.at(-1).last=true
  strips.push(...parts)
 }
 if(strips.length!==26)throw Error('3515 section count')
 return strips
}

// Clip a course against top and bottom slopes. Shared sloping vertices
// stay in the surveyed wall plane, with the cap of each board recessed.
function clip(poly,side){
 const out=[]
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],u=side(...a),v=side(...b)
  if(u>=0)out.push(a)
  if(u*v<0)out.push(a.map((x,k)=>x+(b[k]-x)*u/(u-v)))
 }
 return out
}
function siding(m,at,len,low,high,light){
 const start=Math.max(0,Math.floor((Math.min(low(0),low(len))-sill)/pitch))
 const end=Math.ceil((Math.max(high(0),high(len))-sill)/pitch)
 for(let j=start;j<end;j++){
  const y=sill+j*pitch
  let poly=[[0,y],[len,y],[len,y+pitch],[0,y+pitch]]
  poly=clip(clip(poly,(s,h)=>high(s)-h),(s,h)=>h-low(s))
  // Leave a 7 mm shadow line under each exposed board edge.
  const board=(s,h)=>at(s,h+(Math.abs(h-y)<1e-7?.007:0),.024-.014*(h-y)/pitch)
  const color=(light&&j<16?beige:clay)[(j*7+Math.floor((j+5)/6))%5]
  for(let i=1;i+1<poly.length;i++){
   const [[a,b],[c,d],[e,f]]=[poly[0],poly[i],poly[i+1]]
   if(Math.abs((c-a)*(f-b)-(d-b)*(e-a))>1e-6)
    m.tri(board(a,b),board(c,d),board(e,f),color)
  }
  const edge=poly.filter(p=>Math.abs(p[1]-y)<1e-7).map(p=>p[0])
  if(edge.length>1){
   const l=Math.min(...edge),r=Math.max(...edge)
   if(r-l>.0001)m.quad(at(l,y,.01),at(r,y,.01),at(r,y+.007,.024),at(l,y+.007,.024),'#796955')
  }
 }
}

// These returns are exposed high walls above another roof, never foundation.
// At the B/C jog, one return faces north and a second faces south. Keep the
// valley end open where the fitted slopes converge. No extra roof surface.
// Place cladding above the lower plane, below the high coping. The two
// close ridges each have a small fitted reversal. The closed rim mesh
// handles those millimetres where a siding course would not fit.
export function returns3515(record){
 const [A,B,C,D]=record.sections
 const [a]=A.planes,[bw,be]=B.planes,[cw,ce]=C.planes,[d]=D.planes
 const turn=(p,q)=>(q.intercept-p.intercept)/(p.slope-q.slope)
 const rb=turn(bw,be),rc=turn(cw,ce),valley=turn(be,cw)
 return [
  [A.along[1],A.across[0],turn(a,bw),a,bw],
  [B.along[1],C.across[0],rb,bw,cw],
  [B.along[1],rb,valley,be,cw],
  [C.along[0],B.across[1],rc,ce,be],
  [C.along[0],rc,valley,cw,be],
  [10.14,rc,D.across[0],d,cw]]
}
function highWalls(m,record){
 const strips=returns3515(record)
 const line=(p,u)=>p.slope*u+p.intercept
 for(const [v,a,b,upper,lower] of strips){
  const n=Math.sign(b-a),len=Math.abs(b-a)
  const at=(x,y,d)=>[a+x*n,y,v+d*n]
  const low=x=>line(lower,a+x*n)+.055,high=x=>line(upper,a+x*n)-.119
  returnStrip(at,len,low,high)
 }
 // Across 0.24 m the west side of the high shed meets the lower C plane.
 const [, ,C,D]=record.sections
 const u=D.across[0],at=(x,y,d)=>[u-d,y,10.14+x]
 returnStrip(at,D.along[0]-10.14,()=>line(C.planes[0],u)+.055,()=>line(D.planes[0],u)-.119)
 function returnStrip(at,len,low,high){
  siding(m,at,len,low,high,false)
  let left=0,right=len
  const a0=high(0)-low(0),a1=high(len)-low(len)
  if(a0<0)left=len*a0/(a0-a1)
  if(a1<0)right=len*a0/(a0-a1)
  if(right-left<.0001)return
  const pt=(x,h,d)=>at(x,low(x)+h,d)
  m.quad(pt(left,-.056,.052),pt(right,-.056,.052),pt(right,.006,.013),pt(left,.006,.013),'#857967')
  const lip=(x,d)=>at(x,high(x)+d,.031)
  m.quad(lip(left,0),lip(right,0),lip(right,.106),lip(left,.106),trim)
 }
}

export function shell(m,record,detail=true){
 const roof=property3515(record)
 roof.appendRoof(m)
 const [X,Y,Z]=record.anchor
 m.frame(X,Y,Z,record.yaw)
 const used=new Set()
 for(const {id,a,b,plane,first,last} of walls(roof,record)){
  const len=Math.hypot(b[0]-a[0],b[2]-a[2])
  const u=(b[0]-a[0])/len,v=(b[2]-a[2])/len
  const at=(s,h,w)=>[a[0]+s*u-v*w,h,a[2]+s*v+u*w]
  const top=s=>a[1]+(b[1]-a[1])*s/len
  const grade=(s,w)=>{
    const [x,,z]=m.point(...at(s,0,w))
    return height(x,z)-Y
  }
  function face(lo,hi,w,color){
    m.quad(at(0,lo,w),at(len,lo,w),at(len,hi,w),at(0,hi,w),color)
  }
  const ground=Math.min(grade(0,0),grade(len,0),grade(len/2,0))-.24
  face(ground,sill,.006,'#8b8278')
  const entry=entries.has(id)
  if(!detail){
   if(entry)face(sill,sill+16*pitch,0,beige[1])
   face(entry?sill+16*pitch:sill,5.04,0,clay[1])
   continue
  }
  face(sill,5.04,0,shadow)
  siding(m,at,len,()=>sill,s=>top(s)-.131,entry)
  // Stop the corner posts at actual corners, never under a roof break.
  for(const start of [0,len-.1]){
    if(start===0?!first:!last)continue
    const high=Math.min(top(start),top(start+.1))-.119
    m.box(...at(start+.05,(sill+high)/2,.022),u?.10:.048,high-sill,u?.048:.10,trim)
  }
  const e=(s,d,h)=>at(s,top(s)-h,d)
  const edge=(d,h,r,k,color)=>m.quad(e(0,d,h),e(len,d,h),e(len,r,k),e(0,r,k),color)
  edge(0,0,.096,.009,'#65594d')
  edge(.096,.14,.096,.009,trim)
  edge(.096,.14,0,.14,'#ad9e88')
  for(const s of [0,len])if(s===0?first:last)m.quad(e(s,0,0),e(s,.096,.009),e(s,.096,.14),e(s,0,.14),trim)
  if(plane.slope*v<=0)continue
  edge(.09,.038,.211,.038,'#6b6257')
  edge(.211,.038,.186,.123,metal)
  edge(.186,.123,.096,.123,shadow)
  edge(.211,.038,.212,.02,trim)
  for(const s of [0,len])if(s===0?first:last)m.quad(e(s,.096,.038),e(s,.211,.038),e(s,.186,.123),e(s,.096,.123),metal)
  for(const [station,location] of outlets3515){
   if(station!==id)continue
   const t=(location-a[2])/v
   if(!(t>.12&&t<len-.12))continue
   if(used.has(location))throw Error('3515 doubled drain '+id)
   used.add(location)
   const h=top(t),foot=grade(t,.256)
   const pipe=[[.153,h-.116],[.153,h-.22],[.087,h-.34],[.087,foot+.27],[.165,foot+.14],[.256,foot+.107]]
   const point=([d,k])=>at(t,k,d)
   for(let i=1;i<pipe.length;i++)m.rod(point(pipe[i-1]),point(pipe[i]),.042,.042,metal,8)
   for(const k of [.71,2.79,h-.52])m.rod(at(t,k,.087),at(t,k+.034,.087),.046,.046,shadow,8)
  }
 }
 if(detail){
  if(used.size!==outlets3515.length)throw Error('3515 missing outlet')
  highWalls(m,record)
 }
 m.frame()
}
