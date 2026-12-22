// Keep the canonical survey and its triangle stream intact. Each render
// packet references contiguous ranges of faces, with the matching colors.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const folder='Unity/Assets/Resources/'
const src=readFileSync(folder+'Cherry.bytes')
const n=src.readUInt32LE(),header=4+8*n,faces=(src.length-header)/72
assert.equal(n,9)
assert(Number.isInteger(faces)&&faces>190000)
const anchors=Array.from({length:n},(_,i)=>[src.readFloatLE(4+8*i),src.readFloatLE(8+8*i)])
anchors.push([681.45,-1073.5])
const packets=anchors.map(()=>[])
for(let f=0;f<faces;f++){
  const at=header+36*f,mean=k=>(src.readFloatLE(at+k)+src.readFloatLE(at+k+12)+src.readFloatLE(at+k+24))/3
  const x=mean(0),z=mean(8)
  let id=-1,min=Infinity
  for(let [i,[a,b]]of anchors.entries()){
     const gap=(x-a)**2+(z-b)**2
     if(gap<min){min=gap;id=i}
  }
  const runs=packets[id],last=runs.at(-1)
  if(last&&last[0]+last[1]===f)last[1]++
  else runs.push([f,1])
}
const words=[0x3148434c,faces,packets.length]
for(let part of packets){
 assert(part.length>0)
 words.push(part.length)
 for(let pair of part)words.push(...pair)
}
const out=Buffer.alloc(4*words.length)
words.forEach((v,i)=>out.writeUInt32LE(v,4*i))
const file=folder+'LoopPackets.bytes'
if(process.argv.includes('--verify'))assert.deepEqual(out,readFileSync(file))
else writeFileSync(file,out)
// Check coverage and spatial separation on the packet file the game reads.
const disk=readFileSync(file),seen=new Uint8Array(faces)
let cursor=12,parts=0
const read=()=>{cursor+=4;return disk.readUInt32LE(cursor-4)}
for(const [x,z]of anchors){
 let runs=read(),size=0
 while(runs--){
    const start=read(),length=read()
    assert(length>0&&start+length<=faces)
    for(let i=start;i<start+length;i++){
       assert(!seen[i]++)
       for(let p=header+36*i;p<header+36*i+36;p+=12)
         assert(Math.hypot(src.readFloatLE(p)-x,src.readFloatLE(p+8)-z)<44,'outlying vertex '+[x,z])
    }
    size+=length
 }
 assert(size>0&&size<faces/2)
 parts++
}
assert.equal(cursor,disk.length)
assert(seen.every(i=>i===1))
console.log(parts,'Cherry Lane packets,',faces,'faces covered exactly once,',out.length,'bytes')
