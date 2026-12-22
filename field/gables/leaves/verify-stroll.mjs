// Rebuild every shared Stroll asset against signed controls. A shell-only
// trial has no world.bin, so identify that dependency explicitly.
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {leavesBytes} from './leaves.mjs'
const sha=b=>createHash('sha256').update(b).digest('hex')
const [trial,world]=process.argv.slice(2)
assert(trial,'Pass trial Resources folder and optional full candidate Resources with neighboring StreamingAssets')
const base='.source-versions/bend-release-01/Unity/Assets/Resources'
const module=name=>import(pathToFileURL(resolve('scripts/field/stroll',name+'.mjs')))
const {stoneBytes}=await module('stone'),{extrasBytes}=await module('extras'),{strollWalkBytes}=await module('walk')
assert.equal(sha(leavesBytes(trial)),'a601f762401336c22ee4933c1ae2c568c7f3c1db4be1a49b55118563229a530d')
function match(name,payload,hash){
 assert.equal(sha(payload),hash,name+' rebuilt')
 for(const folder of [base,...(world?[world]:[])]){
  assert.equal(sha(read(join(folder,name+'.bytes'))),hash,name+' stored')
 }
}
const stone=stoneBytes(trial)
match('StrollStone',stone,'9a82342e8096701908e99ae15f46e18e6cb36a85922b3297cce95823e6695d61')
match('StrollWalk',strollWalkBytes(world||base),'045681127ada8cbd350a3ca63ed0b9e1084c290c5b2ba0477fddc3a4d335bd2d')
console.log('Stone, 3064 Cherry faces, nine horizon cuts and both curb side returns exact. 4053 walk faces from',world||base)
// The archived SXR1 baker names the *old* global faces. Build that signed
// stream once, then prove its six complete input streams and local addresses
// bit-identical after the splice. No direct use of obsolete global numbers
// on the new packet, including when only the output check is requested.
const sxr=[
 // old global, trial global, count, packet, local post-porch, tag
 [163952,163952,158,7,2738,-2],
 [189922,213829,92,9,3164,0],
 [204386,228293,92,2,4828,0],
 [218866,242773,92,9,11583,0],
 [233346,257253,92,9,15684,0],
 [247826,271733,92,9,19832,0]
]
function locate(resources,col){
 const src=read(join(resources,'Cherry.bytes')),lch=read(join(resources,'LoopPackets.bytes'))
 let p=12
 const word=()=>{p+=4;return lch.readUInt32LE(p-4)}
 const rows=[]
 for(let packet=0;packet<10;packet++){
  const ranges=[]
  for(let j=word();j>0;j--){
   const start=word(),size=word()
   for(let k=start;k<start+size;k++)ranges.push(k)
  }
  rows.push(ranges.slice(packet===0?39923:packet===2?47641:0))
 }
 assert.equal(p,lch.length)
 const fields=(src.length-76)/2
 return sxr.map(v=>{
  const [,,n,id,local,tag]=v,first=v[col]
  for(let i=0;i<n;i++)assert.equal(rows[id][local+i],first+i)
  const offset=76+first*36,span=n*36
  const xyz=src.subarray(offset,offset+span),rgb=src.subarray(offset+fields,offset+fields+span)
  for(let i=0;i<span;i+=12){
   const x=rgb.readFloatLE(i);assert(tag===-2?x===-2:x>=0&&x<=1)
  }
  return sha(Buffer.concat([xyz,rgb]))
 })
}
assert.deepEqual(locate(trial,1),locate(base,0))
const visited=new Set()
const sx=extrasBytes(base,id=>visited.add(id))
for(const [first,,n]of sxr)for(let i=0;i<n;i++)assert(visited.has(first+i))
assert.equal(visited.size,618)
match('StrollExtras',sx,'a4b6124d241e029c25bb4ff6f8c827b716ed3adade4d706bf3b8727f420bf491')
console.log('SXR1, 1083 and all five grates exact, complete global → packet → local transfer proven.')
