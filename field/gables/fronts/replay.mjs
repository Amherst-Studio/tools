import {readFileSync,writeFileSync}from'node:fs'
import {join,resolve}from'node:path'
import {pathToFileURL}from'node:url'
import assert from'node:assert/strict'
import {bendFrontsBytes}from'./fronts.mjs'
import {survey}from'./survey.mjs'
const resources=process.argv[2]||'Unity/Assets/Resources'
const baseline=process.argv[3]||'.source-versions/bend-release-01/Unity/Assets/Resources'
const {bendFrontsBytes:bfr1}=await import(pathToFileURL(resolve(baseline,'../../../scripts/field/bend/fronts.mjs')))
const history=readFileSync(join(baseline,'BendFronts.bytes'))
assert(history.equals(bfr1(baseline)),'BFR1 replay changed')
assert.deepEqual(survey(resources,baseline),JSON.parse(readFileSync(new URL('./private-gables.json',import.meta.url))))
const next=bendFrontsBytes(resources)
function rows(raw){
 let p=8
 const records=new Map()
 for(let i=0;i<raw.readInt32LE(4);i++){
   const a=p,key=Array.from({length:5},(_,j)=>raw.readInt32LE(a+4*j)).join()
   p+=20
   for(let j=0;j<10;j++)p+=4+raw.readInt32LE(p)
   assert(!records.has(key));records.set(key,raw.subarray(a,p))
 }
 return records
}
const prior=rows(history),after=rows(next)
let same=0
for(const [key,v]of after){
 const [,,hx,hz]=key.split(',').map(Number)
 if((hx===9||hx===10)&&hz===-16)continue
 assert(v.equals(prior.get(key)),key)
 same++
}
assert.equal(same,8)
if(process.argv[4])writeFileSync(process.argv[4],next,{flag:'wx'})
else assert(next.equals(readFileSync(join(resources,'BendFronts.bytes'))))
console.log({BFR1:prior.size,BFR2:after.size,unchangedRows:same,bytes:next.length})
