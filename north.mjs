import {poles,extension} from './north-utilities.mjs'
// East Pleasant Street, North Cemetery. Coordinates in the game's east/south frame.
// AMH.802 is a reference for materials and layout, not a plot register.
import {writeFileSync as write} from 'node:fs'
import {createCanvas} from '@napi-rs/canvas'
import {random,project} from '../src/geo.js'
import map from './map-native.mjs'
import figures from '../src/north-relief.json' with {type:'json'}
import {height} from './graded-height.mjs'
import {carving,stoneTexture,Dressed} from './north-stone.mjs'
import {cemeteryDrives} from './widths.mjs'
const {relief,crowns}=figures
const base='Unity/Assets/Resources/',rand=random(20572018)
const roads=map.roads.filter(r=>r[1]>=0),segments=[]
for(const [id,w] of cemeteryDrives){
 const p=roads[id][2]
 for(let i=2;i<p.length;i+=2)segments.push([{x:p[i-2],z:p[i-1]},{x:p[i],z:p[i+1]},w/2])
}
const clearance=(x,z)=>Math.min(...segments.map(([a,b,w])=>project(x,z,a,b).d-w))
const a=.145,c=Math.cos(a),s=Math.sin(a),yaw=Math.PI*.5+a
const world=(u,v)=>[66+c*u-s*v,-2067.2+s*u+c*v]
const local=(x,z)=>[(x-66)*c+(z+2067.2)*s,(z+2067.2)*c-(x-66)*s]
const trees=[],plots=[],walls=[],works=[],width=1024
const shade=createCanvas(width,width),g=shade.getContext('2d')
g.fillStyle='white';g.fillRect(0,0,width,width)
g.scale(4,4);g.translate(-32,2176)
function contact(x,z,r,d,k=.58){
 g.save();g.translate(x,z);g.rotate(a);g.scale(r,d)
 const ink=g.createRadialGradient(0,0,0,0,0,1)
 ink.addColorStop(0,'rgba(8,6,5,'+k+')');ink.addColorStop(1,'rgba(60,54,42,0)')
 g.fillStyle=ink;g.fillRect(-1,-1,2,2);g.restore()
}
function tree(x,z,h,breadth,kind){
 if(clearance(x,z)<.84||trees.some(([u,v,H])=>Math.hypot(u-x,v-z)<Math.min(H,h)*.31+1))return
 trees.push([x,z,h,breadth,kind,rand()*360])
 contact(x,z,.65+h*.11,.65+h*.11,.48)
}
// The large oak is positioned from the fence break in the newer ortho.
// Discard the 2015 high return inside a curbed plot now open to the sky.
tree(75.56,-2090.8,27.8,2.09,10)
tree(69.7,-2046.1,14.4,1.09,11)
tree(65.37,-2014.3,13.9,1.02,13)
tree(92.5,-2039.1,17.6,1.29,9)
tree(106.8,-2034.2,14.4,.92,16)
tree(104,-2018.3,11.7,.92,13)
for(const [x,z,h] of crowns){
 const [u,v]=local(x,z)
 if(u<12||u<89&&v<54&&v>-65||h<5.6)continue
 const pine=v< -59||u>132||rand()>.52
 tree(x,z,h,Math.min(1.33,.23+h*.042),pine?15+Math.floor(rand()*3):Math.floor(rand()*15))
}
for(let u=11;u<168;u+=4+rand()*4){
 for(const v of [-73,71])tree(...world(u,v+rand()*1.6),8+rand()*12,.77+rand()*.47,15+Math.floor(rand()*3))
}
for(let i=0;i<75;i++){
 const u=rand()<.5?101+rand()*59:164+rand()*4,v=-61+rand()*123
 tree(...world(u,v),.86+rand()*2.44,.16+rand()*.21,Math.floor(rand()*3))
}
// Fixed works rendered in sections. Rail and picket bottoms follow the same
// terrain triangles as the wheels even along the sloping southern frontage.
function wall(x,z,angle,w,d){walls.push([x,z,angle,w/2,d/2])}
function pickets(v,V){
 const m=new Dressed(),n=Math.round((V-v)/2.94),span=(V-v)/n
 const u=8.31
 for(let i=0;i<=n;i++){
   let t=v+span*i,[x,z]=world(u,t),y=height(x,z)
   const end=!i||i===n,r=end?.175:.114,h=end?1.34:1.13
   m.frame(x,y,z,yaw)
   m.box(0,h*.5-.09,0,2*r,h+.18,2*r,15)
   m.box(0,h-.04,0,2*r+.026,.07,2*r+.026,8)
   m.box(0,h+.015,0,r*1.89,.049,r*1.89,9)
   contact(x,z,.57,.68)
   if(i===n)break
   const p=world(u,t+span*.5)
   wall(...p,yaw,span,.225)
   const y2=height(...world(u,t+span))-y
   for(let Y of [.285,.847]){
     m.rod([0,Y,-.036],[span,Y+y2,-.036],.054,.054,12,4)
   }
   let count=Math.round((span-.25)/.161)
   for(let k=0;k<count;k++){
     const r=.147+(k+.5)*(span-.294)/count,bottom=.061+y2*r/span,top=bottom+.875+rand()*.014
     m.box(r,(bottom+top)*.5,.039,.089,top-bottom,.039,12)
     for(const dir of [1,-1]){
       let q=.039+dir*.0195
       m.tri([r-dir*.0445,top,q],[r+dir*.0445,top,q],[r,top+.092,q],12)
       m.quad([r+dir*.0445,top,q],[r+dir*.0445,top,.078-q],[r,top+.092,.078-q],[r,top+.092,q],12)
     }
     if(k%2===0)contact(...world(u,t+r),.49,.59,.25)
   }
 }
 works.push(m)
}
for(const section of [[-65,-26.8],[-22.3,-2.55],[2.55,34.34],[39.25,63.8]])pickets(...section)
function border(x,z,w,d,rail){
 const m=new Dressed()
 for(let j=0;j<4;j++){
    const theta=a+Math.PI*.5*j,L=j%2?d:w,offset=(j%2?w:d)*.5
    const X=x-Math.sin(theta)*offset,Z=z+Math.cos(theta)*offset
    let n=Math.ceil(L/2.5)
    wall(X,Z,theta,L,.17)
    for(let k=0;k<n;k++){
      const q=(k+.5)/n*L-L/2,A=X+Math.cos(theta)*q,B=Z+Math.sin(theta)*q,Y=height(A,B)
      m.frame(A,Y,B,theta);m.box(0,.064,0,L/n-.009,.36,.175,9)
      m.box(-L/n*.5,.154,0,.26,.52,.26,15)
      if(!rail)continue
      m.box(-L/n*.5,.68,0,.083,.89,.083,13)
      for(const y of [.42,.95])m.box(0,y,0,L/n,.035,.046,13)
      for(let l=-L/n*.5+.13;l<L/n*.5-.07;l+=.126){
        m.box(l,.68,0,.021,.755,.021,13)
        m.rod([l,1.055,0],[l,1.132,0],.038,0,13,5)
      }
    }
 }
 works.push(m)
}
border(96,-2088.5,4.62,11.92,false)
border(138.75,-2102.2,5.34,4.36,true)
border(133.4,-2005.4,4.47,6.3,false)
function fence(p,q){
 const m=new Dressed(),[x,z]=p,[X,Z]=q,dx=X-x,dz=Z-z,len=Math.hypot(dx,dz),n=Math.ceil(len/3.4)
 for(let i=0;i<=n;i++){
   const u=x+i*dx/n,v=z+i*dz/n,h=height(u,v)
   m.rod([u,h-.12,v],[u,h+1.39,v],.032,.032,10,6)
   if(i===n)break
   const A=u+dx/n,B=v+dz/n,H=height(A,B)
   wall((A+u)/2,(B+v)/2,Math.atan2(dz,dx),len/n,.078)
   for(let Y of [.11,.54,.95,1.34])m.rod([u,h+Y,v],[A,H+Y,B],.012,.012,10,4)
 }
 works.push(m)
}
fence(world(174,-69),world(174,71))
fence(world(174,71),world(10,71))
// Great oak. Flared roots, divided trunk, crooks and secondary boughs
// support the canopy model rather than scaling a single straight trunk.
{
 const [x,z]=trees[0],m=new Dressed().frame(x,height(x,z),z)
 m.rod([0,-.32,0],[.02,1.03,.08],1.03,.664,14,17)
 m.rod([.02,1.01,.08],[.23,3.29,.15],.669,.58,14,17)
 for(let i=0;i<10;i++){
   const t=i*2.4,r=Math.cos(t),q=Math.sin(t)
   m.rod([r*.34,1,.08+q*.34],[r*2.1,-.129,q*2.1],.41,.13,14,8)
   const b=[.1,2.6+rand()*.45,.06],e=[2.2*r,4.3+rand()*2.25,1.96*q]
   const mid=[r*4.48,e[1]+.84+rand()*1.34,q*4.52]
   m.rod(b,e,.39,.29,14,10);m.rod(e,mid,.308,.225,14,10)
   for(let k of [-1,1]){
     const K=[r*6.4+q*k*1.45,9+rand()*3.7,q*6.55-r*k*1.36]
     m.rod(mid,K,.181,.049,14,8)
   }
 }
 works.push(m)
}
function touchesWall(x,z,r){
 return walls.some(([a,b,t,w,d])=>Math.abs((x-a)*Math.cos(t)+(z-b)*Math.sin(t))<w+r&&Math.abs((z-b)*Math.cos(t)-(x-a)*Math.sin(t))<d+r)
}
function place(x,z,h,fromCloud){
 const [u,v]=local(x,z)
 if(u<10||u>166||v< -66||v>63||clearance(x,z)<1.09||touchesWall(x,z,.59))return
 if(trees.some(([X,Z,H])=>Math.hypot(X-x,Z-z)<(H>20?1.53:1.05)))return
 const east=u>96
 if(h>2.45&&east&&trees.some(([X,Z])=>Math.hypot(X-x,Z-z)<5))return
 const tall=h>1.64&&!east
 const w=tall?.78+rand()*.4:east?.73+rand()*.63:.46+rand()*.42
 const d=tall?w*.93:.27+rand()*.31
 if(plots.some(([,A,B,,W,,D])=>Math.abs(x-A)<1.4&&Math.abs(z-B)<1.7&&
      Math.abs((x-A)*c+(z-B)*s)<(D+d)*.5+.56&&Math.abs((z-B)*c-(x-A)*s)<(W+w)*.5+.24))return
 const id=tall?8+Math.floor(rand()*4):east?[2,4,5,7][Math.floor(rand()*4)]:Math.floor(rand()*8)
 plots.push([id,x,z,yaw+rand()*.078-.039,w,Math.min(tall?4.1:1.61,Math.max(.24,h)),d,fromCloud])
 contact(x,z,d+.67,w+.39,.71)
}
// Evidence first, then staggered short rows with gaps and changing setbacks.
// Reject isolated tall echoes and ambiguous returns near tall tree crowns.
for(const [x,z,h,n] of relief.sort((A,B)=>B[3]-A[3])){
 if(h>=2&&n<3||h>2.35&&trees.some(([X,Z])=>Math.hypot(x-X,z-Z)<4.45))continue
 place(x,z,h,1)
}
const measured=plots.length,rows=[]
for(let u=10.9;u<165;u+=2.86+rand()*.93){
 for(let v=-64;v<61;v+=8.4){
   const start=rand()*1.52+v,r=rand()+(u>96?.36:0)
   for(let j=0;j<5;j++)rows.push([r+rand()*.36,u+rand()*.27,start+j*1.57])
 }
}
for(const [,u,v] of rows.sort(([r],[R])=>r-R)){
 if(plots.length>=2072)break
 if(Math.abs(v+34)<2.26||u>130&&Math.abs(v-36)<7.8)continue
 place(...world(u,v),(u>96?.24:.34)+rand()**1.66*.73,0)
}
if(plots.length!==2072)throw Error('Recheck infill '+plots.length)
const parts=[...Array.from({length:12},(_,i)=>carving(i)),...works],data=[]
for(let m of parts){
 const bytes=m.data()
 data.push(Buffer.from(new Int32Array([bytes.length/20]).buffer),bytes)
}
write(base+'NorthStone.png',stoneTexture())
write(base+'NorthShade.png',shade.toBuffer('image/png'))
for(const [x,z,t] of [...poles,...extension])wall(x,z,t,.33,.33)
write(base+'NorthSites.json',JSON.stringify({plots,trees,walls},(_,v)=>typeof v==='number'?+v.toFixed(4):v))
write(base+'North.bytes',Buffer.concat(data))
console.log({measured,plots:plots.length,obelisks:plots.filter(([id])=>id>=8).length,trees:trees.length,walls:walls.length,meshes:parts.length})
