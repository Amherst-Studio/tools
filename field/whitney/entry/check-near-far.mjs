// Compare the two LODs in their actual coordinate system. All near
// triangles must match world.bin and the far block must preserve the
// original winding, UVs, colors, addresses, bounds and textured skin.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {openSync,readSync,readFileSync as read,closeSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {homes} from './site.mjs'
import record from './replaces.json' with {type:'json'}
import {whitneyRoofBytes} from './far.mjs'

const base='Unity/Assets/',dir=base+'StreamingAssets/Amherst/'
const [at,n,length]=JSON.parse(read(dir+'index.bin'))['4,7']
const fd=openSync(dir+'world.bin'),bytes=Buffer.alloc(n)
try{assert.equal(readSync(fd,bytes,0,n,at),n)}finally{closeSync(fd)}
const raw=inflateSync(bytes)
assert.equal(raw.length,length)
const data=raw.subarray(4+raw.readUInt32LE()+288*288*4)
assert.equal(data.length%72,0)
const near=homes()
const join=key=>Buffer.from(Float32Array.from(near.flatMap(h=>h[key])).buffer)
const pos=join('pos'),col=join('col')
const start=data.indexOf(pos)
assert(start>=0&&start%36===0&&start+pos.length<=data.length/2)
assert.equal(data.lastIndexOf(pos),start)
assert(col.equals(data.subarray(start+data.length/2,start+data.length/2+col.length)))
const b=whitneyRoofBytes()
if(!process.argv.includes('--source'))assert(b.equals(read(base+'Resources/WhitneyRoof.bytes')))
assert.equal(b.readUInt32LE(),3)
for(const [index,item] of record.sites.entries()){
 assert.equal(b.readFloatLE(4+8*index),Math.fround(item.kit[1]))
 assert.equal(b.readFloatLE(8+8*index),Math.fround(item.kit[3]))
}
assert.deepEqual([28,32,36].map(k=>b.readInt32LE(k)),[4,7,b.length-40])
const count=b.readInt32LE(36)/72
assert.equal(count,20540)
assert.equal(pos.length/36,30728)
const fp=b.subarray(40,40+count*36),fc=b.subarray(40+count*36)
const span=(buf,start,end)=>{
 const lo=[Infinity,Infinity,Infinity],hi=lo.map(v=>-v)
 for(let i=start*36;i<end*36;i+=4){
   const k=i/4%3,v=buf.readFloatLE(i)
   lo[k]=Math.min(lo[k],v);hi[k]=Math.max(hi[k],v)
 }
 return [lo,hi]
}
let begin=0,last=0
const result=[]
for(const home of near){
 const next=begin+home.pos.length/9
 const slots={},first=last
 for(let i=begin;i<next;i++){
   const p=pos.subarray(i*36,i*36+36),c=col.subarray(i*36,i*36+36)
   const retained=p.equals(fp.subarray(last*36,last*36+36))&&c.equals(fc.subarray(last*36,last*36+36))
   const tag=c.readFloatLE()
   if(tag<0){
    assert(retained,'missing textured triangle '+i)
    slots[tag]=(slots[tag]||0)+1
   }
   if(retained)last++
 }
 assert.deepEqual(span(pos,begin,next),span(fp,first,last),'bounds changed')
 result.push({near:next-begin,far:last-first,slots})
 begin=next
}
assert.equal(last,count,'distant faces are missing from world.bin')
const hash=createHash('sha256').update(b).digest('hex')
assert.equal(hash,'bf4142e1736e24ce1c8f0492c6efc0ae3ea7997543fcc0e2de31f1f79f9045e4')
console.log(JSON.stringify({sha256:hash,bytes:b.length,homes:result},null,2))
