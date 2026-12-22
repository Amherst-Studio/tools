// From project root, read the 4623 package plus the game's own walk and
// driveway emitters and verify supplemental joins round through Float32.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const file=p=>pathToFileURL(resolve(p)).href
const {Model}=await import(file('src/models.js'))
const {terrainPatch,loopApron}=await import(file('scripts/hillside.mjs'))
const {record,ground,lot,porch,home4623}=await import(file('scripts/field/ridge/house.mjs'))
const {joinery}=await import(file('scripts/field/ridge/joinery.mjs'))
const C=Math.cos(record.yaw),S=Math.sin(record.yaw)
const local=([x,y,z])=>[(x-record.x)*C+(z-record.z)*S,y-record.base,(z-record.z)*C-(x-record.x)*S]
function polys(m,slot){
 const v=Float32Array.from(m.pos)
 const result=[]
 for(let j=0;j<v.length;j+=9)if(slot===undefined||m.col[j]===slot)
   result.push([0,3,6].map(i=>local(v.subarray(j+i,j+i+3))))
 return result
}
const det=(a,b,p)=>(b[0]-a[0])*(p[2]-a[2])-(b[2]-a[2])*(p[0]-a[0])
// Clip including vertical surfaces, then minimize the difference of the
// two linear heights over vertices of the clipped triangle.
function clearance(face,[a,b,c]){
 let poly=face
 for(const [p,q] of [[a,b],[b,c],[c,a]]){
   let out=[]
   for(let j=0;j<poly.length;j++){
     const t=poly[j],u=poly[(j+1)%poly.length],dt=det(p,q,t),du=det(p,q,u)
     if(dt<=0)out.push(t)
     if((dt<=0)!==(du<=0))out.push(t.map((k,i)=>k+(u[i]-k)*dt/(dt-du)))
   }
   if(!out.length)return Infinity
   poly=out
 }
 return Math.min(...poly.map(p=>p[1]-(det(b,c,p)*a[1]+det(c,a,p)*b[1]+det(a,b,p)*c[1])/det(a,b,c)))
}
const d=new Model(),w=new Model(),b=new Model(),m=new Model()
home4623(b,true)
loopApron(d,{surveyed:true,surface:lot,worldLine:lot.line})
for(const tri of lot.walk.triangles)terrainPatch(w,tri,.036,'#333333')
joinery(m)
assert.deepEqual(m.point(3,2,1),[3,2,1])
assert(m.pos.every(Number.isFinite)&&m.col.every(v=>v>=0&&v<=1)&&m.pos.length===m.col.length)
const drive=polys(d),walk=polys(w),step=polys(b,-30)
for(const t of [...drive,...walk,...step])assert(det(...t)<0)
const stats={faces:m.pos.length/9,minCross:Infinity,apron:Infinity,walk:Infinity,step:Infinity,doorFeet:Infinity,projection:0}
let low=0,uncovered=0
for(const t of polys(m)){
 const [a,b,c]=t
 const [x,y,z]=b.map((v,i)=>v-a[i]),[X,Y,Z]=c.map((v,i)=>v-a[i])
 stats.minCross=Math.min(stats.minCross,Math.hypot(y*Z-z*Y,z*X-x*Z,x*Y-y*X))
 if(a[0]<0){
   if(t.every(p=>p[1]>.5))continue
   let min=Infinity
   for(const q of drive)min=Math.min(min,clearance(t,q))
   if(!isFinite(min))uncovered++
   low++
   stats.apron=Math.min(min,stats.apron)
 }else{
  for(const [u,h,v] of t)if(h<3.3&&u>porch.l&&u<porch.r&&v<porch.back+.35)
   stats.projection=Math.max(stats.projection,v-porch.back)
  if(t.every(p=>p[1]>1))continue
  for(const q of walk)stats.walk=Math.min(stats.walk,clearance(t,q))
  // The jamb feet stand on the landing with a 6.5 mm reveal.
  // Forward-facing stone risers must remain clear of the tread below.
  const foot=t.every(([u,h,v])=>Math.abs(Math.abs(u-porch.axis)-.523)<.057&&h>.821&&v<porch.back+.176)
  const kind=foot?'doorFeet':'step'
  for(const q of step)stats[kind]=Math.min(stats[kind],clearance(t,q))
 }
}
console.log({stats,low,uncovered})
assert(stats.minCross>.00001&&stats.apron>.002&&stats.apron<.006&&stats.walk>.002)
assert(Math.abs(stats.doorFeet-.0065)<.00001)
assert(stats.step>.023&&stats.projection<.24)
assert(!uncovered)
// Optional staged or live packed cell. Check both payloads under the same
// ordered range and ensure every casing vertex and RGB face is present.
if(process.argv[2]){
 const {readFileSync,openSync,closeSync,readSync}=await import('node:fs')
 const {inflateSync}=await import('node:zlib')
 const root=resolve(process.argv[2],'Unity/Assets/StreamingAssets/Amherst')
 const [off,count,size]=JSON.parse(readFileSync(resolve(root,'index.bin')))['3,-10']
 const file=openSync(resolve(root,'world.bin'),'r')
 const compressed=Buffer.alloc(count)
 try{assert.equal(readSync(file,compressed,0,count,off),count)}finally{closeSync(file)}
 const tile=inflateSync(compressed)
 assert.equal(tile.length,size)
 const data=tile.subarray(tile.readUInt32LE()+4+288*288*4)
 const half=data.length/2
 const expected=Buffer.from(Float32Array.from(m.pos).buffer),ink=Buffer.from(Float32Array.from(m.col).buffer)
 const i=data.indexOf(expected)
 assert(i>=0&&i%36===0&&i+expected.length<=half&&data.lastIndexOf(expected)===i,'missing or duplicate 4623 joinery')
 assert(data.subarray(i+half,i+half+ink.length).equals(ink),'joinery materials')
 console.log('Packed 3,-10 joinery at',i/36,'triangles',expected.length/36)
}
