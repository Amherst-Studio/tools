// Rebuild the exact owner cell models. Compare their street and skyline
// representations face by face, then check the packed Unity resources.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {openSync,readSync,readFileSync as read,closeSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {junctionHomes} from './site.mjs'
import record from './replaces.json' with {type:'json'}
import {junctionHomeBytes} from './far.mjs'
import {solids9460} from './home9460.mjs'
import {solids9465} from './home9465.mjs'

const sourceOnly=process.argv.includes('--source')
const near=junctionHomes()
const join=key=>Buffer.from(Float32Array.from(near.flatMap(h=>h[key])).buffer)
const p=join('pos'),c=join('col'),b=junctionHomeBytes()
assert.equal(near.length,2)
assert.equal(p.length,c.length)
assert.equal(b.readUInt32LE(),2)
assert.equal(record.cell,'3,11')
assert.deepEqual(record.sites.map(s=>s.building),[9460,9465])
for(const [i,s] of record.sites.entries()){
 assert.equal(b.readFloatLE(4+8*i),Math.fround(s.kit[1]))
 assert.equal(b.readFloatLE(8+8*i),Math.fround(s.kit[3]))
}
assert.deepEqual([20,24,28].map(k=>b.readInt32LE(k)),[3,11,b.length-32])
const count=b.readInt32LE(28)/72
assert(Number.isInteger(count)&&count>0&&count<p.length/36)
const fp=b.subarray(32,32+count*36),fc=b.subarray(32+count*36)
const span=(buf,start,end)=>{
 const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x)
 for(let i=start*36;i<end*36;i+=4){
   const k=i/4%3,v=buf.readFloatLE(i)
   assert(Number.isFinite(v))
   lo[k]=Math.min(lo[k],v);hi[k]=Math.max(hi[k],v)
 }
 return [lo,hi]
}
let begin=0,last=0
const result=[]
for(const [index,home] of near.entries()){
 const next=begin+home.pos.length/9
 const slots={},first=last
 for(let i=begin;i<next;i++){
   const start=i*36,end=start+36,q=last*36
   const retained=p.subarray(start,end).equals(fp.subarray(q,q+36))&&
     c.subarray(start,end).equals(fc.subarray(q,q+36))
   const tag=c.readFloatLE(start)
   if(tag<0){
    assert(retained,'missing textured triangle '+i)
    assert.equal(c.readFloatLE(start+12),tag)
    assert.equal(c.readFloatLE(start+24),tag)
    slots[tag]=(slots[tag]||0)+1
   }
   if(retained)last++
 }
 assert.deepEqual(span(p,begin,next),span(fp,first,last),'bounds changed')
 assert(slots[-6]&&slots[-8]&&slots[-10],'missing steps, windows or shingles')
 result.push({id:record.sites[index].building,near:next-begin,far:last-first,slots})
 begin=next
}
assert.equal(last,count,'distant block adds a face, changes a material or reverses winding')
const hash=createHash('sha256').update(b).digest('hex')
const solids=[...solids9460(),...solids9465()]
assert.deepEqual(solids.map(s=>[s[0],s[1],s.length,s[5].length]),[[549.89,1612.64,6,20],[505.8,1607.35,6,36]])
for(const [x,z,w,d,a,r] of solids){
 for(let j=0;j<r.length;j+=2){
  const u=r[j]-x,v=r[j+1]-z
  assert(Math.abs(u*Math.cos(a)+v*Math.sin(a))<=w/2&&Math.abs(v*Math.cos(a)-u*Math.sin(a))<=d/2,'collision ring exceeds broad phase')
 }
}
if(!sourceOnly){
 const base='Unity/Assets/',dir=base+'StreamingAssets/Amherst/'
 const [at,n,length]=JSON.parse(read(dir+'index.bin'))['3,11']
 const fd=openSync(dir+'world.bin'),bytes=Buffer.alloc(n)
 try{assert.equal(readSync(fd,bytes,0,n,at),n)}finally{closeSync(fd)}
 const raw=inflateSync(bytes)
 assert.equal(raw.length,length)
 const end=4+raw.readUInt32LE(),[kits,boxes]=JSON.parse(raw.subarray(4,end))
 const data=raw.subarray(end+288*288*4)
 for(const {kit,box} of record.sites){
  assert(!kits.some(r=>r[1]===kit[1]&&r[3]===kit[3]))
  assert(!boxes.some(r=>r[0]===box[0]&&r[1]===box[1]))
 }
 for(const solid of solids)assert.deepEqual(boxes.filter(r=>r[0]===solid[0]&&r[1]===solid[1]),[solid])
 assert.equal(data.length%72,0)
 const start=data.indexOf(p)
 assert(start>=0&&start%36===0&&start+p.length<=data.length/2)
 assert.equal(data.lastIndexOf(p),start)
 assert(c.equals(data.subarray(start+data.length/2,start+data.length/2+c.length)))
 assert(b.equals(read(base+'Resources/JunctionHomes.bytes')))
}
console.log(JSON.stringify({scope:sourceOnly?'source':'source and packaged assets',sha256:hash,bytes:b.length,homes:result},null,2))
