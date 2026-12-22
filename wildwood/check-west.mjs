// Run from project root. --source checks emitted Float32 geometry before
// baking. Default also verifies the actual native cells and campus resource.
import assert from 'node:assert/strict'
import {readFileSync as read,openSync,closeSync,readSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {Model} from '../../src/models.js'
import {inside} from '../../src/geo.js'
import {schoolFrame,wildProps} from '../../scripts/school-sites.mjs'
import {height} from '../../scripts/graded-height.mjs'
import gardens from '../../scripts/school-gardens.mjs'
import plan from '../../scripts/wildwood/pad.json' with {type:'json'}
import {westPad,westRacks,westRackSolids} from '../../scripts/wildwood/pad.mjs'
import {westWalk} from '../../scripts/wildwood/connector.mjs'

const source=process.argv.includes('--source'), frame=schoolFrame('wild')
const world='Unity/Assets/StreamingAssets/Amherst/',key='0,2'
let props=wildProps.get(key),items=gardens.get(key),campus,tile
if(!source){
 const [off,n,size]=JSON.parse(read(world+'index.bin'))[key]
 const fd=openSync(world+'world.bin','r'),chunk=Buffer.alloc(n)
 try{assert.equal(readSync(fd,chunk,0,n,off),n)}finally{closeSync(fd)}
 const data=inflateSync(chunk),end=4+data.readUInt32LE()
 assert.equal(data.length,size)
 ;[items,props]=JSON.parse(data.subarray(4,end))
 tile=data.subarray(end+288*288*4)
 const raw=read('Unity/Assets/Resources/Places.bytes')
 campus=raw.subarray(4,4+raw.readUInt32LE())
}
function locate(raw,m){
 const xyz=Float32Array.from(m.pos),expected=Buffer.from(xyz.buffer)
 if(source)return xyz
 assert(raw.length&&raw.length%72===0)
 const pos=raw.subarray(0,raw.length/2),colors=raw.subarray(raw.length/2)
 const i=pos.indexOf(expected)
 assert(i>=0&&i%36===0&&pos.indexOf(expected,i+1)<0,'Expected a single complete native mesh')
 assert(colors.subarray(i,i+expected.length).equals(Buffer.from(Float32Array.from(m.col).buffer)),'Review material identifiers')
 return new Float32Array(Uint8Array.from(pos.subarray(i,i+expected.length)).buffer)
}
const near=(a,b,e=.00005)=>assert(Math.abs(a-b)<e,a+' differs from '+b)
function mesh(m){
 const pos=locate(tile,m),triangles=[]
 let area=0
 for(let k=0;k<pos.length;k+=9){
   const mat=m.col[k]
   if(mat>=0)continue
   assert(mat===-6||mat===-32)
   const [x,y,z,a,b,c,u,v,w]=pos.slice(k,k+9)
   const D=(a-x)*(w-z)-(u-x)*(c-z)
   assert(D<0&&Math.min(z,c,w)>=288&&Math.max(x,a,u)<144)
   const avg=(y+b+v)/3-height((x+a+u)/3,(z+c+w)/3)
   if(mat===-6)near(avg,.035)
   else {
     assert(avg>=.0118&&avg<=.0982)
     const dx=((b-y)*(w-z)-(v-y)*(c-z))/D,dz=((a-x)*(v-y)-(u-x)*(b-y))/D
     assert(Math.hypot(dx,dz)<.062,'Unexpected SWALK grade')
   }
   area-=D/2
   triangles.push({x,y,z,a,b,c,u,v,w,D,mat})
 }
 function at(x0,z0,material){
   for(const {x,y,z,a,b,c,u,v,w,D,mat}of triangles){
     const s=((x0-x)*(w-z)-(u-x)*(z0-z))/D,t=((a-x)*(z0-z)-(x0-x)*(c-z))/D
     if(s>=-.0002&&t>=-.0002&&s+t<=1.0002){
       if(material)assert.equal(mat,material)
       return y+s*(b-y)+t*(v-y)
     }
   }
   throw Error('Missing walking surface at '+[x0,z0])
 }
 return {area,at}
}
const pad=mesh(westPad(new Model(),frame)),walk=mesh(westWalk(new Model(),frame))
near(pad.area,44.06241,.0002);// SWALK 7330 spans 184.52478 m². The original concrete occupies
// .1068 m² and the two fitted joins add 6.2435 m².
near(walk.area,190.66144,.0002)
const lifted=(u,v,h)=>{
 const p=frame.world(u,v)
 near(walk.at(...p,-32),height(...p)+h,.0001)
}
// Keep the ramp beside the crossing paint and the direct grade at the hall.
for(let j=0;j<=20;j++){
 const t=j/20,x=47.95+.35*t,z=306.955+2.235*t
 near(walk.at(x,z,-32),height(x,z)+.012,.0001)
 lifted(-91.08249+1.98004*t,14.91529,.058)
}
// Through the new arms including the east return and service lot.
for(const p of [[-118,-24.55,.012],[-114,-21.87,.02151],[-111,-20,.035],
 [-107,-17,.035],[-104,-15,.035],[-100,-12,.035],[-95,-9,.035],[-91,-7.5,.035],
 [-90.16,0,.01796],[-67.73,-7,.05795],[-67.73,0,.05918]])lifted(...p)
for(let j=0;j<=100;j++){
 const v=-5+j*19.72/100
 if(v>=3)lifted(-67.73,v,.035)
 else walk.at(...frame.world(-67.73,v),-32)
 walk.at(...frame.world(-90.16,v),-32)
}
// Both sides of the complete registered seam, including the curved section.
const seam=plan.ring.slice(3).concat([plan.ring[0]])
for(let i=1;i<seam.length;i++)for(let j=0;j<=10;j++){
 const [u,v]=seam[i-1].map((s,k)=>s+j/10*(seam[i][k]-s))
 for(const sign of [-1,1]){
   const p=frame.world(u+.002*(i===1&&j===0?1:i===seam.length-1&&j===10?-1:0),v+.002*sign)
   near((sign<0?walk:pad).at(...p),height(...p)+.035)
 }
}
for(let j=0;j<=20;j++){
 const p=frame.world(-66.62,-9.30+j*(9.30-6.18)/20)
 near(walk.at(...p),height(...p)+.098,.0001)
}
const racks=new Model(),feet=westRacks(racks,frame),pos=locate(campus,racks)
assert.equal(pos.length/9,4212)
const boxes=westRackSolids(frame)
assert.equal(boxes.length,3)
let low=Infinity
for(let k=0;k<3;k++){
 const [X,Z,w,d,a]=boxes[k],C=Math.cos(a),S=Math.sin(a)
 near(w,2.371675);near(d,.146)
 assert.equal(props.filter(q=>JSON.stringify(q)===JSON.stringify(boxes[k])).length,1)
 const p=pos.slice(k*1404*9,(k+1)*1404*9),lo=[]
 let l=Infinity,r=-Infinity,h=-Infinity
 for(let j=0;j<p.length;j+=3){
   const [x,y,z]=p.slice(j,j+3),u=(x-X)*C+(z-Z)*S,v=(z-Z)*C-(x-X)*S
   assert(Math.abs(u)<=w/2+.00004&&Math.abs(v)<=d/2+.00004)
   assert(inside(...frame.local(x,z),plan.ring.flat()))
   if(j<1248*9){l=Math.min(l,u);r=Math.max(r,u);h=Math.max(h,y)}
   if(j>=16*9&&j<1232*9)low=Math.min(low,y-pad.at(x,z))
 }
 near(r-l,2.286)
 for(let j=0;j<=78;j++){
   let m=0
   for(let i=0;i<8;i++)m+=p[(j===78?77*48+1:j*48)*3+i*18+1]/8
   lo.push(m)
 }
 assert.equal(lo.filter((x,j)=>x>lo[j-1]&&x>lo[j+1]).length,4)
 assert.equal(lo.filter((x,j)=>x<lo[j-1]&&x<lo[j+1]).length,3)
 for(const [i,[x,y,z]]of feet[k].feet.entries()){
   near(y,pad.at(x,z,-6));near(lo[i?78:0],y-.16)
   assert(h-y>=.8636&&h-y<=.9652)
 }
}
assert(low>.05)
const tree=(id,p)=>items.filter(([i,x,,z])=>i===id&&Math.hypot(...frame.local(x,z).map((s,j)=>s-p[j]))<.001)
assert.equal(tree(plan.tree.id,plan.tree.before).length,0)
assert.equal(tree(plan.tree.id,plan.tree.after).length,1)
assert.equal(tree(16,[-73,-2]).length,1)
for(const [i,x,,z]of items)if(i>=6&&i<24)
 assert(!inside(...frame.local(x,z),plan.ring.flat()),'plant intersects pad')
console.log('Wildwood west',source?'source':'packed','3 racks, 6 embedded feet, 12 peaks,',pad.area.toFixed(4),'m² concrete,',walk.area.toFixed(4),'m² walk, minimum trough',Math.round(low*1000),'mm')
