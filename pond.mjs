// North Beach, Jackson Trail, fishing lookout and the inlet of Puffer's Pond.
// Axis and topography come from pond-bank.mjs. Details are original artwork.
import {Model} from '../src/models.js'
import {random,clamp,mix} from '../src/geo.js'
import {writeFileSync} from 'node:fs'
import {grade,Y,bank,near,deck,deckY,jackson,groundPath,south,spur,lot,polygonGap,barGap} from './pond-bank.mjs'
import {saveCover,sample} from './pond-cover.mjs'
import {surfaces,plank,panel} from './pond-wood.mjs'
import {reeds} from './pond-marsh.mjs'
const resources='Unity/Assets/Resources/'
const r=random(20317),pi=Math.PI
const fittings=[],bars=[],cars=[]
function layer(name,texture,range){
 const m=new Model();fittings.push({m,name,texture,range});return m
}
const timber=layer('Jackson Trail · woodwork',1,620),hardware=layer('Galvanized fixtures',0,480)
const paint=layer('Trailhead and parking',0,430),fix=layer('South shore rail',0,550)
const planks=layer('Fishing platform',1,630)
const green='#34483e',zinc='#969b93',iron='#393f42',bolts='#b9b9ad',yellow='#dbad38'
function fixture(x,z,a=0,W=timber,M=hardware,y=Y(x,z)){
 const c=Math.cos(a),s=Math.sin(a)
 const at=(u,v)=>[x+c*u-s*v,z+s*u+c*v]
 const foot=(u,v)=>Y(...at(u,v))-y
 function move(m){m.frame(x,y,z,a);return m}
 const block=(u,v,w,d)=>bars.push([...at(u,v),a,w,d])
 function wood(u,h,v,w,H,d,b=1){plank(move(W),u,h,v,w,H,d,b)}
 function box(...args){move(M).box(...args)}
 function bar(from,to,r,c=iron,n=9){move(M).rod(from,to,r,r,c,n)}
 function sign(u,h,v,w,H,rect){
    box(u,h,v,w+.028,H+.028,.054,green)
    const p=(f,k)=>[u+w*f,h+H*k,v+.0301]
    panel(move(W),[p(-.5,-.5),p(.5,-.5),p(.5,.5),p(-.5,.5)],rect)
    for(let k of [-1,1])for(let l of [-1,1])bar([u+k*w*.45,h+l*H*.39,v+.03],[u+k*w*.45,h+l*H*.39,v+.044],.009,bolts,6)
 }
 function post(u,v,w,H,b=0){
    const lo=foot(u,v)-.24
    wood(u,(lo+H)/2,v,w,H-lo,w,b)
    wood(u,H+.012,v,w+.019,.028,w+.019,3)
 }
 return {at,foot,wood,box,bar,block,sign,post,move}
}
const face=pi/2-.55
// Vehicle opening retains a pedestrian gap, as visible in the town photos.
function entrance(){
 const f=fixture(-428.78,-2992.2,face)
 const {wood,post,box,block,bar,sign,foot}=f
 for(const j of [-1,1]){
   for(let k=0;k<=2;k++){
     const u=j*(1.72+2.39*k)
     post(u,0,.174,foot(u,0)+.98,7)
     box(u,.84+foot(u,0),.093,.113,.034,.014,bolts)
     if(k>0){
       const b=u-2.39*j
       for(let h of [.32,.796])bar([u,foot(u,0)+h,0],[b,foot(b,0)+h,0],.069,green,7)
     }
   }
   block(4.1*j,0,4.97,.2)
 }
 const hi=.72
 post(-.42,0,.126,.81,6)
 wood(-1.04,hi,.105,1.47,.163,.109,7);block(-1.06,.07,1.44,.2)
 for(let side of [-1,1]){
    box(-1.73,hi+side*.056,.168,.189,.041,.014,zinc)
    for(let j=0;j<3;j++)box(-1.25+j*.37,hi,.169,.136,.094,.024,j%2?yellow:'#f0e4ce')
 }
 const v=fixture(...f.at(1.75,.1),face)
 v.bar([0,0,0],[0,1.71,0],.028,zinc)
 v.sign(0,1.431,.042,.294,.331,[1629,1580,388,434])
 // Lean-to map enclosure with wood sill and layered roof.
 const g=fixture(-423.4,-2991.52,face+.27)
 for(let u of [-.899,.899]){
   g.post(u,0,.153,2.2,0)
   g.box(u,.193,0,.171,.276,.171,green)
   g.bar([u,1.753,0],[u,2.19,.433],.057,'#73573c')
 }
 g.block(0,0,1.98,.27)
 for(let j=0;j<9;j++)g.wood(0,.801+j*.147,-.067,1.79,.146,.076,j%3)
 g.wood(0,.682,.028,2.122,.102,.216,1)
 g.wood(0,2.126,0,2.174,.172,.214,5)
 g.sign(0,1.379,.067,1.577,1.256,[3,1027,1254,1010])
 for(let j=0;j<7;j++)g.wood(0,2.182+j*.044,.5-j*.145,2.314,.078,.198,4)
 for(let j=0;j<11;j++)g.box(0,2.229+j*.03,.538-j*.101,2.393,.037,.144,'#395248')
 for(let j of [-1,1])g.box(1.168*j,2.195,.478,.121,.15,.1,green)
 const marker=fixture(-431.7,-2926.9,.53)
 marker.post(0,0,.156,1.979,3);marker.sign(0,1.45,.128,.653,.862,[1284,1580,318,434])
 marker.block(0,0,.15,.15)
 const name=fixture(-421.75,-2936.4,.08)
 name.post(-.893,0,.153,1.541,3);name.post(.893,0,.153,1.541,0)
 name.sign(0,1.425,.128,2.253,.485,[1283,1034,744,156])
 name.sign(0,.872,.128,2.253,.485,[1283,1390,744,156])
 name.block(0,0,1.958,.182)
}
function parking(){
 const [a,b]=lot[0],angle=Math.atan2(lot[1][1]-b,lot[1][0]-a)
 const pad=fixture(a,b,angle)
 // Three occupied parking spaces at the outer edge. The parking lot itself
 // is the mapped polygon. Stall count, paint remnants and occupancy vary.
 for(let [i,model,angleOff] of [[1,3,.021],[3,0,-.035],[6,2,.069]]){
   const [x,z]=pad.at(2.82,-(1.44+i*2.673))
   cars.push([x,z,angle+pi*.5+angleOff+(i===3?pi:0),model])
 }
 for(let i=0;i<8;i++){
   const [x,z]=pad.at(.55,-(1.44+i*2.673))
   const f=fixture(x,z,angle+pi*.5,timber,paint)
   f.box(0,.058,0,1.91,.128,.198,'#999789')
   f.box(0,.13,0,1.846,.035,.114,'#aaa89d')
   for(let u of [-.64,.64])f.box(u,.145,0,.027,.011,.037,iron)
 }
 for(let j=0;j<9;j++){
   for(let l=0;l<8;l++){
     const [x,z]=pad.at(.593+l*.557,-.105-j*2.646)
     const a=fixture(x,z,angle,timber,paint)
     const p=(u,v)=>{const [e,s]=a.at(u,v);return [e,Y(e,s)+.027,s]}
     paint.frame();paint.quad(p(-.29,-.042),p(-.29,.042),p(.29,.042),p(.29,-.042),'#c7c4ac')
   }
 }
}
function table(x,z,a){
 const {wood,bar,block,box}=fixture(x,z,a)
 for(let j=-3;j<=3;j++)wood(0,.764,j*.131,2.331,.059,.122,j%2?0:3)
 for(let s of [-1,1]){
   for(let j of [-1,1])wood(0,.453,s*.738+j*.082,2.325,.068,.153,2)
   wood(s*.776,.344,0,.121,.132,1.709,1)
   for(let j of [-1,1]){
     bar([s*.776,-.235,.679*j],[s*.776,.742,.232*j],.068,'#75614a',6)
     box(s*.776,.364,.594*j,.034,.043,.043,bolts)
   }
 }
 block(0,0,2.33,1.735)
}
function bench(x,z,a){
 const {wood,bar,block,foot}=fixture(x,z,a)
 for(let j=-1;j<=1;j++)wood(0,.493,.167*j,1.936,.058,.153,4)
 for(let j=0;j<2;j++)wood(0,.702+j*.177,-.26-j*.027,1.936,.151,.053,j?2:3)
 for(let s of [-.724,.724]){
   for(let v of [-.187,.189])bar([s,foot(s,v)-.15,v],[s,.475,v],.039,green)
   bar([s,.442,.242],[s,.442,-.263],.037,green)
   bar([s,.475,-.247],[s,.958,-.326],.036,green)
 }
 block(0,0,1.98,.607)
}
function shore(){
 table(-380.98,-3011.76,-.35)
 bench(-376.7,-3026.1,-1.68)
 const t=fixture(-375.8,-3022.84,1.14)
 t.post(0,0,.13,1.656,1);t.block(0,0,.15,.15)
 t.sign(0,1.413,.097,1.353,.291,[1284,1212,743,149])
 // Worn timber cribbing along the water's edge and the outside of
 // the shore trail. Small horizontal pieces step down with the sand.
 function beam(x,z,X,Z,h,w=.148,b=6){
   const n=Math.ceil(Math.hypot(X-x,Z-z)/1.38)
   for(let i=0;i<n;i++){
     const e=mix(x,X,(i+.5)/n),s=mix(z,Z,(i+.5)/n)
     const d=Math.hypot(X-x,Z-z)/n
     const f=fixture(e,s,Math.atan2(Z-z,X-x))
     f.wood(0,h-.187,0,d+.02,.365,w,b)
     f.wood(0,h,0,d+.02,.06,w+.025,b===6?1:6)
     if(i%2===0)f.post(-d*.46,w,.107,h+.127,5)
   }
 }
 for(let j=0;j<4;j++){
   const x=-365.71-j*1.478
   beam(x,-3023.85,x,-3018.55,.015,.17,j%3)
 }
 beam(-364.15,-3005.91,-365.7,-3016.05,.079)
 beam(-365.67,-3016.09,-363.19,-3026.4,.071)
 for(let j=6;j<jackson.length-2;j++){
   if(j===8||j===10||j===15||j===19)continue
   const [x,z]=jackson[j],[X,Z]=jackson[j+1],L=Math.hypot(X-x,Z-z)
   const u=(z-Z)/L*1.01,v=(X-x)/L*1.01
   beam(x+u,z+v,X+u,Z+v,.069,.123,5)
 }
}
function fishing(){
 const xs=deck.map(p=>p[0]),zs=deck.map(p=>p[1]),lo=Math.min(...zs),hi=Math.max(...zs)
 const n=Math.ceil((hi-lo)/.165)
 function span(z){
    const p=[]
    for(let i=1;i<deck.length;i++){
       const [a,b]=deck[i-1],[c,d]=deck[i]
       if((b>z)!=(d>z))p.push(mix(a,c,(z-b)/(d-b)))
    }
    return [Math.min(...p),Math.max(...p)]
 }
 // Saw the courses to the angles of the lookout, with narrow shadow
 // gaps between boards. Posts and cross rails use the same perimeter.
 const loX=Math.min(...xs),hiX=Math.max(...xs)
 for(let j=0;j<n;j++){
   let z=mix(lo,hi,j/n)+.004,Z=mix(lo,hi,(j+1)/n)-.004
   const [a,b]=span(z),[u,v]=span(Z)
   planks.frame();fix.frame()
   const p=[[a,deckY,z],[u,deckY,Z],[v,deckY,Z],[b,deckY,z]]
   panel(planks,[p[1],p[2],p[3],p[0]],[8,(j%5)*112+4,2028,101])
   for(let i=0;i<4;i++){
     let q=p[i],t=p[(i+1)%4]
     fix.quad(q,[q[0],deckY-.052,q[2]],[t[0],deckY-.052,t[2]],t,'#574534')
   }
   if(j%2===0)for(let x of [-150,-148,-147])if(x>a+.1&&x<b-.1)
      fix.rod([x,deckY,(z+Z)/2],[x,deckY+.003,(z+Z)/2],.014,.014,zinc,6)
 }
 for(let j=0;j<deck.length-1;j++){
   const [x,z]=deck[j],[u,v]=deck[j+1],len=Math.hypot(u-x,v-z)
   const open=j===5
   const q=fixture((x+u)/2,(z+v)/2,Math.atan2(v-z,u-x),planks,fix,deckY)
   q.wood(0,-.159,0,len,.242,.148,5)
   if(!open){
     q.block(0,0,len+.105,.147)
     for(let k=0;k<=4;k++)q.wood(0,.216+k*.182,0,len,.101,.061,k%3)
     q.wood(0,1.098,0,len+.04,.076,.162,2)
   }
   for(let k=0;k<(len>2.55&&!open?2:1);k++){
     const u=k===0?-len/2:0
     q.post(u,0,.164,1.168,3)
     for(let j=0;j<4;j++)q.bar([u,.247+j*.222,-.095],[u,.247+j*.222,.095],.015,zinc)
   }
 }
 // The second South Beach reference shows the sloping steel rails.
 for(let x of [-185,-182.68]){
   for(let j=0;j<=11;j++){
     const z=-2912-j*1.59,u=x+(z+2912)*.187
     const v=Y(u,z),level=Math.max(v+.883,-28.54)
     fix.frame();fix.rod([u,v-.12,z],[u,level,z],.036,.036,zinc,10)
     if(!j)continue
     const a=u+.187*1.59,b=z+1.59
     for(let h of [0,-.423])fix.rod([u,level+h,z],[a,Math.max(Y(a,b)+.883,-28.54)+h,b],.037,.037,zinc,12)
     bars.push([(u+a)/2,(z+b)/2,Math.atan2(1.59,a-u),1.64,.09])
   }
 }
}
entrance();parking();shore();fishing()
reeds(layer)
const head={inventory:fittings.map(({name,texture,m,range})=>({name,texture,range,count:m.pos.length/9})),
   barriers:bars,cars,deck:deck.slice(0,-1),deckY,trail:groundPath,spur,south}
const meta=Buffer.from(JSON.stringify(head)),len=Buffer.alloc(4);len.writeUInt32LE(meta.length)
const parts=[len,meta]
for(let {m,name} of fittings){
 if(m.pos.length!==m.col.length||!m.pos.every(Number.isFinite)||!m.col.every(Number.isFinite))throw Error(name)
 parts.push(Buffer.from(Float32Array.from(m.pos).buffer),Buffer.from(Float32Array.from(m.col).buffer))
}
writeFileSync('Unity/Assets/StreamingAssets/Amherst/inlet.bin',grade)
writeFileSync(resources+'PondWorks.bytes',Buffer.concat(parts))
console.log(head.inventory,head.barriers.length,'colliders')
if(!process.argv.includes('--props')){saveCover();surfaces()}
