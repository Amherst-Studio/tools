// Restore only after exact full-page verification. All original scenery
// checks still operate on the Whitney base, including all paint and roads.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {openSync,readSync,closeSync,readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {junctionApron} from './apron.mjs'

const sha=b=>createHash('sha256').update(b).digest('hex')
const pages={
 '3,10':['226d82687cc4d17986905a302e71e9bf4924865a228ee4b568943e2fe98e80c5','73407940e8d4b9049b429460c2111df344732d237e9b65dd34964af69339f33a',1200],
 '3,11':['bdcd17164a2b4c995926070fbb6f782af5d273e1b16b381dc8e7eaadc636611d','f32492b899d46f30ce3107e1554c9e3e9215f72d3b6433f9fa7a885ad3350816',731]
}
export function checkJunctionApron(key,packedGround){
 const [oldSHA,newSHA,samples]=pages[key]
 const folder='.source-versions/whitney-release-01/Unity/Assets/StreamingAssets/Amherst/'
 const [at,n,len]=JSON.parse(readFileSync(folder+'index.bin'))[key]
 const bytes=Buffer.alloc(n),fd=openSync(folder+'world.bin')
 try{assert.equal(readSync(fd,bytes,0,n,at),n)}finally{closeSync(fd)}
 const chunk=inflateSync(bytes),p=4+chunk.readUInt32LE()
 assert.equal(chunk.length,len)
 const before=chunk.subarray(p,p+288*288*4)
 assert.equal(sha(before),oldSHA)
 const expected=Buffer.from(before)
 junctionApron(key,expected)
 assert.equal(sha(expected),newSHA)
 assert(expected.equals(packedGround),'Main and Whitney public walk underlay mismatch')
 let count=0
 for(let k=0;k<before.length;k+=4){
   if(before.readUInt32LE(k)===expected.readUInt32LE(k))continue
   count++
   assert.equal(before[k+3],expected[k+3])
   assert(before[k]>146&&before[k+1]>146&&before[k+2]>67)
 }
 assert.equal(count,samples)
 junctionApron(key,expected)
 assert(expected.equals(packedGround),'Repeated pavement stamp drift')
 return before
}
