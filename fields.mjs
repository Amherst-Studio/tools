// Amherst schools before the summer 2025 rebuild. All transforms in metres,
// x east, z south. Each layer has one material. The same oriented segments
// used to build railings and posts also drive pedestrian and car clearance.
import {eastBend,schoolEdge} from './high-drive.mjs'
import {bus} from './school-bus.mjs'
import {Model} from '../src/models.js'
import {writeFileSync} from 'node:fs'
import {terrainPatch} from './hillside.mjs'
import {height} from './graded-height.mjs'
import {bakePlayingSurfaces,oval} from './field-surfaces.mjs'
const pi=Math.PI,out='Unity/Assets/Resources/'
const dark='#35403f',post='#344c46',silver='#acb4b0',light='#dedfd6',edge='#737d7e',white='#ebe8df',maroon='#72302d'
const parts=[],barriers=[],lanes=[],gates=[]
function site(x,z,a=0){
 const c=Math.cos(a),s=Math.sin(a)
 const p=(u,v)=>[x+c*u-s*v,z+s*u+c*v]
 const axis=(u,v,r=0)=>site(...p(u,v),a+r)
 const y=(u,v)=>height(...p(u,v))
 const frame=(m,u=0,v=0,b=y(u,v),r=0)=>{let [x,z]=p(u,v);return m.frame(x,b,z,a+r)}
 const loc=(X,Z)=>[(X-x)*c+(Z-z)*s,(Z-z)*c-(X-x)*s]
 const block=(u,v,w,d,r=0)=>barriers.push([...p(u,v),a+r,w,d])
 return {x,z,a,p,axis,frame,loc,y,block}
}
const track=site(-50.95,1047.02,-.2134),court=site(199.43,467.5,.1415)
const parks=[site(84.55,1310.96,-.169),site(246.2,515.9,.608),site(65,1151.3,2.743)]
function layer(name,tex=0,range=840){
 const m=new Model();parts.push({m,name,tex,range});return m
}
function drape(m,t,poly,uv,lift=.026){
 terrainPatch(m,poly.map(q=>t.p(...q)),lift,(m,vs)=>{
  for(const [x,y,z] of vs){m.pos.push(x,y,z);m.col.push(0,...uv(...t.loc(x,z)))}
 })
}
const rect=(u,v,w,d)=>[[u-w/2,v-d/2],[u+w/2,v-d/2],[u+w/2,v+d/2],[u-w/2,v+d/2]]
function line(m,t,x,z,X,Z,w=.105,tint='#d6d5b9',lift=.041){
 const k=w*.5/Math.hypot(X-x,Z-z),u=(Z-z)*k,v=(x-X)*k
 m.frame()
 terrainPatch(m,[[x-u,z-v],[X-u,Z-v],[X+u,Z+v],[x+u,z+v]].map(q=>t.p(...q)),lift,tint)
}
function arc(m,t,x,z,r,a=0,b=2*pi){
 const n=Math.ceil(r*(b-a)/.9)
 for(let i=0;i<n;i++){
  let u=a+(b-a)*i/n,v=a+(b-a)*(i+1)/n
  line(m,t,x+r*Math.cos(u),z+r*Math.sin(u),x+r*Math.cos(v),z+r*Math.sin(v))
 }
}
function rod(m,a,b,r,tint=post,n=7){m.rod(a,b,r,r,tint,n)}
// The shader integrates the wire coverage when a diamond is smaller than
// a pixel. These four UV pairs measure actual lengths along the fabric.
function weave(m,a,b,c,d,width,h,H,spacing=.082){
 const vs=[a,b,c,d],uv=[[0,0],[width,0],[width,H],[0,h]]
 for(let i of [0,1,2,0,2,3]){
   m.pos.push(...m.point(...vs[i]));m.col.push(0,...uv[i].map(v=>v/spacing))
 }
}
function fence(m,net,t,x,z,X,Z,h,lips=false){
 const d=Math.hypot(X-x,Z-z),a=Math.atan2(Z-z,X-x),f=t.axis(x,z,a)
 f.frame(m,0,0,0);f.frame(net,0,0,0);f.block(d/2,0,d+.1,.12)
 const count=Math.ceil(d/3.28),tone=lips?edge:post
 for(let i=0;i<=count;i++){
  const u=d*i/count,y=f.y(u,0)
  rod(m,[u,y-.09,0],[u,y+h+.07,0],i===0||i===count?.064:.042,tone)
  m.ball(u,y+h+.072,0,.064,.037,.064,silver)
  if(!i)continue
  const v=d*(i-1)/count,b=f.y(v,0)
  for(const k of [.095,h])rod(m,[v,b+k,0],[u,y+k,0],k===h?.034:.018,tone)
  weave(net,[v,b+.09,0],[u,y+.09,0],[u,y+h,0],[v,b+h,0],u-v,h-.09,h-.09)
  if(lips){
   rod(m,[v,b+h,0],[v,b+h+.82,-1.35],.04,tone)
   rod(m,[v,b+h+.82,-1.35],[u,y+h+.82,-1.35],.036,tone)
   weave(net,[v,b+h,0],[u,y+h,0],[u,y+h+.82,-1.35],[v,b+h+.82,-1.35],u-v,1.58,1.58)
   if(i===count)rod(m,[u,y+h,0],[u,y+h+.82,-1.35],.04,tone)
  }
 }
}
function bleachers(m,t,n=4,w=7.6){
 t.frame(m);t.block(0,0,w,.71*n+.17)
 const z=i=>(i-(n-1)*.5)*.71
 const aluminum='#c3c7c4'
 for(let i=0;i<n;i++){
  let h=.452+i*.231
  m.box(0,h,z(i),w,.077,.286,aluminum)
  m.box(0,h-.048,z(i)-.125,w,.04,.039,edge)
  if(i>0)for(let d of [-.443,-.245])m.box(0,h-.405,z(i)+d,w,.065,.181,silver)
  for(let x of [-w/2+.18,w/2-.18])m.box(x,h+.012,z(i),.027,.085,.308,maroon)
 }
 const b=Math.ceil(w/1.87)
 for(let j=0;j<=b;j++){
  let x=(j/b-.5)*(w-.54)
  for(let i=0;i<n;i++){
   let y=.404+i*.231
   m.box(x,y/2-.122,z(i),.057,y+.244,.071,edge)
   m.box(x,y-.025,z(i),.063,.062,.3,silver)
  }
  rod(m,[x,.21,z(0)],[x,.22+(n-1)*.231,z(n-1)],.047,silver)
  rod(m,[x,.035,z(0)],[x,.035,z(n-1)],.054,edge)
  if(j<b)rod(m,[x,.089,z(n-1)],[x+(w-.54)/b,.21+n*.231,z(n-1)],.024,edge)
 }
}
function bench(m,t,w=5.7){
 t.frame(m);t.block(0,0,w,.48)
 for(let v of [-.13,.08])m.box(0,.459,v,w,.063,.2,silver)
 m.box(0,.75,.192,w,.215,.058,maroon)
 for(let u of [-.43,0,.43]){
  m.box(u*w,.4,.181,.055,1,.073,edge);m.box(u*w,.169,-.137,.06,.52,.07,edge)
  m.box(u*w,.401,0,.061,.066,.43,edge)
 }
}
function flood(m,t,sign,h=19.5){
 t.frame(m,0,0,undefined,sign===1?pi:0);t.block(0,0,.63,.63)
 m.rod([0,-.37,0],[0,.42,0],.36,.35,'#928d82',12)
 m.rod([0,.42,0],[0,h+.18,0],.217,.112,edge,12)
 for(let y of [.6,1.88,h-1.16])rod(m,[0,y,0],[0,y+.095,0],.23,silver,10)
 m.box(.19,1.54,0,.26,.54,.35,'#686d69')
 for(let i=0;i<2;i++){
   const v=h-i*.82
   m.box(0,v,0,4.72,.097,.135,silver)
   for(let j=-2;j<=2;j++){
    let x=j*.933
    const p=(d)=>[x,v+.21-.57*d,.238+.82*d]
    m.rod(p(-.26),p(.11),.113,.357,'#575e5f',12)
    m.rod(p(.11),p(.163),.367,.364,silver,12)
    m.rod(p(.163),p(.185),.32,.138,light,12)
    m.rod(p(.185),p(.197),.14,0,white,9)
    rod(m,[x-.22,v,0],[x-.22,v+.22,.257],.036,dark)
   }
 }
 for(let x of [-2.04,2.04])rod(m,[0,h-2.6,0],[x,h-.81,0],.046,edge)
}
function goal(m,net,t,w=1.83,h=1.83,d=1.96,box=false){
 t.frame(m);t.frame(net)
 const tint=box?white:'#c75727'
 for(let x of [-w/2,w/2]){
  const back=box?x:0
  rod(m,[x,-.06,0],[x,h,0],box?.066:.04,tint)
  rod(m,[x,.065,0],[back,.065,d],.04,tint)
  t.block(x,0,.11,.13)
  if(box){
   rod(m,[x,h,0],[x,h*.84,.88],.035,silver)
   rod(m,[x,h*.84,.88],[x,.065,d],.034,silver)
   weave(net,[x,.065,0],[x,.065,d],[x,h*.84,.88],[x,h,0],d,h,h*.84,.142)
  }else weave(net,[x,.065,0],[0,.065,d],[0,.078,d],[x,h,0],d,h,.016,.096)
 }
 rod(m,[-w/2,h,0],[w/2,h,0],box?.066:.043,tint)
 if(box){
  rod(m,[-w/2,.065,d],[w/2,.065,d],.042,light)
  weave(net,[-w/2,h,0],[w/2,h,0],[w/2,h*.84,.88],[-w/2,h*.84,.88],w,.94,.94,.142)
  weave(net,[-w/2,.065,d],[w/2,.065,d],[w/2,h*.84,.88],[-w/2,h*.84,.88],w,2.4,2.4,.142)
 }else weave(net,[-.02,.07,d],[.02,.07,d],[w/2,h,0],[-w/2,h,0],w,2.48,2.48,.096)
 t.block(0,d*.5,w,d)
}
function stadium(){
 const a=layer('Old six-lane track',1,1350),m=layer('Stadium lights and seats'),net=layer('Crease nets',5,355)
 // Fit the boundary to the two arcs and the longer sprint straights.
 // Split into convex sections so the rail and scoring apron never
 // overlap where the old straight re-enters the curve.
 const L=oval.half,R=oval.inside+oval.lane*6
 const arcAt=z=>L+Math.sqrt(Math.max(0,R*R-z*z))
 const sheet=poly=>drape(a,track,poly,(x,z)=>[.5+x/182,.5-z/90])
 const band=oval.inside-.03
 const edge=Array.from({length:49},(_,j)=>{let z=(j/24-1)*band;return [arcAt(z),z]})
 sheet([...edge,...edge.map(([x,z])=>[-x,-z])])
 sheet(rect(0,-(band+R)/2,161.8,R-band))
 const cap=Array.from({length:22},(_,j)=>{
   let theta=Math.acos(band/R)*(1-j/21)
   return [-L-R*Math.sin(theta),R*Math.cos(theta)]
 })
 sheet([...cap,[81.1,R],[81.1,band]])
 for(let j=0;j<6;j++)lanes.push(4*oval.half+2*pi*(oval.inside+oval.lane*j+.2))
 for(let u of [-35.5,35.5])for(let s of [-1,1])flood(m,track.axis(u,s*42.65),s)
 for(let [u,v,w,a] of [[-27.6,42.34,4.6,0],[-19.14,42.32,8.4,0],[8.95,42.25,8.42,0],[19.2,43.23,4.62,.29]])bleachers(m,track.axis(u,v,a),4,w)
 for(let s of [-1,1]){
  goal(m,net,track.axis(s*36.58,0,-s*pi/2))
  // Jump facilities beside the home turn.
  const x=s*60
  track.frame(m,x,0)
  m.box(0,.243,0,2.65,.41,5.48,'#7f3838')
  m.box(0,.49,0,2.72,.11,5.57,'#bbbdb8')
  for(let v of [-2.35,2.35])m.box(0,.556,v,2.75,.026,.05,edge)
  track.block(x,0,2.8,5.53)
 }
 const jumps=site(52.5,1016,.128)
 for(let s of [-1,1]){
   let t=jumps.axis(s*4,0)
   terrainPatch(m.frame(),rect(0,s*25,3.1,8.2).map(p=>t.p(...p)),.029,'#c4af87')
   line(m,t,0,-21,0,21,1.19,'#493b34',.028)
   for(let z of [-19,19])line(m,t,-.59,z,.59,z,.21,white)
 }
}
function tennis(){
 const a=layer('Six courts',2,1000),m=layer('Court gates and posts',0,545),net=layer('Court fencing',5,515)
 const pitch=36.55
 for(let j=-1;j<=1;j++){
   const pair=court.axis(0,pitch*j)
   drape(a,pair,rect(0,0,33.4,pitch),(x,z)=>[.5+x/33.4,.5-z/pitch])
   fence(m,net,pair,-16.7,-pitch/2,-16.7,pitch/2,3.2)
   for(let s of [-1,1])fence(m,net,pair,16.7,s*1.06,16.7,s*pitch/2,3.2)
   gates.push(pair.p(16.7,0))
   fence(m,net,pair,-16.7,-pitch/2,16.7,-pitch/2,3.2)
   for(let s of [-1,1]){
     const t=pair.axis(s*7.27,0)
     t.frame(m,0,0,0);t.frame(net,0,0,0)
     for(let x of [-6.4,6.4]){
       const y=t.y(x,0)
       rod(m,[x,y-.06,0],[x,y+1.123,0],.061,post,9)
       m.ball(x,y+1.14,0,.071,.038,.071,silver);m.box(x,y+.868,.068,.084,.19,.065,edge)
       rod(m,[x,y+.87,.1],[x+.12,y+.96,.1],.022,edge)
     }
     const pt=x=>[x,t.y(x,0)+.94+.156*(x/6.4)**2,0]
     for(let k=0;k<20;k++){
       let u=(k-10)*.64,v=u+.64,A=pt(u),B=pt(v),y=t.y(u,0)+.062,Y=t.y(v,0)+.062
       weave(net,[u,y,0],[v,Y,0],B,A,.64,A[1]-y,B[1]-Y,.049)
       rod(m,A,B,.031,white)
       rod(m,[u,y,0],[v,Y,0],.016,dark,4)
     }
     m.box(0,t.y(0,0)+.5,0,.052,.932,.041,light)
     t.block(0,0,12.94,.145)
   }
 }
 fence(m,net,court,-16.7,pitch*1.5,16.7,pitch*1.5,3.2)
}
function diamonds(){
 for(const [i,t] of parks.entries()){
  const small=i===2,mound=small?13.1:18.44,base=small?12.93:19.4
  const ground=layer(['Varsity infield','Middle school infield','Softball infield'][i],small?4:3,889)
  const m=layer('Backstop '+i,0,533),net=layer('Wire '+i,5,492)
  // A fan clipped at the foul lines and a separate curved return at home.
  const r=small?16.3:29.1,end=small?19:30,plate=small?2.8:3.95
  const cut=(mound+Math.sqrt(2*r*r-mound*mound))/2
  const half=Math.acos((cut-mound)/r),throat=plate/Math.SQRT2
  const clay=loop=>drape(ground,t,loop,(x,z)=>[.5+x/60,(8-z)/60])
  const rim=Array.from({length:51},(_,j)=>{
    const a=(j/25-1)*half;return [(r+.04)*Math.sin(a),-mound-(r+.04)*Math.cos(a)]
  })
  clay([...rim,[throat+.08,-throat],[-throat-.08,-throat]])
  clay(Array.from({length:55},(_,j)=>{
    const a=(j/54-.5)*1.5*pi;return [(plate+.054)*Math.sin(a),(plate+.054)*Math.cos(a)+.0382]
  }))
  for(let s of [-1,1])line(m,t,s*(cut-.24),-cut+.24,s*end,-end,.125)
  for(let s of [-1,1]){
   const end=small?19:30,dist=[68,59.5,44][i]
   line(m,t,s*end,-end,s*dist,-dist,.129)
   const u=s*dist
   t.frame(m,u,-dist)
   rod(m,[0,-.2,0],[0,6.6,0],.072,'#daa541')
   t.block(u,-dist,.18,.18)
   t.frame(m,s*base,-base,undefined,pi/4)
   m.box(0,.071,0,.417,.092,.417,white)
  }
  t.frame(m,0,-2*base,undefined,pi/4);m.box(0,.07,0,.417,.09,.417,white)
  t.frame(m,0,-mound);m.box(0,.06,0,.61,.053,.16,white)
  t.frame(m);m.box(0,.064,-.104,.432,.057,.217,white)
  m.tri([-.216,.093,0],[0,.093,.216],[.216,.093,0],white)
  const h=small?4.16:5.45,b=small?7.3:10.45,w=small?3.45:5.4
  fence(m,net,t,-w,b,w,b,h,true)
  for(let s of [-1,1]){
   const end=w+b*.79
   const back=s<0?[[-end,b*.21],[-w,b]]:[[w,b],[end,b*.21]]
   fence(m,net,t,...back[0],...back[1],h,true)
   const u=small?13:18
   fence(m,net,t,s*(end+1.25),b*.21-1.25,s*(u+3),b*.21+end-u-3,2.29)
   bench(m,t.axis(s*(u+1.75),b*.21+end-u-.35,-s*pi/4),small?5:7.2)
  }
 }
 bleachers(layer('Triangle Street seats'),site(54.3,1306,.777),4,7.45)
 bleachers(layer('Softball seats'),site(86.7,1146,-2.84),4,8.25)
 bleachers(layer('Middle school seats'),site(222,508.5,1.61),4,4.52)
}
function practice(){
 const m=layer('Practice pitches',0,726),net=layer('Goal nets',5,399)
 // Match each field's observed width, paint and sport separately.
 for(let [x,z,yaw,w,d,kind] of [[128,449,.136,96,57,0],[-61.1,968,-.215,91.3,55.1,0],
   [40.5,914,.903,96.5,61.1,1],[161.4,911,-.19,116,46.9,2]]){
  let t=site(x,z,yaw),a=w/2,b=d/2
  function lines(...ps){for(let k=1;k<ps.length;k++)line(m,t,...ps[k-1],...ps[k])}
  lines([-a,-b],[a,-b],[a,b],[-a,b],[-a,-b]);lines([0,-b],[0,b])
  if(kind!==2)arc(m,t,0,0,9.15)
  for(let s of [-1,1]){
    if(kind===1){
     let u=s*(a-13.7)
     arc(m,t,u,0,2.74);arc(m,t,u,0,8,s<0?-pi/2:pi/2,s<0?pi/2:1.5*pi)
     lines([s*18,-b],[s*18,b])
     goal(m,net,t.axis(u,0,-s*pi/2))
    }else if(kind===2){
     for(let j=1;j<=8;j++){
       const u=s*5.8*j
       for(let r of [-1,1])line(m,t,u,r*6,u,r*(j%2?6.76:7.32),.123)
     }
     line(m,t,s*(a-11),-b,s*(a-11),b)
    }else{
     for(let [e,r] of [[16.5,18.2],[5.5,9.16]])lines([s*a,-r],[s*(a-e),-r],[s*(a-e),r],[s*a,r])
     arc(m,t,s*(a-11),0,9.15,(s<0?0:pi)-.925,(s<0?0:pi)+.925)
     goal(m,net,t.axis(s*a,0,-s*pi/2),7.32,2.44,2.13,true)
    }
  }
 }
}
stadium();tennis();diamonds();practice()
const buses=[]
bus(layer,site,buses)
const lot=layer('Bus yard paint',0,582)
const row=site(242.8,552.25,-.44)
for(let j=0;j<=14;j++)line(lot,row,j*2.76,-2.85,j*2.76,3.24,.105,'#c5bda6')
for(let j=0;j<=9;j++)line(lot,site(254.3+3.59*j-(j>=8?1.06:0),577.9-1.66*j,.056),0,-5.97,0,5.96,.1,'#c8b996')
for(let j=0;j<=8;j++)line(lot,row,8+j*3.3,34.1,8+j*3.3,39.63,.106,'#cab877')
const turn=layer('East approach at the high school',0,672)
eastBend(turn,site,line)
const chunks=[],inventory=[]
for(const {m,name,tex,range} of parts){
 const pos=Float32Array.from(m.pos),col=Float32Array.from(m.col)
 if(!pos.length||pos.length!==col.length||pos.length%9||!pos.every(Number.isFinite)||!col.every(Number.isFinite))throw Error(name)
 const count=pos.length/9
 inventory.push({name,tex,range,count,walk:m===turn});chunks.push(Buffer.from(pos.buffer),Buffer.from(col.buffer))
}
const metadata=Buffer.from(JSON.stringify({inventory,barriers,gates,lanes,buses,schoolEdge})),header=Buffer.alloc(4)
header.writeInt32LE(metadata.length)
const mesh=Buffer.concat([header,metadata,...chunks])
writeFileSync(out+'SchoolFields.bytes',mesh)
console.log(inventory.length,'sections,',barriers.length,'barriers,',mesh.length,'bytes',gates)
if(!process.argv.includes('--geometry'))bakePlayingSurfaces()
