import glyphs from '../src/school-letters.json' with {type:'json'}
// Architectural reconstructions from 2015 lidar, map outlines, 2025
// MassGIS aerials and the credited exterior photographs. Dimensions in m.
import {crossing,highDivider,middleDivider,island} from './school-drives.mjs'
import {schoolFrame} from './school-sites.mjs'
import {plane,raised} from './site-tools.mjs'
import {height} from './graded-height.mjs'
import {Model} from '../src/models.js'
const white='#e4ddce',cement='#bfb7a6',chalk='#ded9c9',alum='#aaa49d',ink='#2c3031',black='#1c2021'
const brick='#be7656',tile='#ff00ff',glass='#ffff00',red='#813f3d',gray='#777979',slate='#424245'
const paving='#0000ff'
const yellow='#e4b744',sky='#17608e',blue='#285884'
const west=Math.PI*.5
function builder(name,m){
 const local=schoolFrame(name),{x,z,a,world,heights:H}=local
 const ground=(u,v)=>height(...world(u,v))
 const far=new Model()
 const frame=(u=0,v=0,angle=0)=>{
    const [xx,zz]=world(u,v)
    m.frame(xx,0,zz,a+angle)
 }
 const box=(...args)=>m.box(...args)
 const face=(x,y,z,w,h,col)=>m.quad([x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z],col)
 const beam=(p,q,w,col)=>m.rod(p,q,w,w,col,6)
 const slab=(u0,v0,u1,v1,y,col)=>box((u0+u1)*.5,y,(v0+v1)*.5,u1-u0,.12,v1-v0,col)
 // Use separate roof blocks in the distant silhouette as well.
 function volume(l,t,r,b,roof,col=brick,bottom=-11,cap=chalk){
    if(!(r>l&&b>t&&roof>bottom))throw Error('Invalid wing dimensions')
    frame();far.frame(x,0,z,a)
    const w=r-l,d=b-t,u=(r+l)/2,v=(b+t)/2
    const walls=[u,(bottom+roof-.09)/2,v,w,roof-bottom-.09,d]
    box(...walls,col);far.box(...walls,col===brick?'#935541':col===tile?'#88564b':col)
    box(u,roof-.053,v,w+.084,.106,d+.084,cap)
    box(u,roof+.007,v,w-.21,.02,d-.21,'#8f9090')
    far.box(u,roof-.045,v,w+.08,.097,d+.08,cap)
    if(d>8&&w>8){
     for(const s of [-1,1]){
      box(u,roof+.105,v+s*(d*.5-.035),w+.08,.215,.165,cap)
      box(u+s*(w*.5-.034),roof+.105,v,.166,.215,d,cap)
     }
    }
 }
 function patch(points,col,dy=.09){
   const p=points.map(q=>world(...q))
   let area=0
   for(let i=0;i<p.length;i++){const b=p[(i+1)%p.length];area+=p[i][0]*b[1]-p[i][1]*b[0]}
   if(area>0)p.reverse()
   m.frame()
   plane(p,cell=>{
     const vs=cell.map(([x,z])=>[x,height(x,z)+dy,z])
     for(let j=1;j<vs.length-1;j++){
      let [l,u,v]=[vs[0],vs[j],vs[j+1]]
      if(Math.abs((u[0]-l[0])*(v[2]-l[2])-(v[0]-l[0])*(u[2]-l[2]))>.000001)m.tri(l,u,v,col)
     }
   })
   frame()
 }
 const pad=(u,v,r,b,col,h)=>patch([[u,v],[r,v],[r,b],[u,b]],col,h)
 function stripe(u,v,r,b,w,color,dy=.024){
   const d=Math.hypot(r-u,b-v),xx=(v-b)*w*.5/d,zz=(r-u)*w*.5/d
   patch([[u+xx,v+zz],[r+xx,b+zz],[r-xx,b-zz],[u-xx,v-zz]],color,dy)
 }
 function curb(u,v,r,b,w=.18,h=.119){
    stripe(u,v,r,b,w,paving,h)
    const d=Math.hypot(r-u,b-v),n=Math.ceil(d/.75),du=(r-u)/n,dv=(b-v)/n,dx=-dv*w*.5*n/d,dz=du*w*.5*n/d
    const vert=(x,z,y)=>[x,ground(x,z)+y,z]
    for(const side of [-1,1])for(let j=0;j<n;j++){
      const x=u+side*dx+j*du,z=v+side*dz+j*dv
      let p=vert(x,z,-.035),q=vert(x+du,z+dv,-.035),s=vert(x+du,z+dv,h),t=vert(x,z,h)
      if(side>0)m.quad(p,q,s,t,'#928d84');else m.quad(t,s,q,p,'#928d84')
    }
 }
 function walk(l,t,r,b,step=2.05){
    pad(l,t,r,b,paving,.098)
    for(let x=l+step;x<r;x+=step)stripe(x,t,x,b,.019,'#766e65',.106)
    for(let z=t+step;z<b;z+=step)stripe(l,z,r,z,.019,'#766e65',.106)
 }
 const letters=(...args)=>raised(m,...args)
 function vent(u,v,y,r=1){
    box(u,y+.18,v,1.24*r,.35,1.37*r,'#55565b')
    box(u,y+.55,v,1.1*r,.56,1.28*r,alum)
    for(let i=0;i<5;i++)box(u,y+.39+i*.073,v,1.132*r,.03,1.309*r,'#676866')
    box(u,y+.845,v,1.21*r,.111,1.37*r,cement)
 }
 function bench(u,v,angle=0){
    frame(u,v,angle)
    const y=ground(u,v)
    for(let s of [-1,1]){
      box(s*.82,y+.26,0,.082,.65,.48,ink)
      box(s*.82,y+.64,-.253,.062,.68,.07,ink)
      box(s*.82,y+.74,0,.07,.069,.56,ink)
      box(s*.82,y+.59,.23,.056,.34,.046,ink)
    }
    for(let i=0;i<4;i++)box(0,y+.485,i*.128-.18,2.05,.068,.115,'#6a4d37')
    for(let i=0;i<3;i++)box(0,y+.64+i*.115,-.265,2.04,.1,.045,'#73533b')
    frame()
 }
 function door(x,y,v,color,trim=alum){
    const h=2.25
    box(x,y+h*.5,v,1.97,h,.115,ink)
    for(let s of [-1,1]){
     const center=x+s*.469
     box(center,y+1.109,v+.067,.906,2.187,.093,color)
     box(center,y+1.362,v+.12,.701,1.297,.034,ink)
     face(center,y+1.364,v+.144,.654,1.241,glass)
     box(center,y+.138,v+.125,.894,.217,.032,trim)
     box(center-s*.323,y+1.06,v+.207,.03,.419,.036,trim)
     for(let q of [-1,1])box(center-s*.323,y+1.06+q*.19,v+.175,.036,.033,.09,trim)
    }
    face(x,y+2.501,v+.057,1.89,.427,glass)
    for(const s of [-1,1])box(x+s*.971,y+1.34,v+.074,.087,2.706,.123,trim)
    box(x,y+2.749,v+.091,2.028,.099,.17,trim)
 }
 function lamp(u,v,h=4.75){
   frame();const y=ground(u,v)
   m.rod([u,y-.09,v],[u,y+.38,v],.22,.202,cement,12)
   beam([u,y+.37,v],[u,y+h,v],.061,ink)
   box(u,y+h,v,.49,.12,.49,ink);box(u,y+h+.21,v,.35,.32,.35,'#e7ddbc')
   box(u,y+h+.398,v,.55,.117,.55,ink)
   m.rod([u,y+h+.456,v],[u,y+h+.753,v],.423,.035,blue,4)
 }
 return {frame,box,slab,face,beam,volume,patch,pad,stripe,curb,walk,letters,vent,bench,door,lamp,H,ground,far}
}

