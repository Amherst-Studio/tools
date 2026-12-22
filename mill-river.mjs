// One metre per unit, +x east, +z south. The upstream edge follows the
// straight OSM segment. Lengths and crest step follow the town dam record.
// Bed, bank rocks and structural details are interpretive, not engineering plans.
import {writeFileSync as write} from 'node:fs'
import {Model} from '../src/models.js'
import {random} from '../src/geo.js'
import {height} from './graded-height.mjs'
import {millMaterials} from './mill-materials.mjs'
import {riverZ,waterLevel,span,reach,pathX} from './mill-field.mjs'
import {plane} from './site-tools.mjs'
const root='Unity/Assets/Resources/',rand=random(77081),pi=Math.PI
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
const lerp=(a,b,t)=>a+t*(b-a)
const pool=-34.09,pond=-28.96,L=112*.3048,low=50*.3048,step=.1524
const angle=Math.atan2(29,2.4),dam=(u,v)=>[-352.3+u*Math.cos(angle)-v*Math.sin(angle),-2866.1+u*Math.sin(angle)+v*Math.cos(angle)]
const mill=z=>-391.6+(z+2859.7)*(z< -2859.7?3.6/13.8:3.3/26.2)
const grid=new Float32Array(115*45)
for(let i=0;i<grid.length;i++){
 const x=-486+i%115*3,z=-2892+Math.floor(i/115)*3,h=height(x,z)
 let y=0
 // Protect the road and its adjacent 3 m interpolation vertices on both banks.
 if(x>=-384&&x<=-351&&z>=-2871&&z<=-2826&&x-mill(z)>6.22){
   const center=riverZ(x)
   const r=9.8+(x+384)*.232
   const bed=pool-.91+.09*Math.sin(z*.8+x)
   let t=smooth((r+4-Math.abs(z-center))/6)
   const back=x+352.3-(z+2866.1)*2.4/29
   if(back<0&&t>0)y=lerp(h,Math.min(h,bed),t)
 }else if(x<=-396&&x>=-477&&mill(z)-x>6.22){
   const r=span(x),d=Math.abs(z-riverZ(x)),h0=waterLevel(x)
   const w=smooth((r+12-d)/6)*smooth((x+477)/5)
   if(w>0)y=lerp(h,h0-1.23+smooth((d+3-r)/4)*1.94,w)
 }else if(x>=-201&&x<=-153&&z<=-2847&&z>=-2886){
   const dx=Math.abs(x-pathX(z))
   const live=smooth((x+201)/12)*smooth((-153-x)/9)
   const ramp=-22.49+.114*Math.min(0,z+2847)
   const finished=lerp(ramp,-24.29,smooth((-2857-z)/11))
   const mask=Math.max(smooth((11-dx)/7),smooth((z+2862)/8))*smooth((z+2886)/9)
   if(mask>0&&z< -2846-(x+177)*.12)y=lerp(h,finished,live*mask)
 }
 grid[i]=y
}
write('Unity/Assets/StreamingAssets/Amherst/mill.bin',Buffer.from(grid.buffer))
const node=(x,z)=>grid[(x+486)/3+115*((z+2892)/3)]||height(x,z)
function floor(x,z){
 const X=Math.floor(x/3)*3,Z=Math.floor(z/3)*3,u=(x-X)/3,v=(z-Z)/3
 return u+v<=1?node(X,Z)*(1-u-v)+node(X+3,Z)*u+node(X,Z+3)*v:
 node(X+3,Z+3)*(u+v-1)+node(X,Z+3)*(1-u)+node(X+3,Z)*(1-v)
}
// Material projection per face. A separate pass handles type, notices and maps.
class Site extends Model {
 emit(p,t,u,v){
   this.pos.push(...this.point(...p))
   this.col.push((t%4+.016+.968*u)/4,1-((t>>2)+.016+.968*v)/4)
 }
 tri(a,b,c,t){
   let A=b.map((v,i)=>v-a[i]),B=c.map((v,i)=>v-a[i])
   let [x,y,z]=A.map((v,i)=>Math.abs(A[(i+1)%3]*B[(i+2)%3]-A[(i+2)%3]*B[(i+1)%3]))
   for(let p of [a,b,c]){
    let u=x>Math.max(y,z)?p[2]:p[0],v=y>Math.max(x,z)?p[2]:p[1]
    const mirror=f=>Math.abs((f%2+2)%2-1)
    this.emit(p,t,mirror(u*.58+.17),mirror(v*.59+.41))
   }
 }
 panel(x,y,z,w,h,t){
   const points=[[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]]
   for(let i of [0,1,2,2,3,0])this.emit(points[i],t,+[1,2].includes(i),+(i<2))
 }
}
let m=new Site()
const sections=[]
function finish(){
 const arr=new Float32Array(m.pos.length+m.col.length)
 arr.set(m.pos);arr.set(m.col,m.pos.length)
 if(!arr.every(Number.isFinite))throw Error('Nonfinite site mesh')
 sections.push(Buffer.from(arr.buffer));m=new Site()
}
// Rough-cut stone with recessed corners, chipped edges and a narrower crown.
function rock(x,y,z,w,h,d,t,n=8){
 const contour=[]
 for(let i=0;i<n;i++){
   let a=2*pi*(i+.5)/n
   const bevel=k=>Math.sign(k)*Math.abs(k)**.55*(1+.21*rand())
   contour.push([w*.5*bevel(Math.cos(a)),d*.5*bevel(Math.sin(a))])
 }
 let last
 for(let [s,dy] of [[.76,-.55],[1,-.28],[.99,.26],[.79,.46]]){
   let ring=contour.map(([u,v])=>[x+u*s,y+(dy+.092*rand())*h,z+v*s])
   if(last)for(let i=0;i<n;i++){
     let k=(i+1)%n
     m.quad(last[i],ring[i],ring[k],last[k],t)
   }
   last=ring
 }
 for(let i=0;i<n;i++)m.tri(last[(i+1)%n],last[i],[x,y+.55*h,z],rand()<.32&&t!==2?3:t)
}
const frame=(u,v)=>{let [x,z]=dam(u,v);m.frame(x,0,z,angle)}
frame(0,0)
m.box(L/2,-32.56,.51,L,6.48,1.73,15)
for(let row=0;row<13;row++){
 let x=-.38
 while(x<L){
   const w=.56+rand()*.94
   const wet=x<low?2:rand()<.25?3:rand()<.28?1:0
   rock(x+w/2,-29.58-row*.407,1.39+row*.049+rand()*.09,w,.405,.62,wet)
   x+=w
 }
}
for(let [a,b,h] of [[0,low,pond-.094],[low,L,pond-.094+step]]){
 m.box((a+b)/2,h-.224,.78,b-a,.448,2.14,4)
 for(let j=a+.7;j<b;j+=2.5)m.box(j,h-.21,1.858,.013,.4,.022,15)
}
for(let u of [-.74,L+.74]){
 m.box(u,pond-2.44,.84,1.56,6.52,4.74,0)
 m.box(u,pond+.856,.84,1.74,.22,4.91,4)
}
// Slim steel walk on the upstream side, tube rails and triangular bracing.
m.box(L/2,pond+.51,-.91,L+.6,.11,1.09,6)
for(let v of [-1.42,-.4]){
 for(let u=0;u<=16;u++){
   let x=u*L/16
   m.box(x,pond+1.05,v,.064,1.16,.062,6)
   if(u%2===0)m.box(x,pond+.23,v,.117,.66,.108,5)
   if(u<16)m.rod([x,pond+.52,v],[x+L/16,pond+.255,v],.035,.035,6,5)
 }
 for(let lift of [.25,.52,1.11,1.62])m.box(L/2,pond+lift,v,L,.055,.067,6)
}
m.box(3.6,pond+1.21,-.88,.12,1.42,.12,6)
for(let i=0;i<16;i++){
 const a=t=>[3.6+.31*Math.sin(t*pi/8),pond+1.926,-.88+.31*Math.cos(t*pi/8)]
 m.rod(a(i),a(i+1),.024,.024,11)
 if(!(i%4))m.rod([3.6,pond+1.926,-.88],a(i),.014,.014,6)
}
// Layered ledge outcrops framing the flow and a scatter of broken talus.
for(let s of [-1,1])for(let j=0;j<64;j++){
 let x=-381+rand()*27,z=-2849+s*(7+rand()*4+(x+381)*.232)
 m.frame(x,0,z,rand()*.75)
 let w=.65+rand()**2*4,h=.41+.64*w*rand()
 rock(0,Math.max(pool-.38,floor(x,z))-.13,0,w,h,w*(.62+rand()*.49),[0,15,2,0,3][j%5],9)
}
for(let j=0;j<98;j++){
 const x=-382+rand()*24,z=-2850+rand()*16-8
 if(j>14&&Math.abs(z+2850)<5.7)continue
 const w=.34+rand()**3*1.95
 m.frame(x,0,z,rand()*pi)
 rock(0,pool-.24,0,w,w*.63,w*.68,j%4===0?3:2)
}
for(let j=0;j<78;j++){
 const x=-461+rand()*62,z=riverZ(x)+(rand()<.5?1:-1)*(rand()**.42*span(x))
 m.frame(x,0,z,rand()*pi)
 const w=.62+rand()*1.53
 rock(0,Math.max(waterLevel(x)-.4,floor(x,z)-.12),0,w,w*.65,w*.75,[2,3,15,0][j%4])
}
finish()
// The through lane is exactly the existing graded surface. Bolt the two
// parapets to that same mesh and split the curb on every terrain diagonal.
const side=(z,s,d=4.27)=>[mill(z)+s*(s>0?d:2.33+(d-4.27)*.42),z]
function slab(poly,lift,base,top){
 m.frame()
 plane(poly,p=>{
   const a=p.map(([x,z])=>[x,floor(mill(z),z)+lift,z])
   for(let k=2;k<p.length;k++)m.tri(a[0],a[k-1],a[k],top)
   for(let i=0;i<a.length;i++){
    const A=a[i],B=a[(i+1)%a.length]
    m.quad(A,[A[0],A[1]-base,A[2]],[B[0],B[1]-base,B[2]],B,4)
   }
 })
}
for(let s of [-1,1]){
 const point=(z,h,d=4.27)=>{let [x]=side(z,s,d);return [x,floor(Math.abs(z+2846.6)<=13.11?mill(z):x,z)+h,z]}
 for(let j=0;j<10;j++){
   const a=-2859.7+2.62*j,b=a+2.62
   const path=[side(a,s,1.89),side(b,s,1.89),side(b,s,4.53),side(a,s,4.53)]
   if(s<0)path.reverse()
   slab(path,.137,.65,4)
   m.frame()
   for(let h of [.365,.68,1.12]){
     m.rod(point(a,h),point(b,h),h>1?.061:.05,h>1?.061:.05,5,10)
   }
   for(let k=1;k<9;k++){
    let u=a+k*.291
    m.rod(point(u,.352),point(u,1.12),.017,.017,6,5)
   }
   let [x,y,z]=point(a,0)
   m.frame(x,y,z,-.125)
   m.box(0,.67,0,.158,1.04,.15,6);m.box(0,1.192,0,.177,.036,.174,5)
   m.box(0,.16,0,.274,.078,.249,5)
   for(let h of [.35,.68,1.121])m.rod([0,h,0],[-s*.105,h,0],.028,.028,5,6)
 }
 for(let e of [-1,1]){
    const a=-2846.6+e*13.1
    const [x,y,z]=point(a,0)
    m.frame(x,y,z,-.125)
    m.box(0,.39,0,.59,1.43,1.46,4);m.box(0,1.123,0,.65,.148,1.59,0)
    m.box(0,.62,0,.52,.37,1.51,10)
    m.frame()
    for(let k=0;k<5;k++){
      let z=a+e*(1+k*1.91),d=4.27+.1*k+(s<0?.5*k:0),p=point(z,.33,d)
      const end=point(z+e*1.91,.661,d+.1+(s<0?.5:0))
      m.rod([p[0],p[1]-.48,z],[p[0],p[1]+.5,z],.118,.118,7,8)
      const start=[p[0],p[1]+.33,z]
      m.rod(start,end,.131,.131,5,8)
      if(!k)m.rod([x,y+.66,a],start,.13,.13,5,8)
      if(k===4){
        m.rod([end[0],end[1]-.9,end[2]],end,.118,.118,7,8)
        m.box(end[0],end[1],end[2],.285,.36,.117,5)
        m.box(end[0],end[1],end[2]+e*.068,.225,.283,.027,10)
      }
    }
 }
}
for(let z of [-2859.71,-2833.61])slab([side(z,-1,1.89),side(z+.08,-1,1.89),side(z+.08,1,1.89),side(z,1,1.89)],.016,.019,6)
finish()
// Trailhead. Clear opening between timber pegs, open leaf swung inward.
function fence(x,z,X,Z,n){
 m.frame()
 let last
 for(let j=0;j<=n;j++){
   let t=j/n,a=lerp(x,X,t),b=lerp(z,Z,t),h=floor(a,b)
   m.box(a,h+.314,b,.213,1.247,.211,7)
   m.box(a,h+.956,b,.218,.046,.215,8)
   let top=[a,h+.688,b],bottom=[a,h+.366,b]
   if(last){
     m.rod(last.top,top,.111,.108,7,7)
     m.rod(last.bottom,bottom,.062,.062,7)
   }
   last={top,bottom}
 }
}
fence(-216,-2842,-177.2,-2849.9,13)
fence(-177.2,-2849.9,-170.5,-2850.3,3)
fence(-165.76,-2850.6,-142,-2856,9)
m.frame(-174.42,floor(-174.42,-2850.85),-2850.85,-.137)
for(let x of [-1.74,1.74]){
 m.box(x,.92,0,.214,2.5,.216,7)
 m.box(x,2.183,0,.23,.067,.232,8)
 m.box(x,2.227,0,.186,.038,.19,7)
}
m.box(0,1.463,.173,4.35,1.37,.155,7)
m.panel(0,1.466,.255,4.205,1.28,12)
for(let x of [-2,2])for(let y of [1.013,1.93])m.rod([x,y,.247],[x,y,.278],.026,.026,5,8)
m.frame(-165.81,floor(-165.81,-2850.5),-2850.5)
m.box(0,1.017,0,.125,2.32,.129,7)
m.box(0,1.822,.08,.65,.68,.05,4)
m.panel(0,1.822,.108,.644,.67,14)
m.frame(-170.42,floor(-170.42,-2850.5),-2850.5,.038)
m.rod([0,-.22,0],[0,1.31,0],.092,.092,10,10)
for(let y of [.48,1.117])m.rod([0,y,0],[0,y-.67,-4.26],.053,.053,10,9)
m.rod([0,.48,0],[0,.447,-4.26],.035,.035,10,7)
m.rod([0,-.19,-4.26],[0,.456,-4.26],.052,.052,10,9)
for(let j=0;j<5;j++)m.box(.02,1.12-.14*j,-j*.9-.27,.105,.106,.19,4)
// Recessed information display with a shingled cap, separate guide and rule cards.
m.frame(-164.59,floor(-164.59,-2855.1),-2855.1,.45)
for(let x of [-1.23,1.23]){
 m.box(x,1,0,.15,2.74,.181,7)
 m.rod([x,.94,0],[x,2.17,.436],.058,.06,7)
}
m.box(0,1.47,0,2.39,1.31,.123,7)
m.box(0,1.47,.069,2.217,1.16,.042,9)
for(let y of [.821,2.102])m.box(0,y,.09,2.52,.094,.218,8)
m.panel(-.5,1.48,.097,1.024,1.043,13)
m.panel(.588,1.465,.097,.758,.774,14)
for(let x=-1.409;x<1.41;x+=.178){
 for(let s of [-1,1])m.quad([x,2.41,0],[x,2.175,s*.547],[x+.173,2.175,s*.547],[x+.173,2.41,0],rand()>.7?7:6)
}
m.box(0,2.426,0,2.89,.056,.112,7)
for(let s of [-1,1])m.box(0,2.148,s*.534,2.85,.085,.056,7)
// Stones, worn verges, soft edge to the path.
for(let i=0;i<112;i++){
 let z=-2850-rand()*34,x=pathX(z)+(i%2===0?1:-1)*(2.4+rand()**2*4.2)
 if(Math.abs(x+167)<1.2&&Math.abs(z+2862)<2)continue
 m.frame(x,floor(x,z),z,rand()*pi)
 let w=.094+rand()**3*.53
 rock(0,-.08*w,0,w,w*.64,w*.88,i%4===0?3:0,7)
}
finish()
// Water layers have physical UVs. x = distance along crest, y = elapsed
// fall in seconds, increasing under gravity. Negative y identifies foam.
const flow=(u,t)=>{
 const v=1.798+(1.948+.20*Math.sin(u*3.86)+.13*Math.sin(u*8.56))*t
 const [x,z]=dam(u,v)
 return [x,pond-4.905*t*t,z,u,t]
}
function strip(a,b,c,d){for(let p of [a,b,c,c,d,a]){m.pos.push(...p.slice(0,3));m.col.push(...p.slice(3))}}
for(let j=0;j<140;j++){
 const a=j*low/140,b=(j+1)*low/140
 for(let k=0;k<16;k++){
   const t=k*.066
   strip(flow(a,t),flow(b,t),flow(b,t+.066),flow(a,t+.066))
 }
 const up=u=>{let [x,z]=dam(u,-.23);return [x,pond+.013,z,u,0]}
 strip(up(a),up(b),flow(b,0),flow(a,0))
}
const foam=(u,v)=>{let [x,z]=dam(u,v);return [x,pool+.023,z,u,-v]}
strip(foam(-2,1),foam(low+3,1),foam(low+3,14),foam(-2,14))
finish()
// Downstream ribbon, using the OSM bends and the same sloped section as the terrain.
for(let x=-473.5;x< -386;x+=.5){
 const v=(X,s)=>[X,lerp(waterLevel(X),pool,smooth((X+394.5)/8.5)),riverZ(X)+s*reach(X),3,0]
 strip(v(x,-1),v(x,1),v(x+.5,1),v(x+.5,-1))
}
finish()
// Preserve the original asphalt and tyre profiles over the open channel.
// The bridge spans just one terrain tile, with its UV origin at (-432,-2880).
const deck=(z,s)=>[mill(z)+(s<0?-1.67:2.21),z]
plane([deck(-2859,-1),deck(-2835,-1),deck(-2835,1),deck(-2859,1)],p=>{
 for(let j=2;j<p.length;j++)for(let [x,z] of [p[0],p[j-1],p[j]]){
    m.pos.push(x,floor(x,z),z);m.col.push((x+432)/144,(z+2880)/144)
 }
})
finish()
const sectionsWithSize=sections.flatMap(s=>[Buffer.from(new Uint32Array([s.length]).buffer),s])
write(root+'MillRiver.bytes',Buffer.concat(sectionsWithSize))
write(root+'MillMaterials.png',millMaterials())
console.log('Dam, bridge, trailhead, waterfall triangles',sections.map(s=>s.length/60),'grade nodes',grid.filter(y=>y).length)
