// Geometry and packaging checks for the two player cars. The native CastCheck
// suite additionally tests both moving vehicles with all three travelers.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {join} from 'node:path'
const resources='Unity/Assets/Resources'
const cars=process.argv[2]||join(resources,'Afterhours/Cars')
function read(path){
 const file=fs.readFileSync(path),groups=new Map()
 let cursor=4
 const count=file.readUInt32LE(0)
 for(let k=0;k<count;k++){
   const id=file.readUInt32LE(cursor),n=file.readUInt32LE(cursor+4),len=file.readUInt32LE(cursor+8)
   assert(!groups.has(id)&&n>0&&len>0&&len%3===0)
   cursor+=12
   const v=new Float32Array(file.buffer,file.byteOffset+cursor,n*8)
   cursor+=n*32
   const i=new Uint32Array(file.buffer,file.byteOffset+cursor,len)
   cursor+=len*4
   assert(v.every(Number.isFinite)&&i.every(index=>index<n))
   const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity]
   for(let j=0;j<v.length;j+=8){
     for(let a=0;a<3;a++){
       min[a]=Math.min(min[a],v[j+a]);max[a]=Math.max(max[a],v[j+a])
     }
     const norm=Math.hypot(v[j+3],v[j+4],v[j+5])
     assert(norm>.95&&norm<1.05,'non-unit normal in '+path+' part '+id)
   }
   groups.set(id,{id,n,triangles:len/3,min,max,v,i})
 }
 assert.equal(cursor,file.length)
 return groups
}
const near=read(join(cars,'Coupe.bytes')),far=read(join(cars,'Parked.bytes'))
const gt=read(join(resources,'Roadster.bytes')),gtFar=read(join(cars,'ParkedGT.bytes')),trim=read(join(cars,'GTTrim.bytes'))
for(const car of [far,gtFar])for(const id of car.keys())assert(id<100,'detached assembly on static model')
for(const car of [near,far])for(const id of [9,14,20,21,22,23])assert(car.has(id),'missing coupe material '+id)
for(const car of [gt,gtFar])for(const id of [1,11,13])assert(car.has(id),'missing GT material '+id)
// Check individual corner directions, not just triangle averages. Welding the
// two sides of a sheet otherwise causes black creases during the 57 m swap.
for(const {v,i} of far.values()){
 for(let j=0;j<i.length;j+=3){
   const p=i[j]*8,q=i[j+1]*8,r=i[j+2]*8
   const ax=v[q]-v[p],ay=v[q+1]-v[p+1],az=v[q+2]-v[p+2]
   const bx=v[r]-v[p],by=v[r+1]-v[p+1],bz=v[r+2]-v[p+2]
   const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx
   const area=Math.hypot(x,y,z)
   if(area<1e-10)continue
   for(const a of [p,q,r])assert(x*v[a+3]+y*v[a+4]+z*v[a+5]>.8*area,'parked coupe crease direction')
 }
}
const pivots=[[.829,.361,1.324],[-.843,.358,1.325],[.824,.358,-1.326],[-.821,.358,-1.325]]
for(const [index,ref] of pivots.entries()){
 const tire=near.get((index+1)*100+8)
 const center=ref.map((_,axis)=>(tire.min[axis]+tire.max[axis])*.5)
 assert(center.every((x,i)=>Math.abs(x-ref[i])<.008),'wheel pivot error '+index)
 assert(Math.abs(tire.min[1])<.004&&Math.abs((tire.max[1]-tire.min[1])*.5-.358)<.002)
}
for(const [key,{v}] of near)if(key>=500){
 for(let i=0;i<v.length;i+=8)assert(Math.hypot(v[i]+.346,v[i+1]-.800,v[i+2]-.526)<.209,'coupe steering rig')
}
for(const id of [3,6]){
 const rim=trim.get(id+500),body=trim.get(id)
 assert.equal(rim.triangles,id===3?672:864)
 assert.equal(rim.triangles+body.triangles,gt.get(id).triangles)
 // Compare the ordered vertices of every triangle, including directional
 // normals and UVs, to ensure the split loses no data or winding order.
 const keys=mesh=>{
   const hashes=[]
   for(let j=0;j<mesh.i.length;j+=3){
     let key=''
     for(let k=0;k<3;k++){
       const p=mesh.i[j+k]*8
       key+=Buffer.from(mesh.v.buffer,mesh.v.byteOffset+p*4,32).toString('base64')
     }
     hashes.push(key)
   }
   return hashes
 }
 assert.deepEqual(keys(gt.get(id)).sort(),keys(body).concat(keys(rim)).sort())
 for(let i=0;i<rim.v.length;i+=8)assert(Math.hypot(rim.v[i]-.001,rim.v[i+1]-.653,rim.v[i+2]-.934)<.20)
}
assert(near.get(10).max[2]<2.1&&near.get(16).max[2]<.92,'unexpected badge geometry')
const getCount=g=>Array.from(g.values()).reduce((total,p)=>total+p.triangles,0)
const shapes=[near,far,gt,gtFar].map(getCount)
assert(shapes[0]<180000&&shapes[1]<35000&&shapes[3]<28000)
console.log('Two steering assemblies, four coupe tire pivots, body materials, LODs and lossless GT trim split passed.')
console.log('Triangles [coupe near, coupe far, GT near, GT far]',shapes)
// Traffic is a separate CAR2 layout. Verify the actual shipped three LODs
// including the contacts after mesh reduction and directional normal fixes.
const traffic=fs.readFileSync(join(cars,'Traffic.bytes'))
assert.equal(traffic.toString('ascii',0,4),'CAR2')
const palette=traffic.readUInt32LE(4),paints=traffic.readUInt32LE(8)
assert.equal(palette,24);assert.equal(paints,12)
let cursor=12+6*palette+3*paints
for(let car=0;car<6;car++){
 const radius=traffic.readFloatLE(cursor+8),bands=[]
 cursor+=24
 for(let lod=0;lod<3;lod++){
   let triangles=0
   for(let part=0;part<3;part++){
     const n=traffic.readUInt32LE(cursor),len=traffic.readUInt32LE(cursor+4)
     assert(n>0&&n<=65535&&len%3===0&&len>0&&len<=500000)
     cursor+=8
     let top=-Infinity,bottom=Infinity,inside=0,area=0
     const v=Float32Array.from({length:n*8},(_,k)=>traffic.readFloatLE(cursor+4*k))
     cursor+=n*32
     assert(v.every(Number.isFinite))
     for(let j=0;j<n;j++){
       top=Math.max(v[j*8+1],top);bottom=Math.min(bottom,v[j*8+1])
       const code=v[j*8+6]
       assert(code>=0&&code<palette&&Number.isInteger(code))
     }
     for(let j=0;j<len;j+=3){
       const a=traffic.readUInt16LE(cursor)*8,b=traffic.readUInt16LE(cursor+2)*8,c=traffic.readUInt16LE(cursor+4)*8
       assert(Math.max(a,b,c)<v.length)
       cursor+=6
       const x=v[b]-v[a],y=v[b+1]-v[a+1],z=v[b+2]-v[a+2]
       const u=v[c]-v[a],w=v[c+1]-v[a+1],t=v[c+2]-v[a+2]
       const nx=y*t-z*w,ny=z*u-x*t,nz=x*w-y*u
       const size=Math.hypot(nx,ny,nz)
       const dot=nx*(v[a+3]+v[b+3]+v[c+3])+ny*(v[a+4]+v[b+4]+v[c+4])+nz*(v[a+5]+v[b+5]+v[c+5])
       if(dot<0)inside+=size
       area+=size
     }
     assert(area>0&&inside/area<1e-4,'normal winding mismatch in '+[car,lod,part])
     if(part===2)assert(Math.abs(top-radius)<.003&&Math.abs(bottom+radius)<.003)
     triangles+=len/3*(part===2?4:1)
   }
   bands.push(triangles)
 }
 assert(bands[0]<31000&&bands[1]<15000&&bands[2]<5000&&bands[0]>bands[1]&&bands[1]>bands[2])
}
assert.equal(cursor,traffic.length)
console.log('Six traffic and parked models across 18 LODs passed winding, contact, palette and budget checks.')