// One bay of the glazed high school wings. The uprights project past the
// glazing and a thin mullion separates the upper lights from the lower.
function bay({box,face},x,y,w=2.68,h=1.68,trim=alum){
 box(x,y,.049,w,h,.1,ink)
 face(x,y,.106,w-.126,h-.137,glass)
 for(const s of [-1,1])box(x+s*w*.488,y,.117,.067,h+.08,.113,trim)
 box(x,y,.135,.053,h,.066,trim)
 box(x,y+h*.19,.137,w,.054,.079,trim)
 box(x,y-h*.51,.134,w+.1,.117,.265,cement)
}
function highSchool(m,d){
 const {frame,box,face,beam,volume,patch,pad,stripe,curb,walk,letters,vent,bench,door,lamp,H,ground}=d
 const spruce='#226360',steel='#67635d',rust='#603e38'
 const wings=[
  [0,-7,40.1,28.8,'southHall'],[-106,-10.4,0,0,'south'],[-68,-26.6,0,-10.4,'south'],
  [0,-26.6,46.7,-7,'south'],[40.1,-7,46.7,0,'south'],[-119.5,-35,-68,-10.4,'sports'],
  [-136,-47,-119.5,-17.6,'west'],[-119.5,-47,-106,-35,'west'],[-106,-41.8,-68,-35,'west'],
  [-81,-51,-68,-41.8,'labs'],[-89,-78.9,0,-51,'labs'],[-8,-51,0,-26.6,'labs'],
  [-29,-51,-26,-26.6,'labs'],[-68,-51,-64.8,-26.6,'eastLink'],[0,-38,3,-26.6,'eastLink'],
  [74.5,-115.2,79.5,-110.7,'eastLink'],[19.2,-38,23.9,-35.5,'eastBridge'],[-78.8,-132,-66,-89,'northEdge'],[-66,-120.5,.6,-107,'north'],
  [-66,-107,0,-95,'connector'],[-40,-127.9,-25,-120.5,'north'],[-76.4,-146.8,-58.5,-134.5,'northEdge'],
  [-70.8,-134.5,-66,-132,'northEdge'],[-70.8,-89,-66,-78.9,'connector'],
  [8.9,-130,34.4,-38,'eastWing'],[.6,-130,8.9,-69,'eastLink'],[0,-69,8.9,-38,'eastBridge'],
  [3,-38,13,-26.6,'south'],[34.4,-130,74.5,-98.7,'eastEnd'],[34.4,-61.1,48.6,-36.9,'annex']
 ]
 for(const [l,t,r,b,key] of wings)volume(l,t,r,b,H[key])
 // The windowless brick auditorium turns into a deeply ribbed metal
 // elevation around the left corner. Thin returns cast real evening shadows.
 letters('REGIONAL HIGH SCHOOL',10.18,4.43,28.811,12.54,.655,ink,126)
 letters('AMHERST   PELHAM   LEVERETT   SHUTESBURY',10.16,3.78,28.812,12.42,.277,slate,99)
 box(20.05,6.557,28.887,40.16,.185,.22,chalk)
 for(const x of [1.42,37.9]){
    box(x,5.72,28.94,.34,.256,.256,steel);box(x,5.58,29.011,.29,.04,.17,white)
 }
 frame(0,0,west)
 box(14.34,2.67,.074,28.68,7.48,.15,rust)
 for(let t=.08;t<28.68;t+=.183)box(t,2.67,.17,.052,7.43,.079,'#503532')
 box(14.34,6.39,.242,28.74,.212,.48,alum)
 box(14.34,6.585,.124,28.8,.164,.45,white)
 box(14.36,1.5,.206,28.67,.044,.04,'#523735')
 frame()
 for(let i=0;i<27;i++){
    const x=-104.16+i*3.62
    bay(d,x,.872,3.04,1.86)
    box(x-1.74,.075,.168,.297,4.82,.336,brick)
    box(x,2.107,.255,3.62,.11,.68,alum)
 }
 // Recessed vestibule, metal canopy and triangular glazed skylight.
 const floor=ground(-3,0)+.102
 for(const x of [-6.43,-4.31,-2.19])door(x,floor,.07,spruce)
 box(-4.47,2.167,3.64,8.69,.168,7.8,cement)
 box(-4.47,2.371,3.65,8.81,.296,7.83,spruce)
 box(-4.47,2.593,3.65,8.92,.153,7.94,chalk)
 for(const u of [-8.38,-.51])for(const v of [.58,6.92]){
    box(u,.53,v,.203,3.36,.21,spruce);box(u,-.72,v,.42,.41,.42,cement)
 }
 const top=[-4.41,4.88,4.43]
 const corners=[[-7.49,2.68,7.08],[-1.33,2.68,7.08],[-1.33,2.68,1.78],[-7.49,2.68,1.78]]
 for(let j=0;j<4;j++){
    const a=corners[j],b=corners[(j+1)%4]
    m.tri(a,b,top,glass);beam(a,b,.068,spruce)
    for(let i=0;i<3;i++)beam(a.map((x,k)=>x+i*(b[k]-x)/3),top,.048,'#528382')
 }
 for(let k=0;k<4;k++)box(-7.27+k*1.86,2.061,5,.54,.051,.56,'#f2dcac')
 frame(34.4,-61.1,-west)
 for(let j=0;j<10;j++)for(let level=0;level<3;level++)bay(d,2.06+j*3.75,-1.02+level*3.52,3.14,2.22)
 frame(8.9,-130,west)
 for(let j=0;j<23;j++)for(let level=0;level<2;level++)bay(d,2.3+j*3.93,2.08+3.37*level,3.14,2.1)
 frame(34.4,-130,Math.PI)
 for(let i=0;i<6;i++)for(let j=0;j<3;j++)bay(d,2.68+i*4.02,-1.86+3.69*j,3.21,2.39)
 for(const [u,v,a,n,y] of [[-40,-120.5,Math.PI,6,-2.26],[-89,-51,0,14,-1.19],
    [-78.8,-132,west,10,-2.46],[-136,-47,west,7,-1.1],[-89,-78.9,west,6,-1.18]]){
   frame(u,v,a)
   for(let i=0;i<n;i++)bay(d,2.3+i*3.85,y,3.11,1.86)
 }
 frame()
 box(21.35,H.eastWing+.315,-78,1.34,.61,70,alum)
 for(let j=0;j<5;j++){
   const v=-112+16.31*j
   box(21.35,H.eastWing+.56,v,3.78,1.1,5.32,white)
   vent(21.35,v,H.eastWing+1.1,1.2)
 }
 for(const [u,v,key] of [[-128,-40,'west'],[-78,-22,'sports'],[-99,-29,'sports'],[-8,-21,'south'],[-16,-22,'south'],
    [-56,-12,'south'],[-48,-66,'labs'],[-60,-66,'labs'],[-26,-114,'north'],[54,-111,'eastEnd'],[45,-114,'eastEnd']])vent(u,v,H[key],1.55)
 // Entry plaza, brick planting beds and the diagonal bus lane.
 walk(-9.36,.18,-.17,29.48,2.42)
 walk(-104.85,2.64,-9.4,4.71)
 const edge=x=>22.63+(x+35)*.472
 patch([[-30,21.26],[-9.36,21.26],[-9.36,edge(-9.36)],[-30,edge(-30)]],paving,.098)
 patch([[-9.36,29.48],[1.44,29.48],[1.44,edge(1.44)],[-9.36,edge(-9.36)]],paving,.098)
 for(let u=-28.72;u<1.44;u+=2.42)stripe(u,u< -9.36?21.26:29.48,u,edge(u),.022,'#7d756a',.107)
 for(let v=23.67;v<38;v+=2.42){
   const u=Math.max(-30,(v-22.63)/.472-35)
   stripe(u,v,v<29.48?-9.36:1.44,v,.022,'#7d756a',.107)
 }
 for(const [l,r] of [[-35,-30],[1.44,25.38]])patch([[l,edge(l)-2.3],[r,edge(r)-2.3],[r,edge(r)],[l,edge(l)]],paving,.098)
 stripe(-71.2,20.73,-35,21.59,2.03,paving,.098)
 for(const [u,v,r,b] of [[-71,21.8,-35,22.63],[-35,22.63,-8.92,34.94],[-4.68,36.94,25.38,51.12]])curb(u,v,r,b)
 // Keep the clear space between the two painted edges free of hatching.
 for(const [a,b] of [[-35,-9.41],[-4.64,26]]){
    const z=x=>23.07+(x+35)*.472
    stripe(a,z(a),b,z(b),.107,yellow)
    stripe(a,z(a)+3.9,b,z(b)+3.9,.112,yellow)
    for(let u=a+.32;u<b-1.44;u+=2.15)stripe(u,z(u),u+1.31,z(u+1.31)+3.9,.113,yellow)
 }
 island(curb,highDivider,[2,12])
 patch([[-10.43,46.51],[-6.42,48.42],[-8.91,60.18],[-13.36,57.97]],paving,.088)
 for(let i=1;i<5;i++)stripe(-10.43-i*.586,46.51+2.29*i,-6.42-i*.498,48.42+2.35*i,.032,gray,.1)
 for(const [a,b] of [[-40.5,-10.83],[-6.29,27.32]]){
    // Preserve clearance to the mapped through lane as it bends east.
    const z=x=>51.35+.472*x,depth=1.79
    stripe(a,z(a),b,z(b),.12,yellow)
    stripe(a,z(a)-depth,b,z(b)-depth,.12,yellow)
    for(let u=a+.21;u<b-1.53;u+=2.14)stripe(u,z(u),u+1.4,z(u+1.4)-depth,.127,yellow)
 }
 crossing(d,[-8.92,34.94],[-4.68,36.94],[-10.43,46.51],[-6.42,48.42])
 for(const [u,v,len,t] of [[-67.8,22,16.2,.024]]){
    for(let i=0;i<=10;i++){
      const z=v+i*len/10
      stripe(u-1.71,z-1.71*t,u+1.71,z+1.71*t,.436,white,.037)
    }
    for(const s of [-1,1])stripe(u+1.71*s,v+1.71*s*t,u+1.71*s,v+len+1.71*s*t,.161,white,.038)
 }
 // Parking lot markings at this site are supplied by streetscape.mjs.
 for(const u of [-12,-16,-20,-24,-28])bench(u,20.34)
 for(const [u,v] of [[-10.45,10.82],[-32.94,19.54],[-56,19.1],[25.24,43.35],[37.1,44]])lamp(u,v)
}

