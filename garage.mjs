// Campus Center Parking Garage. Local metres, east along the north wall.
// The holes in the concrete screen have recessed shadows on a textured back.
import {writeFileSync} from 'node:fs'
import {height} from './graded-height.mjs'
import {Model} from '../src/models.js'
import {random} from '../src/geo.js'
import {local,world,deck,entry,floor,ramp} from './garage-bed.mjs'
import survey from '../src/garage-survey.json' with {type:'json'}
const m=new Model(),rand=random(7512),a=survey.angle
const stone='#00fffe',cream='#d0c9bb',edge='#aaa392',deep='#282d2e',glass='#ffff00',seam='#69675e',steel='#4a504f',zinc='#acb2ad'
function frame(x=0,z=0,b=0){
 const [X,Z]=world(x,z)
 m.frame(X,0,Z,a+b)
}
const box=(...args)=>m.box(...args)
const rod=(p,q,r,c,n=8)=>m.rod(p,q,r,r,c,n)
const block=(x,z,Y,top,w,d,c=stone)=>box(x,(Y+top)/2,z,w,top-Y,d,c)
function panel(x0,x1,y0,y1,z,color){
 m.quad([x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z],color)
}
const roof=deck,cap=deck+1.04
const cuts=[[],[],[],[]]
// Facades run from left to right as seen from outside. Keep the covered
// service throat and the two public approach lanes free of wall panels.
cuts[1]=[[-22.7,-14.6,ramp,3.9],[14.1,22.84,floor,4.9]]
cuts[2]=[[23.8,35.05,entry,3.7]]
function screen(side,x,z,length,ground,n){
 frame(x,z,side*Math.PI/2)
 const w=length/n,open=cuts[side],low=side===1?-38.6:-32
 let breaks=[-length/2,...open.flatMap(o=>o.slice(0,2)),length/2]
 for(let j=0;j<breaks.length-1;j++){
   const l=breaks[j],r=breaks[j+1],door=open.find(o=>l===o[0])
   if(door){
     const [,,y,h]=door,mid=(l+r)*.5
     block(mid,-4.5,y-.3,y+1.6,r-l,1,deep)
     block(mid,-4.45,y+1.55,y+h,r-l,.1,'#181d20')
     block(mid,-1.98,y+h,y+h+.32,r-l,4.45)
     for(let u of [l+.07,r-.07])block(u,-1.94,y-.29,y+h,.22,4.35)
     box(mid,y+h-.06,-1.8,r-l-.18,.09,3.72,'#34393b')
     box(mid,y+h+.08,.18,r-l+.6,.32,.42,cream)
     for(let u=l+.4;u<r;u+=2.5)block(u,-.51,y+.06,y+1.1,.11,.12,'#e9bb39')
     for(let u of [l+.07,r-.07])block(u,.34,y-.35,y+h+.32,.47,.66)
   }
   const y=door?door[2]+door[3]+.2:low
   block((l+r)/2,-.33,y,cap,r-l,.6)
   box((l+r)*.5,cap,.01,r-l,.17,.48,cream)
 }
 // Punched concrete block panels, structural ribs and dark reveal edges.
 const shades=['#4f4f49','#444541','#383b3c','#4d504e','#5f605c']
 for(let j=0;j<n;j++){
   const l=-length/2+j*w,r=l+w,mid=(l+r)/2
   const door=open.find(o=>l<o[1]&&r>o[0])
   const base=door?door[2]+door[3]+.36:ground
   if(base>=cap)continue
   block(l,.062,base-.05,cap,.14,.27,edge)
   block(l+.09,.125,base,cap,.058,.09,cream)
   const cols=Math.max(4,Math.round((w-.31)/.6)),step=(w-.27)/cols
   for(let y=cap-.45;y>base+.19;y-=.583){
     for(let i=0;i<cols;i++){
       const u=l+.14+(i+.5)*step
       panel(u-.151,u+.151,y-.164,y+.164,.005,shades[Math.floor(rand()*5)])
       panel(u-.143,u+.145,y+.044,y+.16,.014,'#30353a')
       panel(u-.144,u+.143,y-.167,y-.111,.013,'#87847e')
     }
   }
   box(mid,base,.065,w,.15,.25,edge)
 }
 for(let i=0;i<4;i++){
   const y=roof-2.86*i
   for(let l=-length*.5;l<length*.5-.3;l+=6){
     const r=Math.min(l+6,length*.5)
     if(y<ground||open.some(o=>l<o[1]&&r>o[0]&&y<o[2]+o[3]+.5))continue
     box((l+r)/2,y,.05,r-l,.052,.11,seam)
   }
 }
}
screen(0,.2,28.36,73.8,-25.25,19)
screen(1,-36.75,0,56.65,-28,15)
screen(2,.2,-28.3,73.8,-24.65,19)
screen(3,37.12,0,56.65,-24.82,15)
frame()
block(0,0,roof-.46,roof,73.62,56.35)
// The southern and northern corner towers stand proud of the screens.
function tower(u,v,rot,square){
 frame(u,v,rot)
 const l=3.46,top=roof+(square?3.55:2.31),bottom=-27
 block(0,0,bottom,top,l,4.8)
 block(-l*.51,0,bottom,top+.42,.29,5.38)
 block(l*.51,0,bottom,top+.42,.29,5.38)
 box(0,top,0,l,.19,5.12,cream)
 panel(-1.58,1.58,-24.6,top-.25,2.42,'#aaa8a0')
 for(let j=0;j<5;j++)for(let y=-24.25;y<top-.42;y+=.54){
   const x=(j-2)*.57
   panel(x-.176,x+.176,y-.17,y+.17,2.43,glass)
   panel(x-.18,x+.18,y-.2,y-.165,2.44,'#777671')
 }
 for(let k=-24.7;k<top;k+=2.85)box(0,k,2.45,l,.042,.035,seam)
}
tower(-35.0,30.55,0,true);tower(35.1,-30.45,Math.PI,true)
tower(38.45,24.1,-Math.PI/2,false);tower(-38.25,-23.7,Math.PI/2,false)
frame()
// Painted bays run along the outside walls and back-to-back down the centre.
for(let j=0;j<24;j++)for(let side of [-1,1]){
 const x=-31.05+j*2.7
 if(!(side<0&&x>20))box(x,roof+.022,24.44*side,.098,.029,5.4,'#ebe7db')
 if(Math.abs(x)<28)box(x,roof+.022,4.1*side,.098,.029,5.4,'#ebe7db')
}
box(0,roof+.22,0,59,.44,2.4,edge)
for(let u of [-27,0,27]){
 block(u,0,roof+.33,roof+1.25,.6,.58)
 rod([u,roof+.83,0],[u,roof+5.92,0],.065,zinc)
 for(const side of [-1,1]){
   box(u,roof+5.94,.48*side,.47,.18,1.08,steel)
   box(u,roof+5.84,.62*side,.37,.047,.74,'#e3dfba')
 }
}
// Retaining walls on the lower service road. The roof across the mouth
// leaves the lower grade undisturbed while the bank carries on above it.
for(const [z,top] of [[13.55,-28.8],[23.32,-27.55]]){
 block(-43.9,z,floor-1.4,top,14.65,.72)
 box(-43.9,top,z,14.88,.19,.91,cream)
 for(let k=0;k<=7;k++)box(-51+2*k,(top+floor)/2,z+(z<18?.37:-.37),.044,top-floor,.04,seam)
}
block(-42.28,18.41,floor+4.88,floor+5.73,11.4,9.48)
block(-42.28,18.41,floor+5.73,-28.3,11.4,9.48,edge)
box(-47.98,floor+4.95,18.41,.17,.21,9.78,'#f0bc45')
for(const z of [14.7,22.14]){
 box(-42.5,floor+4.84,z,9.5,.09,.23,'#edeacc')
 rod([-47.85,floor+5.75,z],[-47.85,-28.18,z],.094,steel)
}
// Parking P and direction arrows are self-drawn geometry.
function parking(x,z,angle,y){
 frame(x,z,angle)
 block(0,0,y-.42,y+3,.084,.084,steel)
 box(0,y+2.44,.05,.91,1.15,.079,'#eeeee9')
 box(0,y+2.44,.092,.85,1.08,.045,'#174c68')
 const white='#f2f4ef'
 box(-.197,y+2.44,.123,.116,.74,.02,white)
 for(let b of [.31,-.042])box(-.007,y+2.44+b,.122,.42,.113,.02,white)
 box(.164,y+2.574,.124,.115,.36,.02,white)
}
parking(-22.8,-30.1,Math.PI,entry)
parking(-37.8,-14.15,Math.PI/2,ramp)
for(let k=0;k<7;k++){
 frame(-21.4+1.07*k,-29.28)
 rod([0,entry-.27,0],[0,entry+1,0],.085,'#e1bc39')
}
// Campus Center Way. Project the two walks onto the same triangle grid as
// the road. Leave openings at the mapped crossing, driveway and turnaround.
const way=[[-108,-46.6],[-95.6,-45.8],[-72.7,-43.4],[-52.8,-41.5],[-37.2,-40],[-31.4,-39.6],[-26.2,-39.1],[-2.3,-37.5],[8.6,-36.7],[23.5,-36.5]]
function axis(u){
 const i=way.findIndex(([x])=>x>u)
 const [x,z]=way[i-1],[p,q]=way[i]
 return z+(q-z)*(u-x)/(p-x)
}
function rampHeight(u){
 const flat=Math.min(Math.abs(u+37.2)-1.84,Math.abs(u+30.3)-6.6)
 return .028+.092*Math.min(1,Math.max(0,flat/1.42))
}
frame()
for(const side of [-1,1]){
 function pt(u,w,h){
   const v=axis(u)+side*w
   return [u,height(...world(u,v))+h,v]
 }
 for(let i=0;i<270;i++){
   const left=-102+i*.45,right=left+.45
   if(left>(side>0?23:-8))break
   const y=u=>side<0&&u>-34? .117:rampHeight(u)
   const A=pt(left,4.35,y(left)),B=pt(right,4.35,y(right))
   const C=pt(left,4.53,y(left)),D=pt(right,4.53,y(right))
   const flat=side>0&&left>-38.9&&left< -23.5
   const quad=(a,b,c,d,t)=>side>0?m.quad(a,b,c,d,t):m.quad(d,c,b,a,t)
   if(!flat){
     quad(A,C,D,B,cream)
     quad(A,B,pt(right,4.35,-.055),pt(left,4.35,-.055),'#817c70')
     if(left<-25||side<0){
       quad(C,pt(left,6.23,y(left)-.017),pt(right,6.23,y(right)-.017),D,stone)
       quad(pt(left,6.23,y(left)-.017),pt(left,6.23,-.055),pt(right,6.23,-.055),pt(right,6.23,y(right)-.017),'#807665')
       if(i%4===0)quad(pt(left,4.54,y(left)+.007),pt(left,6.21,y(left)-.01),
          pt(left+.021,6.21,y(left+.021)-.01),pt(left+.021,4.54,y(left+.021)+.007),seam)
     }
   }
 }
}
// Paired edge lamps on the pedestrian side. Cast drain grilles in the
// gutter, below the granite. These small fixtures are representative.
for(const [u,side] of [[-92,-1],[-69,1],[-43,1],[-21,-1],[-8,1],[18,1]]){
 const v=axis(u)+side*6.55,y=height(...world(u,v))
 frame(u,v)
 rod([0,y-.31,0],[0,y+.44,0],.196,edge)
 rod([0,y+.31,0],[0,y+4.22,0],.062,steel)
 rod([0,y+4.06,0],[0,y+4.14,0],.242,steel)
 rod([0,y+4.14,0],[0,y+4.58,0],.202,'#dddcc9')
 rod([0,y+4.58,0],[0,y+4.68,0],.257,steel)
 for(let j=0;j<4;j++){
   const a=j*Math.PI*.5,x=.202*Math.cos(a),z=.202*Math.sin(a)
   rod([x,y+4.12,z],[x,y+4.6,z],.024,steel,4)
 }
}
for(const [u,side] of [[-80,1],[-60,-1],[-41,1],[-11,1],[14,1]]){
 const v=axis(u)+side*4.01
 frame(u,v,.096)
 function grate(x,w,lift,color){
   const pt=(du,dv)=>[du,height(...world(u+du-.096*dv,v+dv+.096*du))+lift,dv]
   m.quad(pt(x-w,-.235),pt(x-w,.235),pt(x+w,.235),pt(x+w,-.235),color)
 }
 grate(0,.439,.022,'#2f3030')
 for(let i=-5;i<=5;i++)grate(i*.076,.017,.028,'#736e64')
}
frame()
for(let j=0;j<m.pos.length;j+=9){
 if(m.col[j]!==0||m.col[j+1]!==1||m.col[j+2]>.999||m.col[j+2]<.9)continue
 const p=[0,3,6].map(k=>[...local(m.pos[j+k],m.pos[j+k+2]),m.pos[j+1+k]])
 const extent=i=>Math.max(...p.map(v=>v[i]))-Math.min(...p.map(v=>v[i]))
 const axis=extent(0)>extent(1)?0:1
 for(let k=0;k<3;k++){
   const n=j+3*k;m.col[n]=-3;m.col[n+1]=p[k][axis]/4.5;m.col[n+2]=p[k][extent(2)<.0001?1-axis:2]/3.4
 }
}
const array=new Float32Array([...m.pos,...m.col])
if(!array.every(Number.isFinite))throw Error('Nonfinite garage')
writeFileSync((process.env.AMHERST_WORLD_OUT||'Unity/Assets/StreamingAssets/Amherst/')+'garage.bin',Buffer.from(array.buffer))
console.log('Garage',array.length/18,'triangles',deck,entry,ramp,floor)
