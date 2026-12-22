// Gables prep. Rebase the signed Bend leaf addresses after one property
// splice. Every other blade range, output owner, vertex and color must match.
import assert from 'node:assert/strict'
import {readFileSync as read,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
const sha=x=>createHash('sha256').update(x).digest('hex')
const base='.source-versions/bend-release-01/Unity/Assets/Resources'
const start=174614,oldEnd=186078,newEnd=209985,delta=newEnd-oldEnd
function signed(folder,name,hash){
 const b=read(join(folder,name+'.bytes'))
 assert.equal(sha(b),hash,name+' signature')
 return b
}
export function leavesBytes(resources){
 const before=signed(base,'Cherry','e0f6da1d27eced124e85efc3f2827f65508f439e0a35423ea21cba1475643796')
 const after=signed(resources,'Cherry','dff0e78090f40c38704403cfc781fd39c9dfc5b487c143dd0c2a08fe8c86e6bc')
 assert.equal(after.length-before.length,delta*72)
 assert(before.subarray(0,76).equals(after.subarray(0,76)))
 const oldSize=(before.length-76)/72
 for(const field of [0,1]){
  const a=76+36*field*oldSize,b=76+36*field*(oldSize+delta)
  assert(before.subarray(a,a+36*start).equals(after.subarray(b,b+36*start)))
  assert(before.subarray(a+36*oldEnd,a+36*oldSize).equals(after.subarray(b+36*newEnd,b+36*(oldSize+delta))))
 }
 const old=signed(base,'LoopPackets','f21aa333cb2a3c14f1882ebffb00d4bf33de1a90b30221d5771d475b753e8e76')
 const index=signed(resources,'LoopPackets','53b54d915eea7ecb3a8056ac1c8becffa88877de6066f53c02c736bad16329e8')
 const expected=Buffer.from(old)
 expected.writeUInt32LE(oldSize+delta,4)
 let ptr=12,changed=0
 for(let k=0;k<10;k++){
  const n=old.readUInt32LE(ptr);ptr+=4
  for(let r=0;r<n;r++,ptr+=8){
   const first=old.readUInt32LE(ptr),size=old.readUInt32LE(ptr+4)
   if(k===8&&r===0){
    assert.deepEqual([first,size],[start,oldEnd-start])
    expected.writeUInt32LE(size+delta,ptr+4);changed++
   }else if(first>=oldEnd)expected.writeUInt32LE(first+delta,ptr)
   else assert(first+size<=start)
  }
 }
 assert.equal(ptr,old.length);assert.equal(changed,1)
 assert(expected.equals(index),'packet reassignment outside 4591')
 const out=signed(base,'BendLeaves','055423ed4e3d10438c8a3e2afb60bd7ccdf74de82b9c6d44aa5b29952c79d99e')
 assert.equal(out.toString('ascii',0,4),'BDL1')
 assert.equal(out.readUInt32LE(4),before.length)
 out.writeUInt32LE(after.length,4)
 ptr=16+8*out.readUInt32LE(8)
 let count=0,total=0
 for(let k=0;k<10;k++){
  const n=out.readUInt32LE(ptr);ptr+=4
  for(let i=0;i<n;i++,ptr+=8)if(k===8){
   const first=out.readUInt16LE(ptr),size=out.readUInt16LE(ptr+2)
   assert(first>=oldEnd-start&&first+delta+size<=39839)
   out.writeUInt16LE(first+delta,ptr)
   count++;total+=size
  }
 }
 assert.deepEqual([ptr,count,total],[out.length,75,2478])
 return out
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [resources,output,mode]=process.argv.slice(2)
 assert(resources&&output,'Pass trial resource folder, BDL1 file and optional --create')
 const b=leavesBytes(resources)
 if(mode==='--create')writeFileSync(output,b,{flag:'wx'})
 assert(read(output).equals(b),'Unexpected BDL1 content')
 console.log('Gables BDL1: 75 relocated runs, 2478 faces',b.length,'bytes',sha(b))
}
