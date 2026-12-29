// Local facade coordinates in metres. u runs left to right as seen from
// the street, v projects out of the wall and y is absolute survey height.
import * as T from 'three'
import {raised} from './site-tools.mjs'
import {random} from '../src/geo.js'
import {height} from './graded-height.mjs'
import {wings} from './roof-wings.mjs'
import {rooftop} from './rooftops.mjs'
import {facades,swatch,steps,shelfFronts} from './district-plan.mjs'
const stone='#c6b8a3',cream='#dfd7bf',ash='#a49a89',iron='#383735',deep='#1d2123',bronze='#956849',copper='#57817b',shadow='#50453e'
const pi=Math.PI
function panel(m,u,y,v,w,h,mat,x0,x1,y0,y1){
 const l=u-w/2,r=u+w/2,b=y-h/2,t=y+h/2
 for(const [x,z,i,j] of [[l,b,x0,y0],[r,b,x1,y0],[r,t,x1,y1],[r,t,x1,y1],[l,t,x0,y1],[l,b,x0,y0]]){
   m.pos.push(...m.point(x,z,v));m.col.push(mat,i,j)
 }
}
function flat(m,u,y,v,w,h,col){
 const l=u-w/2,r=u+w/2,b=y-h/2,t=y+h/2
 m.quad([l,b,v],[r,b,v],[r,t,v],[l,t,v],col)
}
function plaque(m,u,y,v,w,h,name){
 const {index,background}=swatch(name)
 const x=(index%4)*512,z=Math.floor(index/4)*100
 m.box(u,y,v-.052,w+.055,h+.057,.094,background)
 panel(m,u,y,v,w,h,-20,(x+7)/2048,(x+505)/2048,1-(z+95)/2048,1-(z+5)/2048)
}
function ground(m,u=0,v=.58){
 const [x,,z]=m.point(u,0,v)
 return height(x,z)+.144
}
function arch(m,u,y,v,r,d,col,scale=1){
 const at=(j,w,z)=>[u+w*Math.cos(pi*j/14),y+scale*w*Math.sin(pi*j/14),z]
 for(let j=0;j<14;j++){
   const a=at(j,r,v),b=at(j+1,r,v)
   m.quad(a,at(j,r+d,v),at(j+1,r+d,v),b,col)
   m.quad(a,b,at(j+1,r,.02),at(j,r,.02),shadow)
   m.tri([u,y,.019],at(j,r,.019),at(j+1,r,.019),'#ffff00')
 }
 m.box(u,y+(r+d*.55)*scale,v,.175,d*scale+.117,.09,cream)
}
function cornice(m,w,t,style){
 const tall=['cook','return','cutler','savings','williams','hunt','holland','bank','thompson','lincoln'].includes(style)
 const color=style==='hunt'?'#8d99a7':style==='cutler'?'#e7e5dc':
  style==='williams'||style==='savings'?'#bfc7c9':style==='thompson'?iron:style==='bookshop'?deep:style==='marsh'?ash:stone
 m.box(0,t-.057,.06,w+.09,.13,.35,color)
 if(!style)return
 m.box(0,t-.2,.055,w+.17,.087,.47,style==='marsh'?bronze:shadow)
 if(!tall)return
 m.box(0,t-.48,.046,w,.47,.14,color)
 m.box(0,t-.725,.089,w,.08,.25,ash)
 m.box(0,t-.334,.155,w+.079,.185,.46,color)
 m.box(0,t-.195,.22,w+.149,.066,.54,cream)
 const count=Math.max(2,Math.round(w/(style==='williams'||style==='hunt'?.74:1.11)))
 for(let k=0;k<count;k++){
   const u=w*((k+.5)/count-.5)
   m.box(u,t-.528,.233,.175,.177,.36,color)
   m.box(u,t-.63,.154,.133,.105,.194,cream)
 }
 if(style==='cook'||style==='hunt'){
   const W=style==='cook'?2.21:2.56
   m.tri([-W,t-.08,.19],[W,t-.08,.19],[0,t+1.23,.19],ash)
   m.tri([-W*.72,t+.037,.22],[W*.72,t+.037,.22],[0,t+.932,.22],shadow)
   for(const s of [-1,1]){
     m.rod([s*W,t-.085,.274],[0,t+1.25,.274],.145,.145,cream,8)
     m.rod([s*W,t+.03,.264],[0,t+1.37,.264],.059,.059,iron,6)
   }
   plaque(m,0,t+.214,.33,W*.83,.324,style==='cook'?'Cook’s Block   1881':'Hunt Block')
 }
}
function sash(m,u,y,w,h,id,kind,row){
 const c=kind==='hunt'||kind==='bookshop'?'#eeeae2':kind==='cutler'?'#64685f':
  kind==='marsh'||kind==='lincoln'||kind==='thompson'?iron:cream
 const archTop=kind==='savings'||(kind==='williams'&&row===2)||kind==='meeting'
 const H=h-(archTop?w*.32:0),Y=y-(h-H)*.5
 const b=Y-H*.5,t=Y+H*.5
 flat(m,u,Y,.011,w+.18,H+.171,shadow)
 flat(m,u,Y,.026,w+.1,H+.093,c)
 panel(m,u,Y,.037,w-.084,H-.102,-8,id+.004,id+.996,.01,.99)
 flat(m,u,Y-.028,.064,w,.053,c)
 if(kind==='station'||kind==='post'||kind==='postSide'||kind==='meeting'||kind==='lincoln'){
  flat(m,u,Y,.065,.034,H,c)
  for(const s of [-1,1])flat(m,u,Y+s*H*.242,.068,w,.03,c)
 }
 m.box(u,b-.068,.071,w+.33,.128,.245,kind==='bookshop'?iron:stone)
 if(archTop)arch(m,u,t+.052,.126,w*.51,.164,stone)
 else if(kind==='cutler'||kind==='hood'||kind==='cook'||kind==='return'){
   // The light-coloured block has rectangular sash and projecting hoods.
   if(kind==='cutler')m.box(u,t+.12,.135,w+.41,.178,.205,'#e4e0d5')
   m.box(u,t+.094,.081,w+.306,.135,.23,ash)
   m.box(u,t+.193,.132,w+.43,.063,.293,cream)
   for(const s of [-1,1])m.box(u+s*(w*.5+.074),t+.006,.117,.096,.142,.145,stone)
 }else if(kind!=='marsh'){
   m.box(u,t+.113,.036,w+.258,.174,.149,kind==='bookshop'?deep:stone)
 }
}
function shade(m,u,y,w,a,col){
 const striped=a===2||a===3,cover=a===4?'#2c455e':striped?'#dfd4b9':col
 const d=a===5?.89:1.21,drop=a===5?.33:.593
 const l=u-w/2,r=u+w/2,f=.32+d,b=y-drop
 const thickness=.02
 // The first triangle faces left, the second faces right. Inset only the inside face.
 for(const [x,lo,hi] of [[l,l,l+thickness],[r,r-thickness,r]]){
   m.tri([lo,y,.32],[lo,b,.32],[lo,b,f],cover)
   m.tri([hi,y,.32],[hi,b,f],[hi,b,.32],cover)
   m.rod([x,b-.36,.235],[x,b,f],.024,.024,iron,5)
 }
 m.quad([l,b,f],[r,b,f],[r,y,.32],[l,y,.32],cover)
 m.quad([l,b-thickness,f],[l,y-thickness,.32],[r,y-thickness,.32],[r,b-thickness,f],ash)
 flat(m,u,b-.079,f,w,.164,cover)
 if(!striped)return
 const n=Math.ceil(w/.268),gap=w/n
 for(let i=0;i<n;i++){
   const x=l+(i+.5)*gap,s=gap*(a===3?.091:.212),stripe=a===3?'#537165':'#65898b'
   m.quad([x-s,b+.004,f],[x+s,b+.004,f],[x+s,y+.004,.32],[x-s,y+.004,.32],stripe)
   flat(m,x,b-.076,f+.007,s*2,.16,stripe)
   m.tri([x-gap*.5,b-.16,f],[x,b-.211,f],[x+gap*.5,b-.16,f],cover)
 }
}
function lamp(m,u,y,v){
 m.rod([u,y,v],[u,y+.178,v+.35],.026,.026,bronze,6)
 m.rod([u,y+.178,v+.35],[u,y+.061,v+.46],.024,.024,bronze,6)
 m.rod([u,y+.061,v+.46],[u,y-.071,v+.46],.041,.166,bronze,10)
 m.ball(u,y-.082,v+.46,.109,.042,.109,'#f2deb2')
}
// Downtown BID retail guide, CVS listing. The parapet, canopy, glazing and
// sign follow the street photo. Bay widths and pier spacing are inferred.
// Keep the surveyed shell and the Rooms19 entrance fixed in world space.
function pharmacy(m,w,t){
 const name='CVS Pharmacy',id=swatch(name).index,frame='#193933',enamel='#e3dcca'
 const [x,,z]=m.point(0,0,0),[X,,Z]=m.point(1,0,0)
 const dx=-422.366-x,dz=1453.8-z
 const door=dx*(X-x)+dz*(Z-z),v=dz*(X-x)-dx*(Z-z)
 const base=height(-422.366,1453.8)+.10,head=base+2.35,cap=t-1.44
 const brick=(u,b,h,d,width)=>panel(m,u,b+h/2,d,width,h,-15,0,width/1.79,b/2.24,(b+h)/2.24)
 // The pavement descends sharply to the north. Run the brick down
 // past its lowest corner and return both ends into the survey wall.
 const bottom=Math.min(ground(m,-w/2),ground(m,w/2))-.53
 brick(0,bottom,t-bottom,.014,w)
 for(const s of [-1,1]){
   const end=s*(w/2-.25)
   m.box(end,(cap+bottom)/2,.299,.5,cap-bottom,.571,'#763a2d')
   brick(end,bottom,cap-bottom,.604,.5)
 }
 m.box(0,t-.045,.045,w+.06,.09,.19,iron)
 // Continuous arcade. The second interaction just north of the door
 // needs a separate clear route under the canopy.
 m.box(0,cap+.13,1.07,w,.26,2.14,enamel)
 m.box(0,cap+.258,1.08,w+.04,.054,2.21,ash)
 m.box(0,cap+.016,2.15,w,.048,.05,cream)
 for(const p of [-10.97,-3.86,2.68,10.97]){
   const b=ground(m,p,1.78)-.5
   // Carry the mortar courses around the entire shaft, including
   // the narrow faces seen from underneath the canopy.
   const ring=[[p-.255,2.035],[p+.255,2.035],[p+.255,1.525],[p-.255,1.525]]
   for(let i=0;i<4;i++){
     for(const [j,y] of [[0,b],[1,b],[1,cap],[1,cap],[0,cap],[0,b]]){
       const [u,v]=ring[(i+j)%4]
       m.pos.push(...m.point(u,y,v))
       m.col.push(-15,(i+j)*.51/1.79,y/2.24)
     }
   }
   m.box(p,cap-.052,1.78,.58,.104,.58,stone)
 }
 // Seams of the folded fascia and the recessed fixtures behind it.
 for(let i=-4;i<=4;i++){
   flat(m,2.42*i,cap+.14,2.147,.014,.184,ash)
 }
 for(let i=-5;i<=5;i++){
   const u=i*2
   m.box(u,cap-.008,1.26,.34,.023,.34,ash)
   m.box(u,cap-.021,1.26,.276,.012,.276,'#fff5d6')
 }
 m.box(2.68,cap-.64,2.136,.085,.08,.24,iron)
 m.ball(2.68,cap-.469,2.246,.175,.175,.175,'#fff9eb',true)
 const left=door-1.125,right=door+1.125
 for(const [l,r,n] of [[-w/2+.51,left,5],[right,w/2-.51,7]]){
   const span=r-l,c=(l+r)/2,gap=span/n,sill=base+.52
   m.box(c,(cap+bottom)/2,.301,span,cap-bottom,.56,frame)
   brick(c,bottom,sill-.06-bottom,.59,span)
   m.box(c,sill-.04,.54,span,.08,.23,stone)
   for(let j=0;j<n;j++){
     const p=l+gap*(j+.5)
     panel(m,p,(sill+head)/2,.592,gap-.064,head-sill,-4,id+1000,id+1000,sill-base,head-base)
     flat(m,p,(head+cap)/2,.592,gap-.064,cap-head-.094,enamel)
     if(l<door&&(j===1||j===3)){
       flat(m,p,sill+.397,.607,gap-.125,.68,'#ae242b')
       // Original prescription cards, with a contrasting Rx mark.
       const label=(a,b,w,h)=>flat(m,p+a,sill+b,.621,w,h,'#fff9ec')
       label(-.477,.401,.049,.346)
       label(-.38,.552,.186,.044)
       label(-.38,.413,.186,.044)
       label(-.284,.481,.042,.123)
       for(const dir of [-1,1]){
         const q=(a,b)=>[p-.268+dir*a,sill+.307+b,.622]
         const pts=[q(-.104,-.09),q(-.047,-.09),q(.11,.09),q(.053,.09)]
         m.quad(...(dir<0?pts.reverse():pts),cream)
       }
       label(.203,.469,.575,.046)
       label(.13,.373,.43,.026)
       label(.167,.318,.504,.026)
     }
   }
   m.box(c,head,.59,span,.078,.085,frame)
 }
 // Glazed vestibule with two leaves, narrow stiles and a flush threshold.
 m.box(door,(cap+base-.48)/2,v/2,2.25,cap-base+.48,v-.021,frame)
 panel(m,door,base+1.175,v,2.13,2.35,-4,id+3000,id+3000,0,2.35)
 flat(m,door,(cap+head)/2,v,2.13,cap-head-.12,enamel)
 flat(m,door,base+1.175,v+.012,.06,2.35,frame)
 for(const s of [-1,1]){
   flat(m,door+s*.548,base+1.05,v+.016,1.03,.066,frame)
   flat(m,door+s*.55,base+1.51,v+.016,.24,.136,'#ebd078')
   flat(m,door+s*.55,base+1.51,v+.023,.161,.027,frame)
   flat(m,door+s*.55,base+.099,v+.014,.994,.138,iron)
   m.box(door+s*.118,base+1.125,v+.044,.031,.446,.043,stone)
 }
 m.box(door,base-.08,v-.01,2.26,.16,.175,ash)
 m.box(-4.95,t-.642,.114,6.36,1.16,.188,enamel)
 plaque(m,-4.95,t-.642,.31,6.17,1.062,name)
}
// South Pleasant looking north. The timber shop's blue quarter-round
// canopy stops over the right-hand display. Depth and drop are inferred.
function bookHood(m,l,r,y){
 const blue='#214975',d=.51
 const at=(x,i)=>[x,y-d*(1-Math.cos(i*pi/12)),.32+1.17*Math.sin(i*pi/12)]
 for(let i=0;i<6;i++){
   m.quad(at(l,i+1),at(r,i+1),at(r,i),at(l,i),blue)
   m.quad(at(l,i),at(r,i),at(r,i+1),at(l,i+1),'#162d48')
   m.tri([l,y-d,.32],at(l,i+1),at(l,i),blue)
   m.tri([r,y-d,.32],at(r,i),at(r,i+1),blue)
 }
 flat(m,(l+r)/2,y-d-.057,1.49,r-l,.12,blue)
 m.box((l+r)/2,y-d-.124,1.481,r-l,.025,.043,'#bfab76')
}
function huntFascia(m,l,r,band,high,name){
 const u=(l+r)/2,w=r-l,blue='#415366',white='#eeece4'
 // Set the panelled fascia forward of the structural piers.
 m.box(u,band,.455,w-.016,.92,.284,white)
 for(const y of [band-.37,band+.379])m.box(u,y,.584,w-.01,.111,.145,blue)
 const n=Math.round(w/1.61),gap=(w-.19)/n
 for(let i=0;i<n;i++){
   const x=l+.095+gap*(i+.5)
   flat(m,x,band,.602,gap-.111,.414,blue)
   flat(m,x,band,.612,gap-.184,.336,white)
 }
 if(name==='Collective Copies'){
   plaque(m,u,band-.432,.699,4.26,.445,name)
   return
 }
 const end=r-.555,start=r-w*.564,center=(start+end)/2
 // The canvas covers the restaurant only. Retain clearance at the uphill end.
 const y=high+.074
 shade(m,center,y,end-start,5,'#a52f39')
 for(let k=1;k<6;k++){
   const x=start+(end-start)*k/6
   m.quad([x-.012,y-.325,1.21],[x+.012,y-.325,1.21],[x+.012,y+.005,.32],[x-.012,y+.005,.32],'#8f2830')
 }
 m.box(center,band,.661,4.47,.816,.127,'#283746')
 plaque(m,center,band,.827,4.27,.635,name)
 m.ball(center,band+.475,.787,.239,.294,.061,'#df8035')
}
function shop(m,u,w,H,name,kind){
 const print=kind==='hunt'&&name==='Collective Copies'
 // Keep the packed window and entry IDs (also used to position the door).
 const {index,a,background}=swatch(kind==='hunt'&&!print?'Laughing Dog':name)
 const base=ground(m,u),h=Math.max(2.94,Math.min(H-base,4.33))
 const small=h<3.42,band=base+h-.486
 const bright=['hunt','cutler','holland','cook','return'].includes(kind)
 const trim=kind==='hunt'?'#efeee9':kind==='bookshop'?'#302e2d':bright?(kind==='cook'||kind==='return'?'#8e9896':cream):kind==='modern'?ash:background
 const line=kind==='hunt'?'#425366':kind==='cook'?iron:deep
 const l=u-w/2,r=u+w/2
 const high=band-.482
 const door=Math.min(w*.47,kind==='bank'||kind==='arcade'?2.13:1.29)
 const at=kind==='cook'&&name==='Subway'?.79:kind==='cook'?.27:index%3===0?.2:index%3===1?.71:.5
 const entry=l+door*.5+.147+(w-door-.294)*at
 const glass=(x,b,t,v,W,door=false)=>{
   const pane=index+(door?3000:shelfFronts.includes(name)?2000:1000)
   panel(m,x,(b+t)*.5,v,W,t-b,-4,pane,pane,b-base,t-base)
 }
 const top=high-base
 flat(m,u,base+top*.5-.495,.013,w,top+1,line)
 if(kind==='cutler')for(const s of [-1,1])lamp(m,u+s*.721,band+.41,.404)
 for(const [L,R] of [[l,entry-door*.5],[entry+door*.5,r]]){
  const span=R-L,x=(R+L)*.5
  if(span<.09)continue
  m.box(x,base+top*.5-.54,.148,span,top+1.083,.279,trim)
  const n=Math.max(1,Math.round(span/1.65)),gap=span/n
  for(let j=0;j<n;j++){
   const p=L+gap*(j+.5)
   if(gap<.45)continue
   flat(m,p,base+top*.5+.194,.292,gap-.047,top-.497,line)
   glass(p,base+.504,high-.124,.303,gap-.128)
   flat(m,p,base+.262,.294,gap-.142,.29,line)
   flat(m,p,base+.26,.302,gap-.182,.245,trim)
   if(print){
     const y=base+.504,h=high-.124-y
     for(let k=1;k<4;k++){
       flat(m,p+gap*(k*.25-.5),y+h/2,.331,.035,h,trim)
       flat(m,p,y+h*k/4,.339,gap-.109,.035,trim)
     }
     for(let k=0;k<4;k++){
       const x=p+gap*((k+.5)/4-.5)
       flat(m,x,y+.222,.317,gap/4-.107,.395,'#394262')
       flat(m,x,y+.337,.323,gap/4-.172,.038,'#e0dbd4')
     }
   }
  }
  m.box(x,base+.46,.293,span,.081,.165,trim)
  if(!small&&!print)m.box(x,high-.521,.299,span,.068,.087,trim)
 }
 for(const p of [l+.068,r-.068]){
   m.box(p,base+top*.5-.484,.253,.136,top+1,.254,trim)
   m.box(p,base+.132,.278,.207,.345,.311,ash)
 }
 flat(m,entry,base+top*.5,.031,door,top,trim)
 glass(entry,base+.287,high-.141,.05,door-.213,true)
 m.box(entry,base-.122,.296,door,.347,.559,ash)
 flat(m,entry,base+2.11,.063,door,.086,trim)
 flat(m,entry,base+1.511,.081,.299,.144,deep)
 flat(m,entry,base+1.511,.087,.255,.091,index%2?ash:copper)
 if(door>1.88)flat(m,entry,base+1.23,.074,.108,2.21,trim)
 m.box(entry+door*.247,base+1.052,.091,.038,.492,.073,bronze)
 if(kind==='hunt'){
   huntFascia(m,l,r,band,high,name)
   return
 }
 const limit=w-.124
 m.box(u,band,.13,w-.01,.956,.357,kind==='cook'||kind==='return'?'#955040':trim)
 m.box(u,band+.463,.231,w,.103,.425,bright?stone:iron)
 const signWidth=Math.min(limit,Math.max(2.52,Math.min(7.49,1.613+name.length*.321)))
 plaque(m,u,band+.012,.424,signWidth,Math.min(.698,Math.max(.47,signWidth*.158)),name)
 const canvas=a&&h>=3.55&&w>2.69&&kind!=='hunt'
 if(kind==='bookshop')bookHood(m,entry-.63,r-.084,high+.015)
 else if(canvas)shade(m,u,high+.03,w-.16,a,background)
 if(!small&&w>3.8&&kind!=='modern'&&index%3!==0)
  for(let i of [-1,1])lamp(m,u+i*signWidth*.356,band+.397,.401)
}
function publicFront(m,w,t,g,style){
 if(style==='station'){
   for(let j=-1;j<=1;j++){
     const u=j*w/3,b=ground(m,u)
     flat(m,u,b+1.938,.031,3.98,4.51,deep)
     for(let r=0;r<7;r++){
       const h=b+.277+r*.581
       m.box(u,h,.063,3.837,.551,.039,'#96392b')
       for(let i=-2;i<=2;i++){
         const x=u+i*.755,glass=r>=2&&r<=4
         flat(m,x,h,.087,.699,.465,glass?cream:'#752e23')
         flat(m,x,h+.012,.097,.637,.393,glass?'#ffff00':'#983c30')
       }
     }
     for(let s of [-1,1])m.box(u+s*2.04,b+1.88,.086,.128,4.691,.261,stone)
     m.box(u,b+4.243,.123,4.23,.182,.29,stone)
     arch(m,u,b+4.329,.15,1.93,.247,stone,.34)
   }
   plaque(m,0,g+5.513,.186,7.87,.62,'Amherst Fire Department')
   for(let i=-2;i<=2;i++)sash(m,i*2.667,g+7.35,1.257,2.15,22+i,style,1)
   m.box(0,t-.829,.086,w,.271,.31,cream)
   m.box(0,t-.487,.13,w,.178,.398,iron)
   return
 }
 if(style==='postSide'||style==='stone'){
   const n=style==='stone'?3:2
   for(let j=0;j<n;j++)sash(m,w*((j+.5)/n-.5),g+3.14,1.373,3.179,44+j,style,1)
   m.box(0,g+.855,.042,w,.286,.33,stone)
   m.box(0,t-1.09,.068,w,.222,.387,cream)
   return
 }
 if(style==='post'||style==='bank'){
   const isPost=style==='post'
   const n=isPost?3:5
   for(let i=0;i<=n;i++){
     const u=(i/n-.5)*(w-.739)
     m.rod([u,g+.31,.263],[u,t-1.417,.263],.353,.303,cream,12)
     for(let y of [g+.18,t-1.39])m.box(u,y,.247,.765,.362,.812,stone)
     if(i<n&&i!==Math.floor(n/2))sash(m,u+(w-.739)/n*.5,g+(t-g)*.425,(w-.739)/n-.99,(t-g)*.512,i+116,'postSide',1)
   }
   flat(m,0,g+1.61,.056,2.08,3.218,deep)
   for(let s of [-1,1]){
    flat(m,s*.492,g+1.55,.074,.92,3.088,bronze)
    flat(m,s*.492,g+1.83,.089,.767,2.13,'#ffff00')
   }
   arch(m,0,g+3.246,.199,1.012,.181,stone)
   m.box(0,t-.757,.239,w,1.016,.856,stone)
   m.box(0,t-1.217,.293,w,.122,.962,cream)
   plaque(m,0,t-.704,.784,Math.min(6.5,w*.81),.661,isPost?'US Post Office':'AmherstWorks')
   if(isPost)plaque(m,0,g+4.684,.213,3.52,.328,'AMHERST   •   MASSACHUSETTS')
 }
}
function meetingHouse(m,w,g){
 // Gray shingles and a steep gable beside the square belfry. The multi-
 // pane opening is abstract colored glass, without a copy of the artwork.
 const e=2.99,r=8.01,x=.14
 m.tri([-6.03,e,.035],[6.43,e,.035],[x,r,.035],'#b7b2aa')
 for(let s of [-1,1]){
   const a=x+s*6.43
   const A=[a,e-.035,.41],B=[x,r+.079,.41],C=[x,r+.079,-34],D=[a,e-.035,-34]
   if(s<0)m.quad(A,B,C,D,'#00ffff')
   else m.quad(D,C,B,A,'#00ffff')
   m.rod(A,B,.092,.092,iron)
   m.rod(A,D,.126,.126,cream)
 }
 for(let j=0;j<27;j++)flat(m,x,e+j*.18,.047,12.36-j*.444,.023,'#756e67')
 m.box(.43,2.36,.09,3.43,4.46,.211,iron)
 for(let j=-1;j<=1;j++){
   flat(m,.43+j*1.1,2.36,.221,1.003,4.28,'#ffff00')
   for(let y of [3.04,3.8])flat(m,.43+j*1.1,y,.233,1.08,.112,iron)
 }
 flat(m,.43,5.668,.096,.307,1.784,deep)
 const u=-5.36,t=9.175
 m.box(u,(t+g)/2,-1.91,4.421,t-g,4.243,'#c9c2b6')
 for(let y=g+.12;y<t;y+=.209)flat(m,u,y,.227,4.413,.024,'#877f76')
 m.box(u,t,.017,4.602,.167,.582,cream)
 const A=[u-2.33,t,.386],B=[u+2.33,t,.386],C=[u+2.33,t,-4.3],D=[u-2.33,t,-4.3],P=[u,11.749,-1.97]
 for(const [a,b] of [[A,B],[B,C],[C,D],[D,A]])m.tri(a,b,P,'#00ffff')
 m.box(u,7.284,.247,2.742,2.28,.081,ash)
 for(let k=-1;k<=1;k++){
   flat(m,u+k*.781,7.204,.303,.372,1.832,deep)
   for(let j=0;j<15;j++)flat(m,u+k*.781,6.381+j*.114,.317,.363,.025,iron)
 }
 const y=g+1.23
 m.box(u,y+1.261,.274,1.852,2.637,.162,'#572f27')
 for(let j=0;j<7;j++)m.box(u,y-.168*j-.13,.553+j*.306,2.769,.274,1.182,ash)
 for(let s of [-1,1]){
   m.box(u+s*1.443,y+1.089,1.223,.172,3.116,.229,cream)
   m.quad([u,y+4.21,.193],[u,y+4.21,1.71],[u+s*1.936,y+2.627,1.71],[u+s*1.936,y+2.627,.193],'#00ffff')
   m.rod([u,y+4.21,1.71],[u+s*1.936,y+2.627,1.71],.097,.097,iron)
 }
 plaque(m,.348,g+.71,.366,5.327,.494,'Unitarian Meetinghouse')
}
function upper(m,style,w,n,b,t,floors,seed){
 const hunt=style==='hunt',marsh=style==='marsh'
 const tall=['hunt','cutler','williams','holland','savings','cook','lincoln','return','thompson'].includes(style)
 const top=t-(tall?.644:.39)
 const step=(top-b)/(floors-1)
 let centers=Array.from({length:n},(_,k)=>w*((k+.5)/n-.5))
 if(style==='cook')centers=[.061,.161,.254,.391,.487,.576,.677,.747,.863,.938].map(a=>w*(a-.5))
 if(hunt){
   centers=[]
   const bounds=[-.49,-.258,-.087,.087,.258,.49]
   for(let i=0;i<6;i++){
     const x=bounds[i]*w
     m.box(x,(b+top)/2,.037,.398,top-b,.178,'#915143')
     m.box(x,b-1.807,.278,.557,4.633,.563,'#efeee9')
     m.box(x,b-3.767,.313,.636,.718,.599,'#e6e4dc')
     m.box(x,b-.285,.354,.74,.263,.63,'#f1efe6')
     m.box(x,top-.397,.077,.316,.526,.239,cream)
     if(i===5)break
     const span=(bounds[i+1]-bounds[i])*w,count=i===0||i===4?3:2
     for(let j=0;j<count;j++)centers.push(x+(j+.5)*span/count)
     for(let row=0;row<3;row++){
       m.box(x+span*.5,b+step*row+step*.857,.058,span-.41,.236,.184,stone)
       m.box(x+span*.5,b+step*row+step*.191,.037,span-.42,.119,.161,stone)
     }
   }
   m.box(0,b+.097,.121,w,.113,.53,iron)
 }
 if(marsh){
   flat(m,0,(t+b)/2,.009,w*.682,t-b,deep)
   centers=[-1.49,0,1.49]
   for(let i of [-1,1]){
     m.box(i*w*.423,(t+b)/2,.168,1.23,t-b+.417,.376,stone)
     for(let j=-1;j<=1;j++)m.box(i*w*.423+j*.239,(t+b)/2,.362,.115,t-b-.54,.103,ash)
     m.box(i*w*.434,t+.227,.124,1.12,.51,.478,stone)
   }
   plaque(m,0,t-.479,.248,4.13,.689,'Marsh Block')
 }
 if(style==='cutler'||style==='thompson')m.box(0,b+.122,.081,w,.094,.263,stone)
 for(let row=1;row<floors;row++){
   if(row>1&&!hunt){
     if(style==='nash'||style==='williams')m.box(0,b+step*(row-1),.08,w,.26,.26,stone)
     else if(!marsh)m.box(0,b+step*(row-1),.038,w,.118,.157,style==='bookshop'?iron:'#894b3a')
   }
   for(const [j,x] of centers.entries()){
     const width=marsh?1.14:hunt?.933:style==='williams'?1.229:Math.min(w/n*.518,style==='cook'||style==='return'?1.019:1.242)
     const h=Math.min(step*.641,2.152)
     sash(m,x,b+step*(row-.508),width,h,seed+row*35+j,style,row)
     if(hunt&&row<floors-1){
       const y=b+step*row
       flat(m,x,y,.017,width,.281,'#824031')
       m.box(x,y+.163,.039,width+.047,.069,.094,'#9e5344')
     }
   }
 }
}
function wall(m,w,b,t,brick){
 if(brick==='timber'||brick==='shingle'){
   flat(m,0,(t+b)*.5,0,w,t-b,brick==='timber'?'#302b2c':'#c5bfb5')
   for(let y=b;y<t;y+=.184)flat(m,0,y,.008,w,.022,brick==='timber'?'#211f21':'#837d77')
 }else{
   const mat=brick==='milk'?-21:brick==='cherry'?-15:-22
   panel(m,0,(t+b)*.5,0,w,t-b,mat,0,w/1.79,b/2.24,t/2.24)
 }
}
// Keep each horizontal roof cut on the source polygon, including the
// step down behind the engine bays and the extension behind the bookshop.
function cut(points,x,right){
 const into=p=>right?p.x>=x:p.x<=x,a=[]
 for(let j=0;j<points.length;j++){
   const p=points[j],q=points[(j+1)%points.length]
   if(into(p))a.push(p)
   if(into(p)!==into(q))a.push(p.clone().lerp(q,(x-p.x)/(q.x-p.x)))
 }
 return a
}
function terrace(m,source,t,x,back,axis,key){
 const align=p=>axis==='z'?new T.Vector2(p.y,p.x):axis==='-x'?new T.Vector2(-p.x,p.y):p
 const at=(p,y)=>{const a=align(p);return [a.x,y,a.y]}
 const points=source.map(align)
 const roofs=x?[[cut(points,x,true),t],[cut(points,x,false),back]]:[[points,t]]
 m.frame()
 for(const [level,[poly,y]] of roofs.entries())rooftop(m,key,poly.map(align),level,y)
 if(!x)return
 const v=roofs[0][0].filter(p=>p.x===x).map(p=>p.y)
 const lo=Math.min(...v),hi=Math.max(...v)
 const link=[at({x,y:lo},back),at({x,y:hi},back),at({x,y:hi},t),at({x,y:lo},t)]
 m.quad(...((axis==='x')===(t>back)?link:link.reverse()),'#ff00ff')
}
export function districtFront(m,b,t){
 const [x,z,,,,,,poly]=b,site=facades.get([x,z].join())
 if(!site)return false
 const {brick,faces}=site
 const points=[]
 for(let j=0;j<poly.length;j+=2)points.push(new T.Vector2(poly[j],poly[j+1]))
 const flip=T.ShapeUtils.area(points)>0
 const [axis,split,lower]=steps.get(x)??['x',null,0]
 const project=p=>axis==='z'?p.y:axis==='-x'?-p.x:p.x
 const cuts=wings(x,points.map(p=>p.toArray()),t)
 const key=[x,z].join()
 if(!cuts)terrace(m,points,t,split,lower,axis,key)
 else for(const [level,wing]of cuts.planes.entries()){
    const plan=wing.p.map(p=>new T.Vector2(...p))
    rooftop(m,key,plan,level,wing.y)
    for(const [i,start]of wing.sides){
       let a=plan[i],b=plan[(i+1)%plan.length]
       if(flip)[a,b]=[b,a]
       const mid=a.clone().lerp(b,.5),w=a.distanceTo(b)
       m.frame(mid.x,0,mid.y,Math.atan2(b.y-a.y,b.x-a.x))
       const g=ground(m)
       wall(m,w,start??g-4.11,wing.y,brick)
       cornice(m,w,wing.y)
       if(start!=null)continue
       const count=Math.floor(w/3.29)
       for(let k=0;k<count;k++)for(let y=wing.y-2.199;y>g+1.15;y-=3.143)
          sash(m,w*((k+.5)/count-.5),y,1.015,1.762,i*31+k,'side',0)
    }
 }
 for(let j=0;j<points.length;j++){
   if(cuts?.rebuild.includes(j))continue
   let a=points[j],b=points[(j+1)%points.length]
   if(flip)[a,b]=[b,a]
   const mid=a.clone().lerp(b,.5),w=a.distanceTo(b)
   if(w<.01)continue
   m.frame(mid.x,0,mid.y,Math.atan2(b.y-a.y,b.x-a.x))
   const [kind,n,names,shares]=faces[j]??[]
   const g=ground(m),low=g-4.11
   if(split&&(project(a)>split)!==(project(b)>split)){
     const span=w*(split-project(a))/(project(b)-project(a))
     for(const [p,q,H] of [[0,span,project(a)>split?t:lower],[span,w,project(b)>split?t:lower]]){
       const [X,,Z]=m.point((p+q-w)/2,0,0)
       m.frame(X,0,Z,Math.atan2(b.y-a.y,b.x-a.x))
       wall(m,q-p,low,H,brick)
       m.frame(mid.x,0,mid.y,Math.atan2(b.y-a.y,b.x-a.x))
     }
     continue
   }
   // The cinema entrance belongs to the lower east wing.
   const wing=cuts?.planes[cuts.fronts?.[j]]
   const levels=wing?1:site.levels
   const T0=wing?.y??(split&&project(mid)<split?lower:t)
   wall(m,w,low,T0,brick)
   if(x===-449.5&&z===1455.8&&j===12){pharmacy(m,w,T0);continue}
   if(kind==='meeting'){meetingHouse(m,w,g);continue}
   if(x===-421.1&&z===1603&&j<=11){centerBank(m,w,g,T0,j,names?.[0]);continue}
   cornice(m,w,T0,kind)
   if(!kind){
     if(w>4.65){
       const count=Math.floor(w/3.29),rows=Math.max(1,Math.floor((T0-g)/3.41))
       for(let k=0;k<count;k++)for(let row=0;row<rows;row++){
         const y=T0-.628-(row+.5)*3.143
         if(y>g+.978)sash(m,w*((k+.5)/count-.5),y,1.015,1.762,j*31+k+row*17,'side',row)
       }
     }
     continue
   }
   if(['post','postSide','bank','stone','station'].includes(kind)){publicFront(m,w,t,g,kind);continue}

   if(kind==='bookshop'){
     const r=t+2.117
     m.quad([-w/2,t,.31],[w/2,t,.31],[w/2,r,-2.3],[-w/2,r,-2.3],'#39404a')
     m.quad([-w/2,r,-2.3],[w/2,r,-2.3],[w/2,t,-5.33],[-w/2,t,-5.33],'#39404a')
     for(const u of [-w/2,w/2])m.tri([u,t,.31],[u,r,-2.3],[u,t,-5.33],'#302b2c')
     m.box(0,t-.067,.299,w+.11,.136,.137,'#292932')
   }
   const band=levels===1?T0-.325:Math.min(g+4.167,g+(t-g)*1.115/levels)
   let l=-w*.5
   for(const [k,name] of names.entries()){
     const span=w*(shares?.[k]??1/names.length)
     shop(m,l+span*.5,span,levels===1?band:Math.min(band+.047,ground(m,l+span*.5)+4.031),name,kind)
     l+=span
   }
   if(levels>1)upper(m,kind,w,n,band,t,levels,Math.abs(Math.round(x*7+z*13))%492)
 }
 return true
}
// Amherst Center. The middle face looks straight across the junction.
// Narrow panes return around the stepped brick wings. The canopy rests
// on four pairs of precast piers in front of an undivided glass lobby.
function centerBank(m,w,g,t,j,name){
 const entrance=j===5,cap=entrance?t+.27:t+.034
 const y=cap-(entrance?1.168:1.043),bottom=entrance?g-.21:g+.716
 const frame='#63513e',metal='#988062',cast='#dad5c7',joint='#777266'
 const box=(x,b,h,v,d,l,c)=>m.box(x,b+h/2,v,l,h,d,c)
 const bar=(x,b,h,v,l,c)=>box(x,b,h,v,.062,l,c)
 const out=entrance?1.28:.268
 box(0,g-.88,bottom-g+.88,.053,.216,w+.04,'#bdb4a3')
 box(0,bottom-.057,.073,.09,.16,w+.05,ash)
 box(0,y-.047,.108,out/2,out,w+.19,shadow)
 box(0,y,cap-y,out/2-.018,out+.048,w+.211,cast)
 box(0,cap-.026,.089,out/2,out+.106,w+.239,'#aca99e')
 if(!entrance){
   const count=Math.ceil(w/2.52)
   for(let i=1;i<count;i++)flat(m,w*(i/count-.5),(y+cap)/2,out+.009,.019,cap-y-.033,joint)
 }
 const pane=(u,width,n,b,h,door=false)=>{
    const id=door?3000+swatch(name).index:1090
    flat(m,u,b+h/2,.023,width,h,deep)
    panel(m,u,b+h/2,.05,width-.058,h-.084,-4,id,id,b-g,b+h-g)
    for(let k=0;k<=n;k++){
        const x=u+width*(k/n-.5)
        bar(x,b,h,.099,.072,frame)
        flat(m,x-.018,b+h/2,.132,.019,h,metal)
    }
    bar(u,b,.093,.092,width,frame)
    bar(u,b+h-.059,.057,.092,width,bronze)
 }
 if(!entrance){
    const narrow=[1,2,4,6,8,10].includes(j)
    const sign=j>5?-1:1
    const glass=narrow?Math.min(1.243,w-.28):j===11?2.14:1.13
    const u=sign*(w/2-glass/2-.072)*(narrow?-1:1)
    pane(u,glass,j===11?2:1,bottom,y-bottom)
    if(narrow)bar(u,g+3.797,.166,.096,glass,shadow)
    else{
       const x=-sign*glass*.48
       m.box(x,g+2.37,.084,.137,.146,.163,metal)
       m.box(x,g+2.37,.169,.088,.084,.024,deep)
       if(j===3||j===7||j===9){
          const rand=random(62253+j)
          // Foundation planting follows the actual grade at each root.
          for(const u of [x-.973,x+.05,x+1.045]){
             const z=.757+rand()*.15,H=ground(m,u,z),h=.46+rand()*.269
             m.rod([u,H-.28,z],[u,H+h*.69,z],.049,.018,'#614533',5)
             m.ball(u,H+.029,z,.645,.062,.598,'#594338',true,rand)
             m.ball(u,H+h*.55,z,.459,h*.459,.391,'#384028',true,rand)
             for(let i=0;i<26;i++){
                const a=2.4*i,r=.42*Math.sqrt(i/26)
                const top=1-.62*(r/.42)**2
                m.ball(u+r*Math.cos(a),H+h*(.33+.58*top)+rand()*.102,z+r*.83*Math.sin(a),
                     .102+rand()*.103,.135,.157,i<9?'#69703a':i%2?'#4a5730':'#465029',false,rand)
             }
          }
       }
    }
    return
 }
 const span=(w-.47)/3,transom=g+2.487
 for(let k=-1;k<=1;k++){
   const x=span*k
   pane(x,span,2,transom,y-transom)
   pane(x,span,k===0?2:4,bottom,transom-bottom,!k)
   box(x,y-.11,.062,.763,.327,.358,'#fff4c8')
 }
 for(const k of [-1.5,-.5,.5,1.5]){
   const x=span*k
   box(x,bottom-.18,y-bottom+.18,1.011,.383,.456,cast)
   bar(x,bottom-.18,y-bottom+.18,1.18,.053,deep)
   box(x,y-.158,.181,.519,.91,.186,stone)
 }
 for(const s of [-1,1]){
   box(s*.136,g+.718,.642,.199,.087,.045,metal)
   box(s*.718,g+.042,.172,.139,.044,1.325,metal)
 }
 box(0,g+2.039,.401,.303,.515,2.499,'#963e35')
 plaque(m,0,g+2.239,.568,2.33,.358,name)
 raised(m,name.toUpperCase(),0,y+.302,out+.01,6.871,.557,'#15458c',47)
}
