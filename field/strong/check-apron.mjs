// Prove the complete fitted ground before checking the earlier road edits.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {openSync,readSync,closeSync,readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {strongApron} from './apron.mjs'
const sha=b=>createHash('sha256').update(b).digest('hex')
export function controlColors(ground){
 const folder='.source-versions/westgate-release-01/Unity/Assets/StreamingAssets/Amherst/'
 const [at,n,len]=JSON.parse(readFileSync(folder+'index.bin'))['0,1']
 const bytes=Buffer.alloc(n),fd=openSync(folder+'world.bin')
 try{assert.equal(readSync(fd,bytes,0,n,at),n)}finally{closeSync(fd)}
 const chunk=inflateSync(bytes),p=4+chunk.readUInt32LE()
 assert.equal(chunk.length,len)
 const before=Buffer.from(chunk.subarray(p,p+288*288*4))
 assert.equal(sha(before),'bc04b48f30b3c482330e56fe80455a64660774ecfb6d046b4fbf91f9cccf4309')
 const expected=Buffer.from(before),xs=[],zs=[]
 strongApron('0,1',expected)
 assert.equal(sha(expected),'cea8de472511b2c959232eb68b0e9ed2a5332d628fbee28de6b32847e7ca08a2')
 assert(expected.equals(ground),'Strong ground does not match curb returns')
 for(let k=0;k<expected.length;k+=4){
   if(before.readUInt32LE(k)===expected.readUInt32LE(k))continue
   assert.equal(before[k+3],expected[k+3])
   xs.push(k/4%288);zs.push(Math.floor(k/1152))
 }
 assert.deepEqual([xs.length,Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)],[157,72,120,109,156])
 strongApron('0,1',expected)
 assert(expected.equals(ground),'Strong ground must be stable on repeated bakes')
 return before
}