// ARMS has a long precast belt and individual red sash units between
// masonry spandrels. The west entrance and the district lobby differ.
function middleSchool(m,d){
 const {frame,box,face,beam,volume,patch,pad,stripe,curb,walk,letters,vent,bench,door,lamp,H,ground}=d
 const cl=H.classrooms,light='#d6caba',taupe='#846a64',concrete='#d7ceb7',canopy=H.entrance
 for(const [l,t,r,b,h] of [
    [0,-77.6,91,-55,cl],[0,-55,17,-23,cl],[0,-23,91,0,cl],[54,-55,91,-23,cl],
    [23,-55,47,-23,H.library],[17,-40,23,-37,cl],[47,-40,54,-37,cl],
    [13,-139,16,-77.6,H.lowEnd],[55.8,-139,58.5,-77.6,H.lowEnd],
    [20,-183,51,-131,H.hall],[5,-177,20,-139,H.wings],[51,-176,66.8,-139,H.east],
    [-1.8,-177,5,-158,H.service],[16,-118.5,25,-87,H.theater],[10,-109,13,-99.6,H.lowEnd],[51,-184.8,55.3,-176,H.service]
 ])volume(l,t,r,b,h,tile)
 // Tapered auditorium profile. The end faces turn in at the center.
 for(const mesh of [m,d.far]){
   const color=mesh===m?tile:'#845c52',top='#cbc8bc'
   const stations=[[25,-118.5,-87,H.theater],[39,-114,-92,3.31],[55.8,-119.5,-84,H.lowEnd]]
   for(let i=0;i<2;i++){
     const [l,t,b,y]=stations[i],[r,f,g,h]=stations[i+1]
     mesh.quad([l,y,b],[r,h,g],[r,h,f],[l,y,t],top)
     mesh.quad([l,-7,b],[r,-7,g],[r,h,g],[l,y,b],color)
     mesh.quad([r,-7,f],[l,-7,t],[l,y,t],[r,h,f],color)
     if(mesh===m){
        beam([l,y,b],[r,h,g],.113,light);beam([l,y,t],[r,h,f],.113,light)
     }
   }
 }
 // Two slim strips of mechanical plant on top of the library.
 for(let u of [27,43]){
    box(u,H.library+.34,-39,1.49,.61,28,cement)
    for(let j=0;j<4;j++)vent(u,-48+6*j,H.library+.62,.85)
 }
 for(let j=0;j<6;j++)for(const v of [-67,-13])vent(5.52+j*14.45,v,cl,.91)
 for(let j=0;j<5;j++)vent(23+6*j,-166,H.hall,1.32)
 for(let v=-173;v< -141;v+=5){
   box(4.79,.54,v,.432,10.32,.43,light);box(67,.79,v,.427,10,.41,light)
 }
 function bands(l,r){
    const x=(l+r)*.5,w=r-l
    box(x,3.746,.098,w,.651,.226,light)
    box(x,4.146,.123,w,.184,.273,slate)
    box(x,.012,.191,w,.657,.42,concrete)
    box(x,-.367,.145,w,.097,.324,slate)
 }
 function sash(x,y=1.874,full=true){
    const h=full?3.015:1.77
    box(x,y,.04,1.18,h,.106,red)
    box(x,y+(full?.334:0),.097,1.067,.699,.033,black)
    face(x,y+(full?.334:0),.121,1.003,.579,glass)
    if(full)face(x,y-.723,.116,1.062,1.427,taupe)
    face(x,y+(full?1.079:.568),.113,1.051,full?.711:.394,light)
    box(x,y-h*.5,.117,1.24,.077,.219,alum)
 }
 function pier(x){
    box(x,1.875,.097,.287,3.31,.179,concrete)
    box(x,-1.405,.17,.379,2.11,.375,concrete)
    box(x,-2.48,.154,.424,.129,.334,slate)
 }
 frame();bands(0,91)
 letters('REGIONAL',4.02,2.056,.012,2.68,.34,light)
 letters('MIDDLE SCHOOL',4.02,1.552,.012,4.52,.344,light)
 letters('DISTRICT OFFICES',17.52,-.134,.406,4.96,.33,ink)
 for(let x=8.93;x<90;x+=5.21){
    pier(x+1.57)
    for(let t of [x+.79,x+2.35]){
       if(t<90){sash(t);sash(t,-1.285,false)}
    }
 }
 box(17.55,-1.744,.084,3.77,2.73,.169,ink)
 door(17.53,-3.13,.207,red)
 for(const x of [15.84,19.18])box(x,-1.65,.225,.262,2.63,.45,tile)
 box(5.29,-2.047,.081,1.19,2.29,.176,red)
 box(5.684,-2.142,.188,.15,.063,.1,alum)
 frame(0,0,west);bands(-77.6,0)
 for(let i=0;i<15;i++){
    const x=-75.1+i*5.159
    pier(x)
    for(const t of [x-1.154,x+1.154]){
       sash(t)
       if(t< -49.6||t> -28.4)sash(t,-1.27,false)
    }
 }
 for(const k of [-51,-26])box(k,-1.788,.124,.577,2.905,.308,tile)
 box(-38.85,-1.792,.39,8.383,2.99,.817,ink)
 for(const x of [-42.68,-35.05]){
    box(x,-1.891,1.504,.669,3.207,3.128,tile)
    box(x,-3.122,1.491,.731,.318,3.267,cement)
 }
 for(let j=0;j<3;j++)door(-40.981+2.126*j,-3.188,.835,'#ad8961',alum)
 // Blue drop-off canopy. Posts clear the curb ramp and lettering faces the road.
 box(-38.9,canopy-.47,4.265,20.2,.478,8.53,light)
 box(-38.9,canopy-.253,8.343,20.27,.877,.38,sky)
 box(-38.9,canopy+.26,4.25,20.37,.179,8.79,slate)
 box(-38.9,canopy+.45,8.481,20.34,.245,.233,ink)
 box(-38.9,canopy-.717,8.347,20.37,.066,.399,alum)
 letters('AMHERST REGIONAL MIDDLE SCHOOL',-38.92,canopy-.522,8.548,13.88,.469,white,52)
 for(const x of [-48.2,-43.83,-34.05,-29.6]){
    box(x,-1.848,8.025,.279,3.355,.258,sky)
    box(x,-3.38,8.025,.313,.118,.315,alum)
 }
 for(const z of [2,4.23,6.79])for(let i=0;i<6;i++){
    const x=-47.18+i*3.296
    m.rod([x,canopy-.731,z],[x,canopy-.704,z],.244,.267,gray,12)
    m.rod([x,canopy-.752,z],[x,canopy-.73,z],.199,.21,'#f6cf93',12)
 }
 frame(91,0,-west);bands(0,77.6)
 for(let i=0;i<14;i++){const x=4.8+5.1*i;sash(x);pier(x+1.77);sash(x,-1.18,false)}
 frame(91,-77.6,Math.PI);bands(0,91)
 for(let i=0;i<23;i++)bay(d,2.74+3.85*i,1.996,2.37,2.31,red)
 frame()
 // Graded forecourt, drop-off crossing and sidewalks at the district offices.
 walk(-8.608,-49.12,-.01,-28.66)
 walk(-8.61,-77.64,-6.72,-49.12)
 walk(-8.61,-28.66,-6.72,2.92)
 for(const [a,b] of [[-77.63,-40.83],[-37.04,2.82]]){
   curb(-8.6,a,-8.6,b);stripe(-9.94,a,-9.94,b,.072,yellow)
 }
 pad(-8.55,-40.11,-7.94,-37.77,'#c59143',.13)
 crossing(d,[-21.5,-40.67],[-21.5,-37.26],[-8.6,-40.67],[-8.6,-37.26])
 island(curb,middleDivider,[2,13])
 patch([[-26.63,-42.39],[-21.47,-42.4],[-21.55,-35.52],[-26.77,-35.52]],paving,.086)
 stripe(-24.13,-42.36,-24.13,-35.51,.028,gray,.102)
 for(const v of [-40.17,-37.92])stripe(-26.67,v,-21.49,v,.027,gray,.102)
 for(const v of [-106.28,-103.27])stripe(-22.1,v,-7.1,v,.209,white)
 for(let x=-21.93;x< -7;x+=1.463)stripe(x,-106.28,x,-103.27,.33,white)
 walk(-8.61,-129.8,-6.72,-77.64)
 walk(-6.71,-107.1,10,-102.54)
 // Stencil viewed from the curb. Each glyph is clipped to the graded
 // pavement before it is raised, so it stays legible at grazing angles.
 function stencil(text,v){
    let next=v
    for(const c of text){
      const [advance,tris]=glyphs.glyphs[c]
      for(const tri of tris){
         const pts=[0,2,4].map(k=>[-9.02-tri[k+1]*.557/glyphs.cap,next-tri[k]*.00055])
         patch(pts,'#c59438',.028)
      }
      next-=(advance+112)*.00055
    }
 }
 stencil('FIRE LANE',-31.76);stencil('FIRE LANE',-42.36)
 for(let v=-95.5;v< -43;v+=2.9)stripe(-21.44,v,-16.29,v,.102,yellow)
 for(let v=-35.1;v< -11;v+=2.9)stripe(-21.58,v,-16.33,v,.102,yellow)
 walk(-8.61,2.96,87.7,4.79)
 walk(15.72,.1,19.39,2.96)
 walk(4.51,0,6.14,2.96)
 for(let i=0;i<17;i++)stripe(20.31+i*2.89,5.03,19.39+i*2.89,10.34,.083,yellow)
 for(let k=0;k<7;k++)stripe(14.14+k*.714,5.02,12.93+k*.714,10.27,.067,yellow)
 for(const v of [-73,-25,-6])bench(-5.97,v,west)
 for(const u of [23.75,33.64,53.86])bench(u,2.26)
 for(const v of [-75,-53,-21,-4])lamp(-6.34,v)
}
export function regionalSchool(name,m){
 const d=builder(name,m)
 if(name==='middle')middleSchool(m,d)
 else if(name==='high')highSchool(m,d)
 else throw Error('Unrecognized campus')
 return d.far
}
