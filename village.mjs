// Pine Street, the tennis court loop and the narrow residential courts.
// Distances in the local 3DEP frame, above each site's ground reference.
import {height} from './graded-height.mjs'
import {houseMesh} from './hillside.mjs'
const iron='#383d41',blue='#224576',red='#b43e26',cream='#e2dac0',galv='#aab2b4',wood='#906344'
const palette=['#2d5b99','#2e5c9d','#2b5996','#335f9b','#2d5a99']
const bay=['#809396','#84989b','#809295','#83989a']
export const blueWall=.12345
export const marketDormer=[-1.57,-11.95,1.64,-8.36,0,-10.17,8.74,.53]
function facade(m,h,deg){
 m.frame(h.x,h.base,h.z,h.yaw-Math.PI*deg/2)
}
function picture(m,x,y,z,w,t,a,b,c,d){
 for(const [i,j] of [[0,0],[1,0],[1,1],[1,1],[0,1],[0,0]]){
   m.pos.push(...m.point(x+(i-.5)*w,y+(j-.5)*t,z))
   m.col.push(-20,(i?c:a)/2048,1-(1800+(j?b:d))/2048)
 }
}
function skin(m,p,uv){
 for(const k of [0,1,2,2,3,0]){
   m.pos.push(...m.point(...p[k]));m.col.push(-1,...uv(k))
 }
}
function wing(m,h,part,metal,base=0){
 const [l,t,r,b,axis,mid,top,pitch]=part
 const isShop=h.village===0,paint=isShop?palette:bay,trim=isShop?blue:'#ebeadb'
 const zAt=u=>top-Math.abs(u-mid)*pitch
 for(let side=0;side<4;side++){
   facade(m,h,side)
   const [a,d,z]=[[l,r,b],[-b,-t,r],[-r,-l,-t],[t,b,-l]][side]
   const end=(1-side%2)===axis,sign=side===1||side===2?-1:1
   const y=u=>zAt(end?u*sign:side>=2?-z:z)
   const cuts=end?[a,sign*mid,d]:[a,d]
   const foot=base||-1.6
   for(let i=1;i<cuts.length;i++){
     let q=cuts[i-1],w=cuts[i]
     skin(m,[[q,foot,z],[w,foot,z],[w,y(w),z],[q,y(q),z]],k=>[isShop?blueWall:.623,k<2?.136:.234])
   }
   // Lap boards overlap, their foot sits 19 mm ahead of the next course.
   const size=isShop?.145:.192
   const low=base||.115
   for(let j=0;low+j*size<=(end?top:Math.max(y(a),y(d)));j++){
     const s=low+j*size,e=Math.min(s+size+.003,end?top:y(a))
     if(e<=s)break
     const x=(at,k)=>end?(k===1?Math.min(d,sign*mid+(top-at)/pitch):Math.max(a,sign*mid-(top-at)/pitch)):k===1?d:a
     m.quad([x(s,0),s,z+.042],[x(s,1),s,z+.042],[x(e,1),e,z+.023],[x(e,0),e,z+.023],paint[(j*7+side)%paint.length])
   }
   if(!base)m.box((a+d)/2,-.66,z+.013,d-a,1.576,.09,'#858483')
   for(const u of [a+.055,d-.055])m.box(u,(low+y(u))/2,z+.047,.133,y(u)-low,.069,trim)
 }
 // In the ridge frame, x now runs across the pitch for either roof axis.
 facade(m,h,axis?0:1)
 const left=axis?l:-b,right=axis?r:-t,c=axis?mid:-mid
 const back=(axis?t:l)-.23,front=(axis?b:r)+(isShop&&axis?-.108:.23)
 const elev=u=>top-Math.abs(u-c)*pitch
 for(const side of [-1,1]){
   const edge=side===1?right+.235:left-.235
   const a=Math.min(edge,c),d=Math.max(edge,c)
   function plane(o){return [[a,elev(a)+o,back],[a,elev(a)+o,front],[d,elev(d)+o,front],[d,elev(d)+o,back]]}
   skin(m,plane(0),k=>[.51+(k===1||k===2?.227:0),k>=2?.113:.009])
   if(metal){
     m.quad(...plane(.048),galv)
     for(let i=back+.1;i<front;i+=.514)
       m.rod([a,elev(a)+.052,i],[d,elev(d)+.052,i],.019,.019,'#818b8e',4)
   }
   for(let z of [back,front])m.rod([a,elev(a),z],[d,elev(d),z],.102,.102,trim,4)
   m.box(edge,elev(edge)-.047,(back+front)/2,.142,.16,front-back,trim)
   m.box(edge+.06*side,elev(edge)-.043,(back+front)/2,.101,.104,front-back,'#626c75')
 }
 m.box(c,top+.033,(back+front)/2,.166,.119,front-back,metal?'#818b8e':iron)
}
function opening(m,x,y,z,w,t,id,door=false,frame=blue){
 m.box(x,y,z+.073,w+.17,t+.18,.119,frame)
 m.box(x,y,z+.134,w+.05,t+.044,.046,iron)
 if(door){
   m.box(x,y,z+.163,w,t,.052,red)
   picture(m,x,y+.085,z+.193,w-.285,t-.49,1545,7,1782,241)
   m.box(x-w*.386,y-.018,z+.221,.041,.472,.072,galv)
 }else{
   if(id>=0)picture(m,x,y,z+.163,w,t,1033+256*id,5,1270+256*id,243)
   else m.box(x,y,z+.161,w,t,.028,'#ffff00')
   m.box(x,y-t/2-.059,z+.11,w+.258,.091,.26,frame)
 }
}
function terrace(m){
 const deck='#9b7656',rail='#75593f'
 m.box(-1.43,-.19,-.11,5.54,1.01,10.02,rail)
 for(let i=0;i<60;i++)m.box(-1.43,.338,-5.032+i*.167,5.54,.065,.161,i%3?deck:'#ab815d')
 for(let i=0;i<=6;i++)m.box(-4.14,.91,4.82-i*1.634,.119,1.11,.119,rail)
 for(let i=0;i<56;i++)m.box(-4.14,.875,4.82-i*.178,.052,.975,.052,deck)
 m.box(-4.14,1.395,-.11,.17,.087,10,rail)
 for(let v of [-2.67,1.79]){
   const x=-1.58
   for(let j=-2;j<=2;j++)m.box(x,1.135,v+j*.15,1.89,.072,.143,wood)
   for(let s of [-1,1]){
     m.box(x,.822,v+s*.694,1.89,.077,.316,wood)
     for(let e of [-1,1])m.rod([x+.72*e,.37,v+.79*s],[x+.72*e,1.126,v+.21*s],.066,.066,iron,4)
   }
   m.rod([x,.37,v],[x,3.18,v],.033,.033,galv)
   for(let j=0;j<12;j++){
     const corner=i=>[x+Math.cos(i*Math.PI/6)*1.64,2.589,v+Math.sin(i*Math.PI/6)*1.64]
     const a=corner(j),b=corner(j+1)
     m.tri([x,3.175,v],b,a,j%2?cream:'#a12f1f')
     m.quad(a,b,[b[0],2.47,b[2]],[a[0],2.47,a[2]],j%2?cream:'#a12f1f')
   }
 }
}
function market(m,h){
 const c=4.86
 wing(m,h,h.parts[0],true)
 wing(m,h,h.parts[1],false)
 wing(m,h,marketDormer,false,5.79)
 facade(m,h,0)
 opening(m,.04,7.37,-8.36,1.14,.395,-1,false,red)
 for(const x of [-5.86,-3.2,-.8])opening(m,x,1.94,-5.12,1.62,1.5,0)
 terrace(m)
 // Pine Street shop front, shallow vestibule landing and signboard.
 const v=13.18
 m.box(c,.004,v+.77,2.53,.766,1.54,'#989183')
 m.box(c,.241,v+1.676,2.54,.052,.367,'#918b7c')
 m.box(c,.095,v+1.676,2.50,.26,.352,'#827c74')
 m.box(c,.405,v+.577,1.22,.027,.733,iron)
 for(const s of [-1,1]){
   opening(m,c+s*2.105,1.7,v,1.41,2.04,s===1?1:0)
   m.box(c+s*2.105,1.68,v+.176,.027,2.09,.028,blue)
   m.box(c+s*2.105,2.255,v+.175,1.43,.034,.03,blue)
 }
 opening(m,c,1.545,v,1.193,2.244,2,true)
 picture(m,c,2.951,v+.102,.42,.184,1808,14,2034,112)
 m.box(c,4.184,v+.04,7.12,1.589,.22,blue)
 for(let i=-28;i<=28;i++)m.box(c+i*.124,4.185,v+.168,.024,1.575,.021,'#365884')
 m.box(c,4.998,v+.055,7.26,.065,.31,galv)
 m.box(c,4.198,v+.187,5.56,1.443,.088,iron)
 picture(m,c,4.198,v+.238,5.52,1.399,6,6,1017,241)
 m.box(c,3.384,v+.397,7.62,.16,1.175,blue)
 m.box(c,3.458,v+.394,7.71,.047,1.194,galv)
 for(let x of [c-2.31,c,c+2.31]){
   m.box(x,3.287,v+.637,.285,.071,.221,iron)
   m.box(x,3.238,v+.637,.232,.032,.169,'#ffedb0')
 }
 for(let x of [c-3.032,c+3.032]){
   m.rod([x,.107,v+.53],[x,.623,v+.53],.28,.383,'#9b5232',10)
   for(let j=0;j<12;j++){
     let a=x+Math.sin(j*2.4)*.247,z=v+.53+Math.cos(j*2.4)*.247
     m.ball(a,.717,z,.192,.165,.167,j%3?'#48632e':'#6f8739')
     m.ball(a,.866+.065*Math.sin(j),z,.092,.072,.083,j%2?'#b72c20':'#f4ab34')
   }
 }
 for(const side of [-1,1]){
   facade(m,h,side)
   const edge=side===1?8.38:-1.34
   for(let z of [-3.49,-1.59,3.22,10.72])opening(m,-side*z,1.78,edge,1.147,1.574,0)
   opening(m,-side*6.87,1.41,edge,1.121,2.195,2,true)
   m.box(-side*6.87,2.994,edge+.25,1.76,.116,.712,blue)
   for(const z of [-4.28,12.48])m.rod([-z*side,3.29,edge+.17],[-z*side,.12,edge+.17],.061,.061,'#657888')
   for(let j of [8.04,12.29]){
     const face=side===1?8.38:7.69
     opening(m,j*side,4.626,face,.856,1.414,-1,false,cream)
     m.box(j*side,4.62,face+.201,.042,1.441,.033,cream)
     m.box(j*side,4.62,face+.201,.9,.05,.033,cream)
     opening(m,j*side,1.71,side===1?8.38:7.69,1.097,1.447,0)
   }
   if(side===1)opening(m,9.893,4.51,8.38,1.022,2.188,2,true)
   else opening(m,-10.17,4.77,7.69,1.133,1.616,-1,false,cream)
 }
 facade(m,h,0)
 // Timber stair along the west return. Keep it inside the lane setback.
 for(let j=0;j<19;j++){
   m.box(8.726,.127+j*.178,-4.552-.254*j,.654,.077,.275,j%2?'#957353':'#896848')
   if(j%3===0)m.box(9.01,.625+j*.178,-4.55-.254*j,.079,1.088,.072,wood)
 }
 for(let u of [8.48,8.993]){
   m.rod([u,-.071,-4.43],[u,3.295,-9.371],.129,.129,wood,4)
   m.box(u,1.617,-10.33,.11,3.49,.123,wood)
   m.box(u,1.617,-9.38,.11,3.49,.123,wood)
 }
 m.box(8.726,3.336,-9.875,.654,.143,1.143,wood)
 m.rod([9.01,1.156,-4.47],[9.01,4.36,-9.095],.056,.056,wood,4)
 for(let v of [-9.105,-10.365])m.box(9.01,3.87,v,.082,1.051,.082,wood)
 for(let y of [3.816,4.342])m.box(9.01,y,-9.74,.086,.083,1.36,wood)
 // Short steps on the two entrances to the dining terrace.
 for(let j=0;j<2;j++){
   m.box(-.38,.075+j*.09,5.284-j*.245,1.47,.14+j*.11,.264,wood)
   m.box(.971-j*.306,.126-j*.08,6.87,.344,.35-j*.18,1.74,wood)
 }
 forecourt(m,h)
 facade(m,h,2)
 for(let x of [-6.24,-3.97,-1.69,.64,5.417])opening(m,x,1.774,15.22,1.287,1.69,0)
 opening(m,3.018,1.354,15.22,1.248,2.29,2,true)
}
function workshop(m,h){
 for(const p of h.parts)wing(m,h,p,true)
 facade(m,h,0)
 for(let [x,z] of [[-11.34,3.2],[-7.24,3.2],[-.69,4.12],[3.03,4.12]]){
   m.box(x,1.48,z+.06,3.412,3.161,.103,iron)
   for(let j=0;j<6;j++){
     m.box(x,.28+j*.49,z+.123,3.27,.474,.062,'#d2d0c6')
     for(let k=-1;k<=1;k++)m.box(x+k*1.043,.28+j*.49,z+.17,.923,.316,.036,j===4?'#ffff00':'#b2b6ae')
   }
   m.box(x,3.245,z+.109,.578,.124,.204,iron)
 }
 opening(m,5.886,1.21,4.12,1.1,2.204,-1)
}
export function siteMesh(m,h,shrubs){
 if(h.village===0)market(m,h)
 else if(h.village===6)workshop(m,h)
 else return houseMesh(m,h,shrubs,null,null)
 m.frame()
}
export function marketCar(h){
 const [x,z]=h.world(1.632,17.264)
 return [44,x,height(x,z)+.014,z,h.yaw+.033,.972,1,.972]
}
export function forecourtPoint(h,x,z){
 const [u,v]=h.local(x,z)
 return (v>=12.95&&v<22.8&&u> -3.26&&u<11.36)||
    (v>=-6&&v<13.8&&u> -5.75&&u<1.5)||(v> -16.44&&v<14&&u>8.18&&u<11.46)
}
export function marketGround(h,i,j,pixels){
 for(let k=0;k<288*288;k++){
   const x=i*144+((k%288)+.5)/2,z=j*144+(Math.floor(k/288)+.5)/2
   if(forecourtPoint(h,x,z))pixels.set([89,86,101],k*4)
 }
}
function forecourt(m,h){
 function y(u,v){return height(...h.world(u,v))-h.base}
 // Worn edge lines follow the actual graded terrain instead of a flat pad.
 for(let u of [.117,3.152,6.524,9.37]){
   for(let j=0;j<18;j++){
     const a=14.43+j*.287,b=a+(j===9?.207:.287)
     const p=(x,z)=>[x,y(x,z)+.027,z]
     m.quad(p(u,a),p(u,b),p(u+.089,b),p(u+.089,a),j%3?'#cfc7ad':'#b6b4a4')
   }
 }
 for(let u of [1.632,7.96]){
   const v=14.49,q=y(u,v)
   m.box(u,q+.037,v,1.824,.152,.23,'#908f84')
   m.box(u,q+.122,v,1.79,.043,.177,'#a19f92')
   for(let s of [-.67,.67])m.box(u+s,q+.148,v,.112,.015,.121,iron)
 }
 // Pavement sandwich board at the threshold.
 m.box(6.663,.701,14.019,.625,1.067,.065,wood)
 picture(m,6.663,.841,14.057,.533,.286,1804,118,2035,221)
 for(let x of [6.355,6.967])m.rod([x,1.213,14.021],[x,.052,13.621],.044,.044,wood,4)
 for(let i=0;i<4;i++)m.box(6.663,.628-i*.082,14.058,.37-i*.057,.021,.012,cream)
}
