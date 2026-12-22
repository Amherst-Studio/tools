// Audit the whole RGB delta first, then retain the previous 4,7 page
// for the existing independent scenery controls against native/data.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {openSync,readSync,closeSync,readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {whitneyApron} from './apron.mjs'

const sha=b=>createHash('sha256').update(b).digest('hex')
export function checkWhitneyApron(packedGround){
 const folder='.source-versions/strong-release-01/Unity/Assets/StreamingAssets/Amherst/'
 const [at,n,len]=JSON.parse(readFileSync(folder+'index.bin'))['4,7']
 const bytes=Buffer.alloc(n),fd=openSync(folder+'world.bin')
 try{assert.equal(readSync(fd,bytes,0,n,at),n)}finally{closeSync(fd)}
 const chunk=inflateSync(bytes),p=4+chunk.readUInt32LE()
 assert.equal(chunk.length,len)
 assert.equal(chunk.length,p+288*288*4)
 const before=chunk.subarray(p)
 assert.equal(sha(before),'946cd6e98df271cd527eaa603882e4dcbd70841ff4191fe0cfe3e765f7d8da79')
 const expected=Buffer.from(before)
 whitneyApron('4,7',expected)
 assert.equal(sha(expected),'7e0155516b8dba3416292448207eeb4a106b091d54e4a8623ad1a2349f096e51')
 assert(expected.equals(packedGround),'North Whitney apron or public walk underlay mismatch')
 const x=[],z=[]
 let lawn=0,paved=0
 for(let k=0;k<before.length;k+=4){
   if(before.readUInt32LE(k)===expected.readUInt32LE(k))continue
   assert.equal(before[k+3],expected[k+3])
   x.push(576.25+(k/4%288)*.5)
   z.push(1008.25+Math.floor(k/1152)*.5)
   const [r,g,b]=expected.subarray(k,k+3)
   if(r===111&&g===139&&b===67)lawn++
   else if(r===89&&g===86&&b===101)paved++
   else assert.fail('Unexpected North Whitney ground material')
 }
 assert.deepEqual([x.length,lawn,paved,Math.min(...x),Math.max(...x),Math.min(...z),Math.max(...z)],
                  [1482,1126,356,578.25,620.75,1009.75,1094.25])
 whitneyApron('4,7',expected)
 assert(expected.equals(packedGround),'Repeated Whitney apron changed the field')
 return before
}
