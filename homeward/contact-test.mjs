import assert from 'node:assert/strict'
import {readFileSync as read,openSync,readSync,closeSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {fitCherryContacts} from './porch-contact.mjs'
import {planFor} from '../home-plan.mjs'

const expected=planFor(662,-1016,-2.851)
const rounded=JSON.parse(JSON.stringify(expected.boxes,(k,v)=>typeof v==='number'?Math.round(v*1000)/1000:v))
function readCell(root){
 const [s,n,size]=JSON.parse(read(root+'index.bin'))['4,-8']
 const fd=openSync(root+'world.bin','r'),packed=Buffer.alloc(n)
 try {assert.equal(readSync(fd,packed,0,n,s),n)} finally {closeSync(fd)}
 const data=inflateSync(packed)
 assert.equal(data.length,size)
 return JSON.parse(data.subarray(4,data.readUInt32LE()+4))
}
for(const [root,at] of [['native/data/',2],['Unity/Assets/StreamingAssets/Amherst/',6]]){
 const source=readCell(root),meta=structuredClone(source),refs=meta[1].slice()
 const count=fitCherryContacts(meta,planFor)
 if(root.startsWith('Unity/')){
   // 4571 retains one 9-corner wall ring and two entry rails in place
   // of two boxes. Retain the whole original twelve-contact 175 test below.
   assert.equal(source[1].length,33)
   assert.equal(source[1][0][5].length,18)
   for(const b of source[1].slice(1,3))assert(Math.abs(b[2]-.138)+Math.abs(b[3]-1.010)<.0001&&b[5].length===0)
   assert.equal(count,0,'stale player boxes')
 }
 assert.deepEqual(meta[1].slice(at,at+12),rounded)
 const changed=refs.flatMap((b,i)=>b===meta[1][i]?[]:[i])
 assert.deepEqual(changed,count?[at+1,at+6]:[])
 const reconstructed=structuredClone(source)
 for(const slot of [1,6])reconstructed[1][at+slot]=rounded[slot]
 assert.deepEqual(meta,reconstructed)
 const again=meta[1].slice()
 assert.equal(fitCherryContacts(meta,planFor),0)
 assert(meta[1].every((b,i)=>b===again[i]))
 const fresh=structuredClone(reconstructed)
 assert.equal(fitCherryContacts(fresh,planFor),0)
 assert.deepEqual(fresh,reconstructed)
 const old=structuredClone(source)
 old[1][at+1]=[668.56,-1011.043,8.15,8.32,-2.851,[]]
 old[1][at+6]=[667.935,-1017.33,2.29,3.37,-2.851,[]]
 const legacy=structuredClone(old)
 assert.equal(fitCherryContacts(legacy,planFor),2)
 assert.deepEqual(legacy,reconstructed)
 const tests=[
  m=>m[0].splice(m[0].findIndex(r=>r[0]===39),1),
  m=>m[1][at+1][0]+=.001,
  m=>m[1][at+6][4]+=.001,
  m=>m[1][at+1][5].push([0,1]),
  m=>m[1][at+1]=rounded[1],
  m=>m[1][at+6]=rounded[6],
  m=>m[1].push(rounded[1]),
  m=>m[1].push(m[1][at+6]),
  m=>m[1].push(m[1][at]),
  m=>m[1].splice(at+1,1),
  m=>m[1][at+9][0]+=.001,
  m=>m[1].splice(at+2,2,...m[1].slice(at+2,at+4).reverse())
 ]
 for(const alter of tests){
  const m=structuredClone(old)
  alter(m)
  const before=structuredClone(m)
  assert.throws(()=>fitCherryContacts(m,planFor),/Review 175/)
  assert.deepEqual(m,before)
 }
 console.log({root,boxCount:refs.length,changed,atomicRejections:tests.length,refreshedNoOp:true})
}
