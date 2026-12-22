// 10114, measured east corner of Harvard. Do not rescale. Registered 2009
// corners and ten 2015 laser fits supply the footprint, hip and lower roofs.
// See NORTH.md for uncertain fabric, openings, porch posts, flue and steps.
import footprint from './footprints.json' with {type:'json'}
import fits from './roofs.json' with {type:'json'}
import {height} from '../../../graded-height.mjs'
import {pane} from '../../../loop-detail.mjs'

const {origin:[X,Z],u:[C,S]}=footprint.frames[10114],yaw=Math.atan2(S,C)
const world=(u,v)=>[X+C*u-S*v,Z+C*v+S*u]
const Y=height(...world(16.3,-2.335))
const F=footprint.features,planes=fits[10114].planes
const profile=key=>([x,z])=>{
 const {abc:[a,b,c]}=planes[key]
 return a*x+b*z+c
}
const hip=['hipWest','hipSouth','hipEast','hipNorth']
const gar=['garageWest','garageEast'],link=['breezewayNorth','breezewaySouth']
const porch=['porchWest','porchSouth']
const top=(keys,p)=>Math.min(...keys.map(k=>profile(k)(p)))
// Retain the town outline except at the east return. The roof covers
// the two veranda stairs there. Allow the walker to reach their centers.
export const solids10114=()=>[[627,1037,20,12,yaw,[
 ...F[10114].xz.slice(0,15),world(9.555,-2.5154),world(9.555,-1.639),world(10.3316,-1.639)
].flat()]]
function clip(ring,f){
 const out=[]
 for(let i=0;i<ring.length;i++){
  const A=ring[i],B=ring[(i+1)%ring.length],a=f(A),b=f(B)
  if(a<=0)out.push(A)
  if(a*b<0)out.push(A.map((x,j)=>x+(B[j]-x)*a/(a-b)))
 }
 return out
}
export function home10114(m){
 const bone='#f2ecda',chalk='#d8d4c7',sand='#a69d89',tin='#949089',char='#404047'
 const ivy='#364e49',ash='#666662',brick='#935e48',cream=['#d6c6a5','#d2bea1','#d4c4a4','#d4c2a1','#d7c5a4']
 const frame=(x=0,z=0,q=0)=>{
  const [a,b]=world(x,z)
  m.frame(a,Y,b,yaw+q*Math.PI/2)
 }
 const box=(...args)=>m.box(...args)
 const rod=(a,b,r,col=chalk,n=6)=>m.rod(a,b,r,r,col,n)
 // Clip every roof patch to the lower envelope of the fitted planes.
 // Keep material coordinates parallel to the eave and the true pitch.
 function roof(l,n,r,s,keys,hide=[]){
  for(const key of keys){
   const h=profile(key),{abc:[a,b]}=planes[key]
   const w=Math.hypot(a,b)
   let ring=[[l,n],[l,s],[r,s],[r,n]]
   for(const k of keys)if(k!==key)ring=clip(ring,p=>h(p)-profile(k)(p))
   const at=(p,d=0)=>[p[0],h(p)+d,p[1]]
   for(let j=2;j<ring.length;j++){
    const pts=[ring[0],ring[j-1],ring[j]]
    for(const p of pts){
     m.pos.push(...m.point(...at(p)))
     m.col.push(-10,(b*p[0]-a*p[1])/w/5.68,(a*p[0]+b*p[1])/w*Math.hypot(1,w)/6.42)
    }
    m.tri(...pts.reverse().map(p=>at(p,-.155)),chalk)
   }
   for(let j=0;j<ring.length;j++){
    const A=ring[j],B=ring[(j+1)%ring.length]
    const side=[l,s,r,n].findIndex((t,k)=>Math.abs(A[k%2]-t)+Math.abs(B[k%2]-t)<.0001)
    if(side<0){
     if(B[0]>A[0]||A[0]===B[0]&&B[1]>A[1])rod(at(A),at(B),.054,char)
     continue
    }
    if(hide.includes(side))continue
    m.quad(at(A),at(A,-.155),at(B,-.155),at(B),bone)
    rod(at(A),at(B),.029,char)
    if(Math.abs(h(A)-h(B))<.145)rod(at(A,-.081),at(B,-.081),.069,chalk,8)
   }
  }
 }
 frame()
 roof(2.067,-11.115,11.073,-2.181,hip)
 roof(12.617,-10.824,19.977,-3.542,gar)
 roof(10.728,-9.893,12.882,-5.437,link,[0,2])
 roof(-.214,-2.543,10.523,.207,porch,[3])
 roof(-.214,-7.334,2.426,-2.543,['porchWest'],[1,2])
 // Straight runs in local face coordinates, lap boards raked to fit.
 function wall(u,v,q,L,keys,plinth=.512){
  frame(u,v,q)
  const uv=t=>[u+[1,0,-1,0][q]*t,v+[0,1,0,-1][q]*t]
  const ceiling=t=>top(keys,uv(t))-.079
  box(L/2,(plinth-.57)/2,-.078,L,plinth+.57,.174,'#938e80')
  box(L/2,plinth-.052,.018,L,.105,.046,sand)
  const max=Math.max(ceiling(0),ceiling(L),ceiling(L/2))+.31
  const pt=([t,y],d)=>[t,y,d]
  for(let i=0,y=plinth;y<max;i++,y+=.127){
   let r=[[0,y],[L,y],[L,y+.127],[0,y+.127]]
   for(const k of keys)r=clip(r,([t,h])=>h+.079-profile(k)(uv(t)))
   if(!r.length)break
   const p=a=>pt(a,.027-(a[1]-y)*.154)
   for(let j=2;j<r.length;j++)m.tri(p(r[0]),p(r[j-1]),p(r[j]),cream[(i*3+q)%5])
   if(r[1][0]>r[0][0]&&r[1][1]===y&&r[0][1]===y)
     m.quad(pt(r[0],.005),pt(r[1],.005),p(r[1]),p(r[0]),sand)
  }
  for(const t of [.044,L-.044]){
   const h=ceiling(t)
   box(t,(h+plinth)/2,.017,.118,h-plinth,.078,bone)
  }
 }
 wall(2.401,-2.515,0,8.339,hip)
 wall(2.401,-10.781,1,8.266,hip)
 wall(10.74,-10.781,2,8.339,hip)
 wall(10.74,-2.515,3,8.266,hip)
 wall(12.859,-3.835,0,6.874,gar,.188)
 wall(12.859,-10.537,1,6.702,gar,.345)
 wall(19.733,-10.537,2,6.874,gar,.345)
 wall(19.733,-3.835,3,6.702,gar,.345)
 wall(10.74,-5.661,0,2.119,link,.33)
 wall(12.859,-9.67,2,2.119,link,.37)
 // Traditional meeting rails, putty, projecting drip cap and sill.
 function casing(x,y,w,h){
  box(x,y,.048,w+.17,h+.17,.041,'#706a5f')
  for(const s of [-1,1]){
   box(x+s*(w+.099)/2,y,.077,.103,h+.17,.093,bone)
   box(x,y+s*(h+.055)/2,.082,w,.06,.091,chalk)
  }
  box(x,y+h/2+.081,.106,w+.253,.061,.114,bone)
  box(x,y-h/2-.084,.093,w+.292,.068,.189,chalk)
 }
 function sash(u,v,q,y,w=.89,h=1.231,pair=false){
  frame(u,v,q)
  casing(0,y,w,h)
  for(const i of pair?[-1,1]:[0]){
   const x=i*w*.25,L=pair?w*.5:w
   pane(m,x,y,.086,L,h)
   box(x,y,.111,L,.049,.046,bone)
   for(let j=1;j<=2;j++)box(x+L*(j/3-.5),y+h/4,.112,.017,h/2,.021,chalk)
   box(x,y+h/4,.11,L,.022,.021,chalk)
  }
  if(pair)box(0,y,.111,.081,h,.059,bone)
 }
 for(const x of [3.74,6.366,9.17]){
  sash(x,-2.515,0,4.427,x===6.366?.85:1.246,1.028,x!==6.366)
  if(x!==6.366)sash(x,-2.515,0,1.846,1.476,1.395,true)
  sash(x,-10.781,2,4.349,.985)
  sash(x,-10.781,2,1.882,.943,1.17)
 }
 for(const z of [-3.871,-6.152,-9.096]){
  sash(2.401,z,1,4.419,.944,1.029)
  sash(2.401,z,1,1.87,.975,1.224)
 }
 for(const z of [-4.23,-8.47])sash(10.74,z,3,4.437,.9,1.043)
 sash(10.74,-4,3,1.91,.73,1.064)
 for(const z of [-5.7,-8.88])sash(19.733,z,3,1.558,.893,.817)
 sash(11.8,-9.67,2,1.647,.969,.821)
 sash(16.29,-10.537,2,1.52,1.568,.75,true)
 function lantern(x,y){
  box(x,y,.071,.129,.224,.085,ivy)
  box(x,y,.176,.124,.184,.123,'#eacfa0')
  box(x,y-.114,.176,.15,.048,.15,char)
  m.rod([x,y+.091,.176],[x,y+.208,.176],.133,.028,char,8)
  for(const s of [-1,1])box(x+s*.06,y,.239,.013,.186,.013,char)
 }
 function door(u,v,h,w,d){
  frame(u,v)
  casing(0,h+d/2,w,d)
  box(0,h+d/2,.089,w,d,.064,ivy)
  pane(m,0,h+d*.73,.127,w*.76,d*.397)
  for(const s of [-1,1]){
   box(s*w*.383,h+d*.73,.131,.042,d*.418,.024,bone)
   box(0,h+d*(.73+s*.204),.132,w*.78,.041,.022,bone)
   box(s*w*.122,h+d*.73,.131,.023,d*.39,.021,chalk)
   box(0,h+d*(.73+s*.061),.133,w*.761,.024,.024,chalk)
   box(s*w*.2,h+d*.277,.132,w*.321,.777,.027,'#253d38')
   box(s*w*.2,h+d*.277,.145,w*.261,.71,.023,'#405954')
  }
  box(0,h+.018,.141,w+.204,.056,.194,tin)
  box(.36,h+.99,.137,.067,.186,.05,'#ab8753')
  m.ball(.36,h+.99,.184,.041,.041,.041,'#ac8154')
  lantern(-.738,h+1.739)
 }
 door(6.366,-2.515,.606,1.014,2.102)
 door(11.8,-5.661,.427,.909,1.963)
 // Separate carriage bays within the broad paved 2928 contact.
 frame(0,-3.835)
 for(const x of [14.717,17.875]){
  casing(x,1.243,2.788,2.103)
  box(x,1.243,.079,2.788,2.1,.052,'#9f9a8d')
  box(x,.186,.085,2.862,.062,.135,char)
  for(let i=0;i<4;i++){
   const y=.451+i*.525
   box(x,y,.114,2.77,.514,.044,chalk)
   for(let j=0;j<4;j++){
    const a=x+(j-1.5)*.671
    box(a,y,.141,.615,.389,.026,'#b7b29e')
    if(i===3){
     pane(m,a,y,.164,.56,.302)
     box(a,y,.167,.022,.315,.026,bone)
    }else box(a,y,.158,.551,.321,.015,'#e4dfd0')
   }
  }
  box(x,.78,.186,.161,.03,.059,char)
 }
 lantern(16.298,1.93)
 box(16.297,3.211,.066,.659,.62,.112,ash)
 for(let i=0;i<10;i++)box(16.297,2.951+i*.061,.125,.683,.036,.089,chalk)
 // Porch wraps west under two shallow sloping roof planes. The cutout to
 // the east takes the short flight down to the end of PWALK 6360.
 frame()
 function deck(l,n,r,s){
  box((l+r)/2,-.013,(n+s)/2,r-l,1.012,s-n,'#878478')
  box((l+r)/2,.500,(n+s)/2,r-l+.012,.127,s-n+.012,'#9b8b79')
  const count=Math.ceil((s-n)/.16)
  for(let i=0;i<count;i++){
   const d=(s-n)/count
   box((l+r)/2,.569,n+(i+.5)*d,r-l,.026,d-.004,i%3===0?'#968370':'#9e8b77')
  }
 }
 deck(.005,-2.51,9.643,-.008)
 deck(9.655,-1.633,10.316,-.008)
 deck(.012,-7.142,2.391,-2.522)
 // Narrow boxed posts, cap and base, turned baluster rhythm.
 const posts=[[.124,-7.04],[.124,-4.886],[.124,-2.482],[.124,-.122],[2.65,-.122],[5.182,-.122],[7.704,-.122],[10.189,-.122],[10.189,-1.496]]
 for(const [x,z]of posts){
  const h=top(porch,[x,z])
  box(x,(h+.374)/2,z,.148,h-.741,.148,bone)
  for(const [d,w,b]of [[.69,.221,.22],[.808,.248,.036],[h-.459,.208,.057],[h-.407,.265,.052]]){
   box(x,d,z,w,b,w,d<1?chalk:bone)
  }
 }
 for(let i=1;i<posts.length;i++){
  const [x,z]=posts[i-1],[u,v]=posts[i],length=Math.hypot(x-u,z-v)
  const q=x===u?(v<z?-1:1):0
  frame(x,z,q)
  box(length/2,.513,.086,length,.122,.098,chalk)
  box(length/2,.353,.043,length,.217,.063,ash)
  for(let j=1;j<length/.16;j++)box(j*.16,.353,.081,.085,.212,.022,sand)
  for(const [y,w,h,col]of [[.731,.076,.076,chalk],[1.416,.086,.087,chalk],[1.475,.125,.044,bone]])
    box(length/2,y,0,length,h,w,col)
  const n=Math.round(length/.137)
  for(let j=1;j<n;j++)box(j*length/n,1.073,0,.037,.638,.037,bone)
  frame()
  const l=top(porch,[x,z]),r=top(porch,[u,v])
  rod([x,l-.268,z],[u,r-.268,v],.155,bone,4)
 }
 const step=(x,z,w,d,h,col)=>{
   box(x,(h-.28)/2,z,w-.003,h+.279,d-.003,col)
   const A=[[x-w/2,z-d/2],[x-w/2,z+d/2],[x+w/2,z+d/2],[x+w/2,z-d/2]]
   for(let j=0;j<4;j++){
    const [u,v]=A[j],[b,c]=A[(j+1)%4]
    m.quad([u,h+.012,v],[u,h-.021,v],[b,h-.021,c],[b,h+.012,c],chalk)
   }
   for(const k of [0,1,2,2,3,0]){
    const [u,v]=A[k]
    m.pos.push(...m.point(u,h+.012,v))
    m.col.push(-6,u/2.68,v/2.68)
   }
 }
 step(9.828,-2.074,.368,.864,.399,sand)
 step(10.171,-2.074,.318,.864,.224,tin)
 step(11.807,-5.143,1.371,1.024,.38,'#9b9689')
 rod([9.374,1.49,-1.58],[10.207,1.131,-1.58],.04,ivy)
 for(const [x,h]of [[9.404,1.477],[10.177,1.147]])rod([x,.337,-1.58],[x,h,-1.58],.028,ivy)
 // East hip stack. Three elevated returns support its approximate envelope.
 box(8.907,6.912,-6.47,.457,1.486,.635,brick)
 for(let j=0;j<14;j++)box(8.907,6.491+j*.082,-6.47,.462,.007,.641,'#b6937c')
 box(8.907,7.644,-6.47,.539,.111,.702,brick)
 box(8.907,7.722,-6.47,.561,.048,.74,ash)
 box(8.907,7.749,-6.47,.337,.009,.491,char)
 for(const s of [-1,1]){
   const x=8.907+s*.23,y=top(hip,[x,-6.47])
   box(x,y,-6.47,.033,.192,.71,tin)
   const z=-6.47+s*.316
   rod([8.644,top(hip,[8.644,z])+.048,z],[9.17,top(hip,[9.17,z])+.048,z],.061,tin,4)
 }
 // Rain leaders and offsets return to the corner boards.
 for(const [x,z,u,v,h]of [
  [2.31,-10.66,2.06,-10.66,5.173],[10.79,-10.63,11.07,-10.63,5.15],
  [10.82,-2.635,11.067,-2.635,5.134],[19.806,-3.957,19.959,-3.957,2.417],
  [19.802,-10.416,19.956,-10.416,2.455],[-.042,-7.054,-.215,-7.054,3.322],
  [10.185,.058,10.185,.21,3.289]]){
   const base=height(...world(x,z))-Y
   const A=[x,base+.238,z],B=[x,h-.36,z]
   rod(A,B,.046,chalk,8)
   rod(B,[u,h-.078,v],.046,chalk,8)
   rod([u,h-.078,v],[u,h+.01,v],.049,chalk,8)
   rod(A,[u,base+.132,v],.05,tin,8)
   for(const t of [h-.49,base+.496])rod([x,t,z],[x,t+.037,z],.051,tin,8)
 }
 m.frame()
 return m
}
