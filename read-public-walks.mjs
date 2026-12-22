// Read independently of the writer. This matches the two duplicated
// half-metre rows and the bilinear sample positions used by GroundMix.
import {readFileSync as read} from 'node:fs'
import {inflateRawSync} from 'node:zlib'
import assert from 'node:assert/strict'
export function pages(root='Unity/Assets/StreamingAssets/Amherst'){
 const file=read(root+'/walks.bin')
 assert.equal(file.toString('ascii',0,4),'WKS1')
 const n=file.readUInt32LE(4),out=new Map()
 let pos=8+12*n
 for(let i=8;i<8+12*n;i+=12){
   const x=file.readInt16LE(i),z=file.readInt16LE(i+2)
   const at=file.readUInt32LE(i+4),len=file.readUInt32LE(i+8)
   assert.equal(at,pos);assert(len>0&&len<290*290*4+1024)
   const b=inflateRawSync(file.subarray(at,at+len))
   assert.equal(b.length,290*290*4)
   assert(!out.has(x+','+z))
   out.set(x+','+z,b)
   pos+=len
 }
 assert.equal(pos,file.length)
 function sample(x,z){
   let i=Math.floor(x/144),j=Math.floor(z/144)
   let u=2*(x-144*i)+.5,v=2*(z-144*j)+.5
   const a=Math.floor(u),b=Math.floor(v),k=(a+290*b)*4
   const data=out.get(i+','+j)
   if(!data)return [0,0]
   u-=a;v-=b
   const mix=h=>(1-v)*((1-u)*data[h]+u*data[h+4])+v*((1-u)*data[h+1160]+u*data[h+1164])
   return [mix(k+2),mix(k+3)]
 }
 return {tiles:out,sample}
}
