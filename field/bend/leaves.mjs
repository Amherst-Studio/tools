// Index the original eight-face Cherry blades. No new vertices, materials,
// terrain heights or random samples. Only source and destination addresses.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const digest=b=>createHash('sha256').update(b).digest('hex')
export function leavesBytes(resources='Unity/Assets/Resources'){
 const src=readFileSync(join(resources,'Cherry.bytes'))
 const pkt=readFileSync(join(resources,'LoopPackets.bytes'))
 assert.equal(digest(src),'e0f6da1d27eced124e85efc3f2827f65508f439e0a35423ea21cba1475643796')
 assert.equal(digest(pkt),'f21aa333cb2a3c14f1882ebffb00d4bf33de1a90b30221d5771d475b753e8e76')
 const header=4+8*src.readUInt32LE(),faces=(src.length-header)/72
 assert.equal(pkt.toString('ascii',0,4),'LCH1')
 assert.equal(pkt.readUInt32LE(4),faces)
 assert.equal(pkt.readUInt32LE(8),10)
 const xyz=new Float32Array(src.buffer,src.byteOffset+header,9*faces)
 const rgb=new Float32Array(src.buffer,src.byteOffset+header+faces*36,9*faces)
 const owner=new Int8Array(faces).fill(-1),local=new Int32Array(faces)
 let cursor=12
 const word=()=>{cursor+=4;return pkt.readUInt32LE(cursor-4)}
 for(let i=0;i<10;i++){
   // SplitEast and SplitPorch move the house portions before leaf transfer.
   let start=i===0?-39923:i===2?-47641:0
   for(let k=word();k>0;k--){
     const first=word(),end=first+word()
     for(let j=first;j<end;j++){
       assert.equal(owner[j],-1)
       owner[j]=i;local[j]=start++
     }
   }
 }
 assert.equal(cursor,pkt.length)
 const boxes=new Map(),runs=Array.from({length:10},()=>[])
 let count=0,split=0,seam=0
 for(let a=0;a<=faces-8;a++){
   const at=9*a
   const same=(u,v)=>[0,1,2].every(k=>xyz[at+3*u+k]===xyz[at+3*v+k])
   if(!same(0,3)||!same(0,23)||!same(1,5)||!same(2,14)||!same(9,21))continue
   for(let i=0;i<72;i++)assert.equal(rgb[at+i],rgb[at+i%3])
   const root=k=>(1.24*xyz[at+27+k]+.77*xyz[at+6+k])/2.01
   let mask=0
   for(let i=0;i<72;i+=3){
     const cell=Math.floor(xyz[at+i]/144)
     assert((cell===4||cell===5)&&Math.floor(xyz[at+i+2]/144)===-8)
     mask|=1<<(cell-3)
   }
   // A blade straddling two ground owners must be withheld if either side
   // is absent. Group the complete blade before looking up individual faces.
   const key=[Math.floor(root(0)/24),Math.floor(root(2)/24),mask].join()
   if(!boxes.has(key))boxes.set(key,{mask,id:boxes.size,n:0})
   const box=boxes.get(key)
   if(mask===6)seam++
   if(owner.subarray(a,a+8).some(i=>i!==owner[a]))split++
   for(let j=a;j<a+8;j++){
     const row=runs[owner[j]],last=row.at(-1)
     const offset=local[j]
     assert(offset>=0&&offset<65536)
     if(last&&last[0]+last[1]===offset&&last[2]===box.id&&last[3]+last[1]===box.n)last[1]++
     else row.push([offset,1,box.id,box.n])
     box.n++
   }
   count++
   a+=7
 }
 assert.deepEqual([count,split,seam],[7410,28,18])
 const words=[0x314c4442,src.length,boxes.size,8*count]
 for(const b of boxes.values()){
   assert(b.n>0&&b.n%8===0&&b.n*3<65536)
   words.push(b.mask,b.n)
 }
 const data=[Buffer.from(Uint32Array.from(words).buffer)]
 for(const row of runs){
   data.push(Buffer.from(Uint32Array.of(row.length).buffer),Buffer.from(Uint16Array.from(row.flat()).buffer))
 }
 return Buffer.concat(data)
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const out=process.argv[3]||'Unity/Assets/Resources/BendLeaves.bytes'
 const b=leavesBytes()
 if(process.argv[2]==='--create')writeFileSync(out,b,{flag:'wx'})
 assert(readFileSync(out).equals(b),'BendLeaves differs')
 console.log(out,b.length,'bytes',b.readUInt32LE(8),'groups',digest(b))
}
