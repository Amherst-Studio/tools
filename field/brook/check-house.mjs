// Run from the workspace with old and new Cherry.bytes and the matching LoopPackets.bytes.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {first,count,revise} from './house.mjs'

const [before,after,index]=process.argv.slice(2)
assert(before&&after&&index,'Pass the base Cherry.bytes, revised Cherry.bytes and LoopPackets.bytes')
const base=readFileSync(before),next=readFileSync(after),pack=readFileSync(index)
assert.equal(createHash('sha256').update(pack).digest('hex'),'53b54d915eea7ecb3a8056ac1c8becffa88877de6066f53c02c736bad16329e8')
assert(next.equals(revise(base)),'Mismatch with generator')
assert.equal(next.length,base.length)
assert.equal(next.readFloatLE(4+8*7),742.5)
assert.equal(pack.readUInt32LE(4),(next.length-76)/72)
let at=12
for(let i=0;i<7;i++)at+=4+8*pack.readUInt32LE(at)
assert.deepEqual([pack.readUInt32LE(at+4),pack.readUInt32LE(at+8)],[first,13400])
assert.equal(count,2738,'BendHouses and Stroll expect exactly this many faces before the drive')
const half=(base.length-76)/2,start=76+first*36,end=start+count*36
for(const [a,b] of [[0,start],[end,start+half],[end+half,next.length]])
 assert(next.subarray(a,b).equals(base.subarray(a,b)),'Changes beyond structure 4579')
for(const [a,b] of [[442,1084],[1460,1952]])
 assert(next.subarray(start+36*a,start+36*b).equals(base.subarray(start+36*a,start+36*b)),'Original roof or rear displaced')
const read=o=>[0,4,8].map(i=>next.readFloatLE(o+i))
let min=Infinity,slates=0,glass=0
for(let j=start;j<end;j+=36){
 const q=read(j),u=read(j+12).map((x,i)=>x-q[i]),v=read(j+24).map((x,i)=>x-q[i])
 const area2=Math.hypot(...[0,1,2].map(i=>u[i]*v[(i+1)%3]-u[(i+1)%3]*v[i]))
 assert(area2>1e-5,'Degenerate normal at face '+(j-start)/36)
 min=Math.min(min,area2)
 const material=next.readFloatLE(j+half)
 assert(material>=0||[-1,-8,-10].includes(material),'Unexpected surface')
 if(material===-10)slates++
 if(material===-8)glass++
 for(const k of [0,12,24]){
   const [x,y,z]=read(j+k)
   assert(Math.abs(x-742.5)<8&&Math.abs(z+1069.5)<12&&y>-24&&y<-8)
   assert(read(j+half+k).every(Number.isFinite))
 }
}
assert.equal(slates,18)
assert(glass>=30)
console.log({first,count,slates,glass,minCross:min,otherFacesUnchanged:(next.length-76)/72-count})
