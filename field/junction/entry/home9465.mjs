// 9465. West corner of Main and South Whitney. See NOTE9465.md for
// registered structure, dual flues and assumptions about the veranda.
import survey from './record9465.json' with {type:'json'}
import {height} from '../../../graded-height.mjs'
import {pane} from '../../../loop-detail.mjs'
const {origin:[X,Z],angle,walk,features,planes}=survey
const C=Math.cos(angle),S=Math.sin(angle)
const world=(u,v)=>[X+C*u-S*v,Z+S*u+C*v]
const Y=height(...world(...walk)),ring=features[9465].uv
export const solids9465=()=>[[505.8,1607.35,23,24,angle,features[9465].xz.slice(0,-1).flat()]]
const surfaces=Object.fromEntries(Object.entries(planes).map(([key,{abc:[a,b,c]}])=>[key,([u,v])=>a*u+b*v+c]))
const {mainW,mainE,tailW,tailE,wingN,wingS,dormerW,dormerE,porchN,porchE,apronN,bayS}=surfaces
const main=[mainW,mainE],tail=[tailW,tailE],wing=[wingN,wingS],dormer=[dormerW,dormerE]
const top=(keys,p)=>Math.min(...keys.map(h=>h(p)))
const cut=(ring,test)=>{
 const result=[]
 for(let i=0;i<ring.length;i++){
  const A=ring[i],B=ring[(i+1)%ring.length],a=test(A),b=test(B)
  if(a<=0)result.push(A)
  if(a*b<0)result.push(A.map((t,k)=>t+(B[k]-t)*a/(a-b)))
 }
 return result
}
const rect=(x,v,u,w)=>[[x,v],[x,w],[u,w],[u,v]]
export function home9465(m){
 const frame=(u=0,v=0,a=0)=>{const [x,z]=world(u,v);m.frame(x,Y,z,angle+a)}
 const box=(...args)=>m.box(...args)
 const ivory='#e9e2cd',sill='#d0cabc',zinc='#898b86',tin='#b0aba0',wood='#a29c83'
 const iron='#32393b',mahogany='#713d38',stone='#837c6e',bronze='#684c3a',lead='#57585a'
 const lap=['#a5b19e','#a7b09e','#a3ae9c','#a7b09f','#a4af9e']
 const rod=(a,b,r,c=ivory,n=6)=>m.rod(a,b,r,r,c,n)
 // Build panel faces directly from the registered planes. The dormer is
 // cropped at both valleys. Roof UVs follow the actual fall of each plane.
 const tap=(p,h,dy=0)=>[p[0],h(p)+dy,p[1]]
 function slope(q,h,edge=()=>false){
  if(q.length<3)return
  const origin=h([0,0]),a=h([1,0])-origin,b=h([0,1])-origin,w=Math.hypot(a,b)
  for(let j=2;j<q.length;j++){
   const tri=[q[0],q[j-1],q[j]]
   for(const p of tri){
    const [u,v]=p
    m.pos.push(...m.point(...tap(p,h)))
    m.col.push(-10,(b*u-a*v)/w/5.68,(a*u+b*v)/w*Math.hypot(w,1)/6.42)
   }
   m.tri(...tri.reverse().map(p=>tap(p,h,-.153)),sill)
  }
  for(let j=0;j<q.length;j++){
   const A=q[j],B=q[(j+1)%q.length],l=Math.hypot(A[0]-B[0],A[1]-B[1])
   if(l<.002)continue
   if(!edge(A,B))continue
   m.quad(tap(A,h),tap(A,h,-.153),tap(B,h,-.153),tap(B,h),ivory)
   rod(tap(A,h),tap(B,h),.029,lead)
   if(Math.abs(h(A)-h(B))<.13*l)rod(tap(A,h,-.085),tap(B,h,-.085),.07,sill,8)
  }
 }
 function gable(q,keys,hidden=[],valley=null){
  for(const h of keys){
   const k=keys.find(j=>j!==h)
   let poly=cut(q,p=>h(p)-k(p))
   if(valley)poly=cut(poly,p=>valley(p)-h(p))
   slope(poly,h,(A,B)=>{
    for(const g of [k,valley]){
     if(g&&Math.abs(h(A)-g(A))+Math.abs(h(B)-g(B))<.0001){
      if(g===valley||h===keys[0])rod(tap(A,h),tap(B,h),g===valley?.037:.056,lead)
      return false
     }
    }
    return !hidden.some(([i,t])=>Math.abs(A[i]-t)+Math.abs(B[i]-t)<.0001)
   })
  }
 }
 frame()
 gable(rect(-.216,2.199,7.716,11.771),main)
 gable([[-3.69,11.095],[-4.198,22.017],[2.975,22.017],[2.975,11.095]],tail)
 gable(rect(7.474,6.474,14.326,11.735),wing,[[0,7.474]])
 gable(rect(7.901,6.405,11.598,9.436),dormer,[],wingN)
 slope(rect(2.761,11.43,10.398,13.62),bayS,(A,B)=>A[1]+B[1]>22.87)
 slope(rect(9.737,4.593,13.919,6.69),apronN,(A,B)=>A[1]+B[1]<13.37)
 // Fan the low northern roof over the four surveyed chamfers.
 const corner=ring.slice(13,18)
 const split=u=>porchN([u,2.414])-porchE([u,2.414])
 const knee=[split(0)/(split(0)-split(1)),2.414]
 const k=top([porchE,porchN],knee)
 const eaves=corner.map(([u,v],i)=>i===0?porchN([u,v]):i===4?porchE([u,v]):3.208-.013*i)
 slope([[-.139,-.012],[-.139,2.414],knee,corner[0]],porchN,(a,b)=>a[1]+b[1]<.01||a[0]+b[0]<0)
 slope([knee,[knee[0],6.672],[9.792,6.672],corner[4]],porchE,(a,b)=>a[0]+b[0]>19.58)
 for(let j=0;j<4;j++){
  const A=corner[j],B=corner[j+1]
  const [a,b]=A.map((x,i)=>x-knee[i]),[c,d]=B.map((x,i)=>x-knee[i]),det=a*d-b*c
  const h=([u,v])=>k+(((u-knee[0])*d-(v-knee[1])*c)*(eaves[j]-k)+((v-knee[1])*a-(u-knee[0])*b)*(eaves[j+1]-k))/det
  slope([A,knee,B],h,(a,b)=>a===B&&b===A)
  rod(tap(A,h),tap(knee,h),.029,lead)
  if(j===3)rod(tap(B,h),tap(knee,h),.029,lead)
 }
 // Clapboards rise from painted foundation boards. Each panel is clipped
 // against its rake before the corner board or opening is applied.
 function wall(A,B,keys,base=.385,tone=lap){
  const [x,z]=A,[a,b]=B,dx=a-x,dz=b-z,w=Math.hypot(dx,dz)
  frame(x,z,Math.atan2(dz,dx))
  const uv=t=>[x+dx*t/w,z+dz*t/w]
  const foot=Math.min(...[A,B].map(p=>height(...world(...p))-Y))-.375
  box(w/2,(base+foot)/2,-.094,w,base-foot,.192,stone)
  box(w/2,base-.067,.019,w,.136,.058,wood)
  const at=(t,y)=>[t,y,.025]
  for(let i=0;i<90;i++){
   const y=base+i*.137
   let q=[[0,y],[w,y],[w,y+.137],[0,y+.137]]
   for(const h of keys)q=cut(q,([t,r])=>r+.078-h(uv(t)))
   if(q.length<3)break
   const p=([t,r])=>[t,r,.025-(r-y)*.119]
   for(let j=2;j<q.length;j++)m.tri(p(q[0]),p(q[j-1]),p(q[j]),tone[(i*3+Math.floor(i/4))%tone.length])
   let bottom=q.filter(a=>Math.abs(a[1]-y)<.00001).map(a=>a[0])
   if(bottom.length===2){
    const [l,r]=bottom.sort((a,b)=>a-b)
    if(r-l>.003)m.quad([l,y,.008],[r,y,.008],at(r,y),at(l,y),'#6d796d')
   }
  }
  for(const t of [.043,w-.043]){
   const h=top(keys,uv(t))-.114
   box(t,(base+h)/2,.027,.121,h-base,.065,ivory)
  }
 }
 const A=[.004,2.397],B=[7.523,2.397],D=[.004,11.49],E=[7.523,11.49]
 wall(B,A,main)
 wall(A,D,main)
 wall(D,E,main)
 wall(E,B,main)
 wall(ring[3],[7.495,6.658],wing,.314)
 wall(ring[4],ring[3],wing,-1.294)
 wall([7.495,11.505],ring[4],wing,-1.294)
 wall(ring[7],ring[6],[bayS],-1.371)
 wall(ring[6],ring[5],[bayS],-1.371)
 wall(ring[9],ring[8],tail,-1.281)
 wall(ring[10],ring[9],tail,-.872)
 wall(ring[8],ring[7],tail,-1.273)
 wall([.03,11.279],ring[10],tail,-.508)
 // The triangular face over the east return rises above the shed eave.
 frame(9.825,6.608,Math.PI)
 const run=(h,x)=>h([9.825-x,6.608])
 const mid=(run(dormerE,0)-run(dormerW,0))/(run(dormerW,1)-run(dormerW,0)-run(dormerE,1)+run(dormerE,0))
 const hill=t=>Math.min(run(dormerE,t),run(dormerW,t))-.093
 const ridge=[mid,hill(mid),0],left=[-1.55,hill(-1.55),0],right=[1.55,hill(1.55),0]
 m.tri(left,right,ridge,'#9ea894')
 m.quad([-1.55,4.54,0],[1.55,4.54,0],right,left,'#9ea894')
 frame()
 // Painted wooden casing, shaped cap, putty and independent pane shaders.
 function casing(w,h,y){
  box(0,y,.041,w+.217,h+.175,.025,'#53594e')
  for(const s of [-1,1]){
   box(s*(w+.093)/2,y,.073,.111,h+.19,.096,ivory)
   box(0,y+s*(h+.049)/2,.068,w,.062,.072,sill)
  }
  box(0,y-h/2-.079,.096,w+.298,.066,.174,sill)
  box(0,y+h/2+.086,.076,w+.259,.081,.109,ivory)
  box(0,y+h/2+.148,.086,w+.301,.041,.143,sill)
 }
 function sash(u,v,q,y,w=.918,h=1.249,N=1){
  frame(u,v,q*Math.PI/2)
  casing(w,h,y)
  for(let j=0;j<N;j++){
   const l=w/N,x=(j-(N-1)/2)*l
   pane(m,x,y,.068,l,h)
   box(x,y,.095,l,.049,.046,ivory)
   for(const side of [-1,1])box(x+side*l/6,y+h*.25,.089,.022,h*.47,.02,sill)
   box(x,y+h*.226,.094,l,.022,.021,sill)
   box(x,y-h*.25,.089,.019,h*.478,.021,sill)
   if(j>0)box(x-l/2,y,.101,.071,h,.074,ivory)
  }
 }
 for(const u of [1.392,3.711,5.942]){
  sash(u,2.397,2,4.948,1.043,1.437)
  if(u<5)sash(u,2.397,2,1.752,1.142,1.461)
 }
 sash(3.666,2.397,2,6.995,1.106,.812,2)
 for(const v of [3.691,6.179,9.815]){
  sash(.004,v,1,4.947,.936,1.336)
  sash(.004,v,1,1.806,.936,1.425)
  if(v<7)sash(7.523,v>5?5.722:v,3,4.939,.948,1.401)
 }
 sash(7.523,4.51,3,1.791,1.664,1.382,2)
 sash(9.825,6.607,2,5.092,.677,.689)
 sash(11.028,6.658,2,1.748,.89,1.176)
 sash(8.784,6.658,2,1.846,1.242,1.294,2)
 for(const v of [7.946,10.274]){
  sash(14.123,v,3,3.517,.971,1.215)
  sash(14.123,v,3,.912,.971,1.317)
  sash(14.123,v,3,-.857,.741,.548)
 }
 sash(14.123,9.051,3,4.912,.689,.582)
 sash(12.12,11.505,0,3.261,1.356,1.204,2)
 sash(12.17,11.505,0,.775,.956,1.066)
 for(const u of [1.65,4.31,6.362])sash(u,11.49,0,4.965,.957,1.282)
 for(const u of [4.337,7.153,9.053])sash(u,13.453,0,1.592,1.067,1.32)
 for(const v of [15.318,17.419,20.126])sash(2.781,v,3,.105,.979,1.059)
 sash(-.926,21.821,0,.957,1.79,1.462,2)
 for(const v of [13.262,16.493,19.578]){
  const t=(v-ring[10][1])/(ring[9][1]-ring[10][1])
  sash(ring[10][0]+t*(ring[9][0]-ring[10][0]),v,1.02975,.651,.831,1.141)
 }
 // Contrasting frieze under the principal gables. Boxed return ends
 // and shallow shadow lines carry round the corner boards.
 for(const [u,v,q,len,level]of [[7.523,2.397,2,7.519,5.914],
    [14.123,11.505,3,4.847,4.344],[.004,11.49,0,7.519,5.892]]){
  frame(u,v,q*Math.PI/2)
  box(len/2,level,.072,len+.123,.094,.122,sill)
  box(len/2,level+.068,.073,len+.171,.041,.163,ivory)
  for(const x of [.16,len-.16]){
   box(x,level+.132,.112,.521,.095,.208,ivory)
   box(x,level+.198,.107,.57,.041,.236,lead)
   for(const side of [-1,1])box(x+.106*side,level-.103,.094,.065,.108,.123,sill)
  }
 }
 frame()
 // Shadowed vents in the rear plinth above the downhill ground.
 for(const x of [3.86,6.761,8.895]){
  box(x,-.887,13.482,.693,.317,.063,iron)
  for(let i=0;i<5;i++)box(x,-1.008+.058*i,13.519,.732,.031,.069,zinc)
 }

 function entrance(u,v,y){
  frame(u,v,Math.PI)
  casing(.99,2.118,y+1.059)
  box(0,y+1.06,.082,.994,2.128,.057,mahogany)
  for(const s of [-1,1]){
   box(s*.221,y+.467,.109,.381,.687,.043,'#5d302d')
   box(s*.221,y+.467,.128,.33,.632,.042,'#864b3f')
  }
  pane(m,0,y+1.481,.132,.748,1.016)
  for(const s of [-1,1]){
   box(s*.39,y+1.481,.147,.048,1.062,.03,ivory)
   box(0,y+1.481+s*.521,.144,.761,.048,.031,ivory)
   box(0,y+1.481+s*.162,.145,.73,.022,.024,sill)
  }
  box(0,y+1.481,.148,.021,1.016,.02,sill)
  box(-.407,y+.96,.141,.088,.211,.035,bronze)
  m.ball(-.407,y+.96,.217,.041,.041,.041,'#bf9254')
  box(0,y+.015,.133,1.133,.041,.196,tin)
  box(-.792,y+1.629,.117,.11,.268,.171,iron)
  box(-.792,y+1.646,.203,.153,.237,.145,'#efdbac')
  m.rod([-.792,y+1.775,.203],[-.792,y+1.882,.203],.152,.027,iron,8)
  for(const s of [-1,1])box(-.792+s*.075,y+1.645,.273,.015,.241,.019,iron)
 }
 entrance(5.604,2.397,.544)
 entrance(12.216,6.658,.433)
 frame()
 // Segmental veranda, projected around the surveyed curved front instead
 // of replacing the corner with a rectangular porch or an enlarged solid.
 const deck=.498
 function plinth(poly,h){
  const at=([x,z],y)=>[x,y,z]
  const low=Math.min(...poly.map(p=>height(...world(...p))-Y))-.214
  for(let i=2;i<poly.length;i++)m.tri(at(poly[0],h),at(poly[i-1],h),at(poly[i],h),'#9b9487')
  // Miter the continuous sill through the five measured corner points.
  // Each pair of runs uses the same face endpoints at the bend.
  const normal=([x,z],[u,v])=>{
    const L=Math.hypot(u-x,v-z)
    return [(z-v)/L,(u-x)/L]
  }
  const bevel=poly.map((p,i)=>{
    const a=normal(poly[(i+poly.length-1)%poly.length],p),b=normal(p,poly[(i+1)%poly.length])
    const k=.083/(1+a[0]*b[0]+a[1]*b[1])
    const side=s=>[p[0]+s*k*(a[0]+b[0]),h-.063,p[1]+s*k*(a[1]+b[1])]
    return [at(p,h+.02),side(1),at(p,h-.146),side(-1)]
  })
  for(let i=0;i<poly.length;i++){
   const a=poly[i],b=poly[(i+1)%poly.length]
   if(Math.hypot(a[0]-b[0],a[1]-b[1])<.01)continue
   m.quad(at(a,h),at(a,low),at(b,low),at(b,h),stone)
   const n=bevel[i],r=bevel[(i+1)%poly.length]
   for(let k=0;k<4;k++)m.quad(n[k],n[(k+1)%4],r[(k+1)%4],r[k],sill)
  }
 }
 plinth([ring[12],[0,2.38],[7.539,2.38],...corner.slice().reverse()],deck)
 plinth([[7.532,2.39],[7.532,6.645],[9.78,6.645],[9.78,2.558]],deck-.003)
 plinth([[9.778,4.754],[9.778,6.639],[13.731,6.639],[13.731,4.754]],deck-.118)
 const track=[[.117,2.235],[.117,.119],[2.409,.119],[4.843,.119],[6.366,.119],[7.992,.331],[9.234,1.445],[9.658,2.612],[9.658,4.844],[11.665,4.844],[13.605,4.844],[13.605,6.51]]
 const head=([u,v])=>u>9.69?apronN([u,v])-.254:v<2.5?Math.min(3.05,porchN([u,v])-.276):porchE([u,v])-.258
 for(let i=0;i<track.length;i++){
  const p=track[i],[u,v]=p,y=i>8?deck-.118:deck,H=head(p)
  frame()
  box(u,(y+H)/2,v,.144,H-y,.144,ivory)
  for(const [w,d,a]of [[.207,.468,y+.234],[.248,.059,y+.493],[.214,.106,H-.086],[.267,.051,H-.027]])box(u,a,v,w,d,w,ivory)
  if(!i)continue
  const prev=track[i-1],dx=u-prev[0],dz=v-prev[1],len=Math.hypot(dx,dz)
  frame(...prev,Math.atan2(dz,dx))
  const l=head(prev)
  rod([0,l,0],[len,H,0],.115,ivory,4)
  rod([0,l-.074,0],[.283,l-.028,0],.069,sill,4)
  for(const [a,b]of [[0,1],[len,-1]])rod([a,l+(H-l)*a/len-.398,0],[a+b*.338,l+(H-l)*a/len-.051,0],.053,ivory,5)
  if(i===4)continue
  for(const [h,w,t,c]of [[.114,.083,.079,sill],[.827,.093,.095,ivory],[.897,.134,.045,sill]])box(len/2,y+h,0,len,t,w,c)
  const n=Math.max(2,Math.round(len/.129))
  for(let j=1;j<n;j++)box(j*len/n,y+.467,0,.037,.628,.037,ivory)
  for(let j=1;j<len/.148;j++)box(j*.148,y-.205,-.046,.081,.211,.026,'#736d64')
 }
 // Survey 5122 ends on the north boundary at U 5.04..6.17. Low
 // returns at V −.64 and −.41 resolve two treads before the deck lip.
 frame()
 function tread(a,b,h){
  const corners=rect(4.974,a,6.234,b)
  const vertex=(p,i)=>[p[0],i,p[1]]
  for(let k=0;k<4;k++){
   const p=corners[k],q=corners[(k+1)%4]
   m.quad(vertex(p,h),vertex(p,-.102),vertex(q,-.102),vertex(q,h),stone)
  }
  for(const idx of [0,1,2,2,3,0]){
   const p=corners[idx]
   m.pos.push(...m.point(...vertex(p,h)))
   m.col.push(-6,p[0]/2.68,p[1]/2.68)
  }
 }
 tread(-.863,-.551,.199)
 tread(-.551,-.021,.351)
 for(const u of [4.927,6.281]){
  rod([u,.011,-.741],[u,1.097,-.741],.032,iron)
  rod([u,.378,-.078],[u,1.361,-.078],.033,iron)
  rod([u,1.054,-.855],[u,1.41,.044],.043,iron)
  rod([u,.473,-.741],[u,.704,-.078],.025,iron)
 }
 // The rear wedge and porch apron sit over the lower grade. Low-level
 // sash heads check against the slopes, and a water table breaks the base.
 for(const [x,z,a,w,h]of [[14.123,11.505,3,4.84,-.379],[7.519,11.505,0,6.602,-.472],[2.788,13.453,0,7.445,-.292]]){
  frame(x,z,a*Math.PI/2)
  box(w*.5,h,0,w,.096,.083,sill)
 }
 frame()
 function stack(u,v,w,d,l,h){
  box(u,(l+h)/2,v,w,h-l,d,'#985940')
  for(let y=l+.09;y<h-.084;y+=.081)box(u,y,v,w+.006,.009,d+.006,'#b08672')
  for(const [a,k,c]of [[h-.179,.054,'#8e513e'],[h-.098,.095,'#9e6753'],[h-.022,.057,stone]])box(u,a,v,w+.093,k,d+.088,c)
  for(const side of [-1,1]){
   box(u+side*w*.22,h+.029,v,w*.318,.091,d*.485,'#b07454')
   box(u+side*w*.22,h+.079,v,w*.25,.013,d*.395,iron)
  }
 }
 stack(3.619,7.406,.843,.565,8.061,9.94)
 stack(12.071,9.036,.564,.747,5.604,8.289)
 // Half-round rain leaders finish at the actual grade in this hilly lot.
 for(const [x,z,a,b,y]of [[-.081,10.955,-.222,10.955,6.089],[7.596,2.548,7.726,2.548,6.065],
  [13.938,11.601,13.938,11.74,4.402],[-.068,.211,-.151,.211,3.121],[13.764,4.932,13.908,4.932,3.102]]){
  const g=height(...world(x,z))-Y
  const low=z===2.548?3.858:g+.198
  rod([x,low,z],[x,y-.238,z],.048,sill,8)
  rod([x,y-.238,z],[a,y,b],.048,sill,8)
  rod([x,low,z],[x+1.26*(a-x),low-.086,z+1.26*(b-z)],.051,tin)
  for(const j of [low+.224,y-.384])rod([x,j,z],[x,j+.051,z],.054,zinc)
 }
 m.frame()
 return m
}
