// The runtime places these houses from world.bin. A compact copy of the
// same placements lets them keep their shape after that block is unloaded.
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'

const root='Unity/Assets/StreamingAssets/Amherst/',out='Unity/Assets/Resources/'
const index=JSON.parse(read(root+'index.bin')),world=read(root+'world.bin')
const sills=read(root+'sills.bin'),elev=new Map(),list=[],counts={},blocks=new Map()
const address=(x,z)=>[Math.round(x*10),Math.round(z*10)].join()
for(let i=8+sills.readUInt32LE(4);i<sills.length;i+=28){
 const key=[sills.readInt32LE(i),sills.readInt32LE(i+4)].join()
 elev.set(key,sills.readFloatLE(i+8))
}
const mismatch=[],nonUnit=[],ids=new Set()
for(const [k,[start,size]] of Object.entries(index)){
 const raw=inflateSync(world.subarray(start,start+size))
 const [placements]=JSON.parse(raw.subarray(4,4+raw.readUInt32LE()))
 for(const [id,x,y,z,a,w,h,d] of placements){
   if(!(id>=24&&id<38||id>=50&&id<64))continue
   const key=address(x,z)
   if(!elev.has(key))throw Error('Missing sill for '+key)
   assert(!ids.has(key));ids.add(key)
   const cell=[Math.floor(Math.fround(x)/144),Math.floor(Math.fround(z)/144)].join()
   if(k!==cell)mismatch.push([k,x,z,cell])
   if(h!==1)nonUnit.push([id,h])
   counts[id]=(counts[id]??0)+1
   list.push(id,x,z,a,w,h,d)
   const group=blocks.get(k)??[]
   group.push([id,x,z]);blocks.set(k,group)
 }
}
assert.equal(ids.size,elev.size)
const dir='output/houseline-study/'
mkdirSync(dir,{recursive:true})
const summary={sites:ids.size,blocks:blocks.size,byVariant:counts,nonUnit:nonUnit.length,cellMismatch:mismatch.length,
  densest:[...blocks].map(([k,g])=>[k,g.length]).sort((a,b)=>b[1]-a[1]).slice(0,20)}
console.log(JSON.stringify(summary),mismatch.slice(0,2),nonUnit.slice(0,2))
write(dir+'sites.json',JSON.stringify(summary,null,2)+'\n')
assert.equal(mismatch.length,0)
const hdr=Buffer.alloc(8);hdr.write('HSE1');hdr.writeUInt32LE(ids.size,4)
write(out+'HomeSites.bytes',Buffer.concat([hdr,Buffer.from(Float32Array.from(list).buffer)]))
