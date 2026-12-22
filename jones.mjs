// The Jones Library on Amity Street, before the expansion. Local u runs
// east along the front, v toward the street. Heights use the map datum.
// Roof breaks fitted against the 2015 returns. Ornament is interpretive.
import {Model} from '../src/models.js'
import {random} from '../src/geo.js'
import {height} from './graded-height.mjs'
import {pane} from './loop-detail.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const A=-.038, pi=Math.PI, C=Math.cos(A), S=Math.sin(A)
export const point=(u,v)=>[-484.35+C*u-S*v,1550.35+S*u+C*v]
export const libraryCell='-4,10'
export const isJones=([x,z])=>x===-486.1&&z===1529.1
const ground=(u,v)=>height(...point(u,v))
const plaster='#e1ddcf',trim='#ede9df',recess='#3c3834',cream='#cbc4b5',patina='#5b635f',lead='#525255',iron='#373a38',slate='#00ffff',water='#ffff00'
const stone=-9,brick=-15
const shades=['#a39987','#b8ad99','#978e80','#948c81','#c1b39b','#ac9e8c','#b8a489','#aeaa9b']
const sides=[-1,1],bays=[-7.24,-3.63,0,3.63,7.24]
export function jones(m,far=false){
 const rng=random(1928),choice=()=>shades[Math.floor(rng()*shades.length)]
 function frame(u=0,v=0,a=0){const [x,z]=point(u,v);m.frame(x,0,z,A+a)}
 const box=(...a)=>m.box(...a)
 const rod=(a,b,r,c,n=5)=>m.rod(a,b,r,r,c,n)
 function poly(c,...vs){
  if(far)c=c===stone?'#a29683':c===brick?'#894e3e':c===slate?'#555760':c===water?'#5b717e':c
  if(!far&&c===slate){
   // The shared cyan swatch is tinted terracotta. Project grey slate
   // along the actual pitch so the courses stay level on both slopes.
   const [a,b,d]=vs,axis=Math.abs(b[0]-a[0])>.01?0:2,cross=2-axis
   const dy=Math.abs(d[1]-a[1]),dz=Math.abs(d[cross]-a[cross])
   vs=vs.map(p=>[...p,p[axis]/3.32,(p[1]-a[1])*Math.hypot(dy,dz)/(Math.max(.01,dy)*3.32)])
   c=-10
  }
  for(let i=1;i<vs.length-1;i++){
   let tri=[vs[0],vs[i],vs[i+1]]
   if(typeof c==='string')m.tri(...tri.map(p=>p.slice(0,3)),c)
   else for(const p of tri)m.vert(...p.slice(0,3),{r:c,g:p[3],b:p[4]})
  }
 }
 const panel=(x,y,z,w,h,c)=>poly(c,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z])
 // Corner blocks, shallow reveals and glass use different depths. Small
 // horizontal and vertical glazing bars are single ribbons, not cuboids.
 function sash(x,y,z,w=1.36,h=2.34,n=4,r=6,detail=true){
  if(far){panel(x,y,z+.08,w,h,'#4f5759');return}
  panel(x,y,z+.024,w+.28,h+.29,recess)
  box(x,y,z+.056,w+.19,h+.2,.095,plaster)
  panel(x,y,z+.109,w+.043,h+.043,'#706e67')
  pane(m,x,y,z+.118,w,h)
  box(x,y-h*.5-.11,z+.134,w+.34,.115,.28,cream)
  if(!detail){panel(x,y,z+.147,w,.063,trim);return}
  box(x,y+h*.5+.105,z+.125,w+.29,.066,.23,trim)
  for(let i=1;i<n;i++)panel(x+w*(i/n-.5),y,z+.141,.023,h,plaster)
  for(let j=1;j<r;j++)panel(x,y+h*(j/r-.5),z+.144,w,j*2===r?.068:.024,trim)
 }
 function wall(x,z,w,b,t,material){
  const l=x-w/2,r=x+w/2,f=material===stone?5.08:3.55
  poly(material,[l,b,z,l/f,b/f],[r,b,z,r/f,b/f],[r,t,z,r/f,t/f],[l,t,z,l/f,t/f])
 }
 // A gambrel bents along the local x axis. Side gables get the same
 // material as their walls, including the part above the lower break.
 function block(u,v,a,w,d,e,b,r,k,mat,base=1.82){
  frame(u,v,a)
  const x=w*.5,z=d*.5
  for(const sign of sides){
   frame(u,v,a+(sign===1?0:pi))
   wall(0,z,w,base,e,mat)
   for(const [p,q] of [[[z+.28,e],[k,b]],[[k,b],[0,r]]]){
    const [j,y]=p,[l,h]=q
    poly(slate,[-x-.22,y,j],[x+.22,y,j],[x+.22,h,l],[-x-.22,h,l])
   }
   box(0,e-.075,z+.096,w+.55,.18,.39,cream)
   if(!far){
    box(0,e-.29,z+.035,w+.12,.25,.124,plaster)
    box(0,e+.02,z+.28,w+.57,.097,.134,patina)
    box(0,b,k,w+.48,.06,.088,lead)
   }
   frame(u,v,a+sign*pi/2)
   wall(0,x,d,base,e,mat)
   const path=[[-z,e],[-k,b],[0,r],[k,b],[z,e]]
   poly(mat,...path.map(([t,y])=>[t,y,x,t/4,y/4]).reverse())
   for(let i=1;i<path.length;i++)rod([...path[i-1],x+.12],[...path[i],x+.12],.128,plaster)
  }
  frame(u,v,a)
  box(0,r+.025,0,w+.58,.106,.15,lead)
 }
 function chimney(u,v,base,t,w){
  for(let i=0;i<4;i++){
   frame(u,v,i*pi/2);wall(0,w/2,w,base,t,stone)
  }
  box(0,t-.15,0,w+.18,.21,w+.18,'#a79883')
  box(0,t,0,w+.26,.13,w+.26,lead)
  if(!far)box(0,t+.105,0,w-.23,.16,w-.24,recess)
 }
 function peak(x,z,y,w,h,depth){
  let a=x-w/2,b=x+w/2
  poly(plaster,[a,y,z],[b,y,z],[x,y+h,z])
  for(let s of sides){
   const p=[x+s*w/2,y,z],q=[x,y+h,z]
   const band=[p,[p[0],y,z-depth],[x,y+h,z-depth],q]
   poly(slate,...(s>0?band:band.reverse()))
   rod([p[0],y,z+.07],[x,y+h,z+.07],.086,trim)
   if(!far)rod([x+s*w*.392,y+.075,z+.02],[x,y+h-.093,z+.02],.031,cream)
  }
  box(x,y,z,w+.08,.114,.21,trim)
 }
 function dormer(x,e,z,w,h,pointed=true){
  box(x,e+h*.49,z-1.16,w,h,2.35,far?'#bdbbb1':'#53575d')
  panel(x,e+h*.5,z+.019,w,h,plaster)
  sash(x,e+h*.5,z+.03,w-.31,h-.26,3,4,true)
  if(pointed)peak(x,z+.15,e+h,w+.36,.59,2.64)
  else box(x,e+h+.035,z-1.18,w+.31,.14,2.72,lead)
 }
 block(0,-6.98,0,19.12,13.96,13.19,16.99,18.43,4.17,stone)
 block(-14.48,-8.43,0,10.34,10.15,9.48,12.71,14.43,2.89,stone)
 block(15.06,-13.51,0,11.43,9.46,9.42,12.63,14.4,2.87,stone)
 block(-12.86,-21.55,pi/2,19.24,9.44,9.48,12.46,13.57,2.45,brick)
 block(13.57,-25,pi/2,16.9,11.91,9.44,13.08,14.42,3.26,brick)
 block(-14.25,-37.24,pi/2,15.56,11.9,10.5,13.46,15.14,3.35,brick)
 block(-2.35,-37.54,0,20.26,10.9,9.51,12.77,14.18,3.14,brick)
 block(12.91,-37.82,0,12.92,12.98,10.42,14.1,16.31,3.54,brick)
 // Low link between the original rear wall and the skylight, west
 // gallery and projecting bays. These are below the overlapping eaves.
 frame()
 box(0,5.71,-15.65,18.54,7.14,5.12,far?'#865440':'#ff00ff')
 box(0,9.436,-15.65,18.74,.32,5.26,'#616468')
 box(8.36,10.03,-15.65,2.09,6.36,5.12,far?'#865440':'#ff00ff')
 box(8.36,13.24,-15.65,2.19,.17,5.16,lead)
 box(-18.38,6.43,-19.08,2.6,5.24,12.51,far?'#97684d':'#ff00ff')
 box(-18.38,9.12,-19.08,2.88,.23,12.76,lead)
 frame(-19.68,-19.08,pi/2)
 for(const x of [-4.22,-1.46,1.46,4.22])sash(x,7.41,0,1.58,1.91)
 frame(-20.19,-37.13,pi/2)
 box(0,6.36,.438,13.06,8.98,1.13,far?'#885546':'#ff00ff')
 box(0,10.92,.438,13.5,.21,1.38,lead)
 box(0,6.06,1.74,4.94,8.4,2.86,plaster)
 peak(0,3.33,10.25,5.36,1.27,3.83)
 for(let x of [-4.81,-3.12,3.12,4.81])sash(x,8.48,1,1.14,1.9)
 for(let x of [-1.23,1.23]){sash(x,8.33,3.17,1.32,2.02);sash(x,5,3.17,1.17,1.75)}
 for(const s of sides)chimney(s*8.91,-7,17.6,21.3,1.42)
 chimney(15.24,-13.66,13.7,16.36,1.12)
 // Central glazed court. Four triangular faces with continuous hip caps,
 // a centre ridge hub and a matching lattice on the opposite sides.
 frame(-.82,-25.41)
 box(0,5.24,0,16.43,8.04,15.86,far?'#76564b':'#ff00ff')
 for(let j=0;j<4;j++){
  frame(-.82,-25.41,j*pi*.5)
  const z=7.23
  poly(water,[-z,9.28,z],[z,9.28,z],[0,12.82,0])
  rod([-z,9.325,z],[0,12.87,0],.095,cream)
  if(far)continue
  for(let i=-7;i<=7;i++){
   let x=i*z/8,v=Math.abs(x)
   rod([x,9.34,z],[x,12.88-v*3.54/z,v],.042,plaster,4)
   if(i>0)rod([-v,12.88-v*3.54/z,v],[v,12.88-v*3.54/z,v],.034,cream,4)
  }
 }
 frame()
 for(const x of bays){
  if(x)sash(x,7.96,0,1.35,2.41)
  sash(x,11.57,0,1.35,2.22)
  dormer(x,13.41,-.24,1.53,2.07)
 }
 for(const s of sides){
  frame()
  let x=s*7.1,z=s>0?2.82:3.18
  box(x,6.73,z*.5,4.94,5.72,z,cream)
  box(x,5.23,z*.5,5.06,1.03,z+.11,'#948674')
  if(!far)for(let i=0;i<21;i++)panel(x,5.82+i*.176,z+.018,4.87,.022,'#948c80')
  sash(x,7.76,z+.054,2.44,2.62,5,5)
  for(let j of sides){
   box(x+2.38*j,7.64,z+.048,.23,3.81,.18,plaster)
   frame(x,z*.5,j*pi/2);sash(0,7.66,2.47,1.23,2.38,3,5)
   frame()
  }
  peak(x,z+.27,9.56,5.46,1.58,z+1.22)
  for(let i=0;i<10&&!far;i++)box(x-2.29+i*.51,9.414,z+.126,.094,.155,.126,trim)
  frame(0,-6.98,s*pi/2)
  for(let x of [-3.76,0,3.76])if(s*x>1.4)sash(x,11.59,9.56,1.31,2.04)
  for(let x of [-3.76,0,3.76])sash(x,15.03,9.56,1.25,1.86,4,5)
  for(let x of [-2.27,2.27])sash(x,17.22,9.56,.66,.65,3,2)
  frame()
  if(!far){
   for(let i=0;i<11;i++)box(s*9.32,10.12+i*.3,.031,i%2?.56:.38,.278,.113,choice())
   for(let x of [3.63*s,7.24*s]){
    for(let j=0;j<5;j++)box(x+(j-2)*.394,9.48+(j===2?.064:0),.05,.38,j===2?.414:.31,.143,choice())
    for(let t of sides)for(let i=0;i<8;i++)box(x+t*.896,6.82+i*.313,.017,i%2?.24:.35,.296,.085,choice())
   }
   rod([s*9.1,9.73,.21],[s*9.1,13.14,.21],.065,patina)
  }
 }
 frame()
 if(!far)for(let i=0;i<54;i++)box(-9.42+i*.356,12.94,.152,.127,.128,.17,trim)

 // Side wings, the garden front and the east reading room.
 frame(-19.65,-8.43,pi/2)
 for(const x of [-1.91,1.91])sash(x,7.59,0,1.42,2.39)
 sash(0,11.21,0,1.29,1.69)
 frame(-14.48,-3.355)
 for(const x of [-2.21,2.21]){sash(x,7.63,0,1.34,2.3,4,5);dormer(x,9.72,-.36,1.51,1.42,false)}
 frame(15.06,-8.78)
 for(const x of [-2.2,2.2]){sash(x,7.58,0,1.37,2.26,4,5);dormer(x,9.72,-.36,1.51,1.42,false)}
 frame(20.775,-13.51,-pi/2)
 for(const x of [-1.94,1.94])sash(x,11.17,0,1.31,1.64,4,4)
 box(0,8.91,1.11,10.64,.27,2.72,plaster)
 box(0,9.08,1.11,10.85,.14,2.85,lead)
 for(const x of [-4.32,-1.4,1.4,4.32])box(x,7.13,2.01,.25,3.61,.25,cream)
 box(0,4.86,1.05,10.38,1.23,2.45,'#9b917e')
 box(0,6.953,.076,1.82,3.08,.17,plaster)
 sash(0,7.55,.16,1.29,1.45,4,3)
 for(const x of [-3.3,3.3])sash(x,7.3,0,1.4,2.28)
 for(const [u,v,a,w,count,b,e,f] of [[-17.58,-21.55,pi/2,17,5,4.67,7.59,false],[19.525,-25,-pi/2,13,5,4.48,7.64,false],
 [-20.2,-37.24,pi/2,14,5,5.04,8.58,true],[19.37,-38.33,-pi/2,12.94,4,4.51,8.66,true],
 [12.91,-44.31,pi,11,4,4.48,8.63,true],[-14.25,-45.02,pi,11,4,4.92,8.64,true],[-1.39,-42.99,pi,14,5,4.37,7.82,false]]){
  frame(u,v,a)
  for(let i=0;i<count;i++){
   const x=w*((i+.5)/count-.5)
   if(u!==-1.39||Math.abs(x)>2.49){
    sash(x,b,0,1.27,1.76,3,4,false)
    sash(x,e,0,1.36,1.88,4,4,true)
   }
   if(!f&&u!==-1.39)dormer(x,9.8,-.57,1.52,1.36,false)
  }
  if(f&&a!==pi)for(const x of [-3.35,0,3.35])sash(x,12.11,0,1.21,1.34,3,4)
 }
 frame(-1.39,-43,pi)
 box(0,5.2,.55,4.39,8.98,1.39,cream);peak(0,1.38,9.54,4.92,1.88,3.64)
 sash(0,4.44,1.246,1.17,1.9,4,4)
 sash(0,7.78,1.246,1.42,2.24,4,5)
 for(const x of [-1.38,1.38])sash(x,7.72,1.246,.5,2.11,2,5)
 function fan(y,z,r,n){
  const p=t=>[r*Math.cos(t),y+r*Math.sin(t),z]
  for(let i=0;i<n;i++){
   const a=p(pi*i/n),b=p(pi*(i+1)/n)
   poly(water,[0,y,z],a,b)
   rod(a,b,.064,plaster)
   if(!far)rod([0,y,z+.01],a,.022,cream,4)
  }
 }
 fan(9.02,1.38,.762,12)
 frame(19.37,-38.33,-pi/2);fan(13.19,.13,1.81,16)
 frame()
 box(0,7.29,.072,3.03,3.28,.18,plaster)
 if(far)return
 // Door, side lights, transom, fluted jambs and broken scroll pediment.
 box(0,7.05,.178,1.37,2.54,.084,recess)
 box(0,7.05,.232,1.21,2.46,.089,plaster)
 pane(m,0,7.54,.29,1.04,1.28)
 for(let j=-1;j<=1;j++)panel(j*.26,7.54,.314,.032,1.28,plaster)
 for(let j=-1;j<=1;j++)panel(0,7.54+j*.319,.317,1.06,.034,plaster)
 box(-.48,6.99,.343,.076,.25,.11,'#a68d55')
 for(const s of sides){
  box(s*.28,6.36,.293,.479,.734,.043,'#9d9686')
  box(s*.28,6.36,.326,.414,.675,.061,plaster)
  for(let a of sides)rod([s*.28-.18,6.36+a*.297,.353],[s*.28+.18,6.36-a*.297,.353],.026,cream)
  pane(m,s*.914,7.378,.203,.333,1.803)
  for(let j=-2;j<=2;j++)panel(s*.914,7.38+j*.302,.241,.343,.039,trim)
  box(s*1.311,7.079,.242,.344,2.732,.24,plaster)
  for(let k=-2;k<=2;k++)panel(s*1.312+.056*k,7.19,.364,.021,2.454,'#aaa696')
  for(let y of [5.89,8.39,8.972])box(s*1.308,y,.29,.46,.146,.36,trim)
  for(let j=0;j<5;j++)rod([s*(1.42-.204*j),9.217+j*.143,.362],[s*(1.209-.204*j),9.375+j*.143,.362],.093,plaster,8)
  let p=[s*.441,9.94,.362]
  for(let i=1;i<=18;i++){
   let a=1.62+i*.391,r=.28-i*.013
   let q=[s*(.44+r*Math.cos(a)),9.677+r*Math.sin(a),.362]
   rod(p,q,.079,trim,6);p=q
  }
 }
 for(let j=-3;j<=3;j++)pane(m,.333*j,8.658,.193,.283,.358)
 for(const [y,w,h,d] of [[8.356,2.49,.123,.384],[8.99,3.172,.124,.61],[9.11,3.332,.133,.743],[9.205,3.49,.073,.827]])box(0,y,d/2,w,h,d,trim)
 m.ball(0,9.474,.41,.184,.276,.165,'#d2c5a8',true)
 for(let i=-3;i<=3;i++)m.rod([0,9.64,.423],[i*.067,10-Math.abs(i)*.079,.47],.054,0,plaster)
 box(-2.25,6.913,.093,.551,.42,.188,'#343b3b')
 for(let i=0;i<5;i++)panel(-2.25,7.042-i*.062,.193,i?.37:.453,.025,'#c0ad75')
 rod([-2.26,8.244,.092],[-2.26,9.32,1.38],.032,iron)
 for(const [j,c] of ['#893a62','#405790','#57805a','#efc559','#ce682b','#9c3130'].entries()){
  const p=(i,k)=>[-2.254+.059*Math.sin(i*1.133)-k*.3,8.461+i*.127-k*1.327,.383+i*.155+.059*k]
  poly(c,p(j,1),p(j+1,1),p(j+1,0),p(j,0));poly(c,p(j,0),p(j+1,0),p(j+1,1),p(j,1))
 }
 // Granite treads tied into a ground-following walkway with walk tags.
 function tread(u,v,w,d,y){
  box(u,y-.182,v,w,.348,d,'#9a9689')
  const p=(x,z)=>[x,y,z,x*.43,z*.5]
  poly(-6,p(u-w/2,v-d/2),p(u-w/2,v+d/2),p(u+w/2,v+d/2),p(u+w/2,v-d/2))
 }
 tread(0,.629,3.422,1.17,5.831)
 tread(0,1.415,3.722,.421,5.651)
 const edge=(u,v)=>[u,ground(u,v)+.049,v,(u+1.07)/2.14,v*.505]
 for(let j=0;j<32;j++){
  let a=1.52+j*.5,b=a+.5
  // Meet the public sidewalk on its skew (-1.066,17.64) to
  // (1.066,17.52). Never pave across the existing curb ramp.
  poly(-6,edge(-1.066,a),edge(-1.066,j===31?17.639:b),edge(1.066,b),edge(1.066,a))
 }
 for(const s of sides){
  rod([1.49*s,5.77,.79],[1.49*s,6.61,.79],.029,iron)
  rod([1.49*s,5.398,1.945],[1.49*s,6.268,1.945],.029,iron)
  rod([1.49*s,6.68,.578],[1.49*s,6.211,2.183],.04,iron)
  // Recessed foundation beds. Foliage is instanced in jonesGround.
  for(let i=0;i<23;i++){
   let u=(2.26+i*.394)*s,v=(i>5?3.61:.83)+rng()*.61,y=ground(u,v)
   m.ball(u,y-.044,v,.83,.118,.68,'#544631',true,rng)
  }
 }
}
export function jonesGround(meta,pixels){
 const found=meta[1].filter(isJones)
 assert.equal(found.length,1)
 // Keep the original mapped main entrance and rear outline. Close a gap
 // between the measured western ell and the stone gable. The east portico
 // is open between posts. Heights live in the near mesh.
 const rect=(u,v,w,d)=>[...point(u,v),w,d,A,[]]
 const rnd=random(1993)
 function plant(u,v,h,r,id){
  const [x,z]=point(u,v)
  meta[0].push([id,x,ground(u,v)-.09,z,rnd()*pi*2,r,.09,r*.93,h])
 }
 for(const s of sides){
  for(let i=0;i<26;i++){
   let u=2.38+i*.346,v=(i>5?3.79:1.16)+rnd()*.97
   let t=.6+.71*rnd()+.7*(Math.cos(u*1.7)+1)*.4
   plant(u*s,v,t,t*.133,6+i%5)
   if(i%2===0)plant(u*s,v+.43,.51+rnd()*.31,.11,7+i%4)
  }
  plant(s*11,4.88,s===1?6.1:5.48,.59,8)
  plant(s*15.56,-1.08,2.04,.32,6)
 }
 plant(-19.1,6.41,9.56,.78,7)
 plant(16.13,11.37,7.92,.61,10)
 plant(6.01,-46.99,5.73,.536,8)
 plant(-10.42,-47.5,6.48,.5,7)
 for(const x of [-4.32,-1.4,1.4,4.32])meta[1].push(rect(22.785,-13.51-x,.25,.25))
 meta[1].push(rect(-14.5,-8.4,10.31,10.12),rect(15.06,-13.51,11.43,9.46))
 for(let j=0;j<288;j++)for(let i=0;i<288;i++){
  const x=-576+i*.5+.25+484.35,z=1440+j*.5+.25-1550.35,u=C*x+S*z,v=C*z-S*x
  if(Math.abs(u)<1.11&&v>1.46&&v<18.36)pixels.set([171,165,151],(j*288+i)*4)
  if(Math.abs(u)>1.2&&Math.abs(u)<18.02&&v>1&&v<17.99)pixels.set([111,139,67],(j*288+i)*4)
 }
}
export function writeJonesRoof(){
 const far=new Model();jones(far,true)
 const i32=(...a)=>Buffer.from(Int32Array.from(a).buffer)
 const floats=a=>Buffer.from(Float32Array.from(a).buffer)
 assert(far.col.every(c=>Number.isFinite(c)&&c>=0))
 writeFileSync('Unity/Assets/Resources/JonesRoof.bytes',Buffer.concat([i32(1),floats([-486.1,1529.1]),i32(-4,10,far.pos.length*8),floats(far.pos),floats(far.col)]))
 return far.pos.length/9
}
