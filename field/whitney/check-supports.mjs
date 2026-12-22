// Run from project root. --packed also requires the exact mesh and
// collision rows in streamed cell 4,7. Optional --assets selects a stage.
import assert from 'node:assert/strict'
import {openSync,readSync,readFileSync as read,closeSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {resolve} from 'node:path'
import {whitneyPoles,whitneySolids} from './supports.mjs'
import data from './support-evidence.json' with {type:'json'}
import {height} from '../../graded-height.mjs'

const m=whitneyPoles(),bytes=a=>Buffer.from(Float32Array.from(a).buffer)
const xyz=bytes(m.pos),rgb=bytes(m.col)
assert.equal(xyz.length,5278*36)
assert.equal(xyz.length,rgb.length)
assert(m.col.every(v=>v>0&&v<1))
assert.deepEqual(data.poles.map(q=>q.id),[10267,10265,10266,10263,10279])
assert.deepEqual(data.spans.map(q=>q.samples),[27,16,89,27,25,26,18])
assert(data.spans.every(q=>q.rms<.15))
const rows=whitneySolids()
assert.deepEqual(rows,data.poles.slice(0,4).map(({xz})=>[...xz,.26,.26,0,[]]))
const [X,Z]=data.poles.at(-1).xz
let westSeat=false,clearance=Infinity
for(let k=0;k<xyz.length;k+=36){
 const v=Array.from({length:9},(_,j)=>xyz.readFloatLE(k+4*j))
 const [x,y,z,a,b,c,d,e,f]=v
 const len=Math.hypot((a-x)*(e-y)-(d-x)*(b-y),(b-y)*(f-z)-(e-y)*(c-z),(c-z)*(d-x)-(f-z)*(a-x))
 assert(len>1e-5)
 if(k<16*7*36&&k%(7*36)!==6*36){
   const [x0,z0]=rows[0]
   const dot=((b-y)*(f-z)-(c-z)*(e-y))*(x-x0)+((a-x)*(e-y)-(b-y)*(d-x))*(z-z0)
   assert(dot>0,'Inward timber')
 }
 for(let n=0;n<9;n+=3){
   const x=v[n],z=v[n+2],rise=v[n+1]-height(x,z)
   if(Math.hypot(x-X,z-Z)<.02&&Math.abs(rise-6.572)<.02)westSeat=true
   if(rows.every(([a,b])=>Math.hypot(x-a,z-b)>.4))clearance=Math.min(clearance,rise)
 }
}
assert(westSeat&&clearance>4.7)
const wayside=read('Unity/Assets/Resources/Wayside.bytes')
assert.equal(wayside.toString('ascii',0,4),'WAY1')
let i=8,seen=0
for(let k=0;k<wayside.readUInt32LE(4);k++)i+=4+wayside.readUInt32LE(i)
const count=wayside.readUInt32LE(i)
i+=4
for(let j=0;j<count;j++){
 const n=wayside.readUInt16LE(i+4),w=wayside.readUInt16LE(i+6)
 i+=8
 for(let k=0;k<n;k++,i+=16){
   const x=wayside.readFloatLE(i),z=wayside.readFloatLE(i+4)
   if(Math.hypot(x-X,z-Z)<.001){seen++;assert.equal(wayside[i+12]&3,1)}
   for(const [a,b]of rows)assert(Math.hypot(x-a,z-b)>2,'Duplicate utility pole')
 }
 i+=w*24
}
assert.equal(i,wayside.length)
assert.equal(seen,1)
const packed=process.argv.includes('--packed')
if(packed){
 const root=resolve(process.argv.find(a=>a.startsWith('--assets='))?.slice(9)||'Unity/Assets','StreamingAssets/Amherst')+'/'
 const [at,n,size]=JSON.parse(read(root+'index.bin'))['4,7']
 const b=Buffer.alloc(n),fd=openSync(root+'world.bin','r')
 try{assert.equal(readSync(fd,b,0,n,at),n)}finally{closeSync(fd)}
 const chunk=inflateSync(b),j=4+chunk.readUInt32LE(),meta=JSON.parse(chunk.subarray(4,j))
 assert.equal(chunk.length,size)
 const pixels=chunk.subarray(j,j+288*288*4),raw=chunk.subarray(j+pixels.length)
 assert.equal(raw.length%72,0)
 const pos=raw.subarray(0,raw.length/2),off=pos.indexOf(xyz)
 assert(off>=0&&off%36===0&&off===pos.lastIndexOf(xyz),'Missing or duplicate support mesh')
 assert(raw.subarray(raw.length/2+off,raw.length/2+off+rgb.length).equals(rgb))
 for(const row of rows){
   const [a,b]=row
   assert.deepEqual(meta[1].filter(([x,z])=>Math.hypot(x-a,z-b)<.5),[row])
   const id=(Math.floor((b-1008)*2)*288+Math.floor((a-576)*2))*4
   assert(!(pixels[id+1]===86&&pixels[id+2]===101),'Support on road')
 }
}
console.log({packed,triangles:xyz.length/36,bytes:xyz.length*2,solids:rows.length,existingWest:seen,clearance})
