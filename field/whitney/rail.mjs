import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const {railPaint,gates}=await import(pathToFileURL('scripts/rail-plan.mjs'))
const {harvardWalk}=await import(new URL('./paint.mjs',import.meta.url))
const folder=process.argv[2]??'Unity/Assets'
const previous='.source-versions/strong-release-01/Unity/Assets'
const text=fs.readFileSync('scripts/roads.mjs','utf8')
const start=text.indexOf('const plus=')
const source=text.slice(start,text.indexOf('// Mill Street',start))
const emit=new Function('fn','"use strict";\n'+source+'\nfn(graphic,stripe);return tiled')
function letters(){
 const record=gates.find(g=>g.road===473)
 assert(record&&record.code==='247855J'&&record.name==='North Whitney Street')
 const fn=(s,offset)=>[record.route.at(s,offset)]
 return emit((graphic,stripe)=>railPaint(473,fn,[[],[],[]],stripe))
}
function read(root){
 const data=JSON.parse(fs.readFileSync(root+'/Resources/RoadRules.json'))
 const page=new Map(data.index.map(([x,z,offset,bytes])=>[x+','+z,[offset,bytes]]))
 const pack=fs.openSync(root+'/StreamingAssets/Amherst/paint.bin','r')
 return {page:(key)=>{
   const [offset,n]=page.get(key)
   const bytes=Buffer.alloc(n)
   assert.equal(fs.readSync(pack,bytes,0,n,offset),n)
   return bytes
 },data}
}
const old=read(previous),candidate=read(folder)
const check=(set,flag)=>{
 let count=0
 for(const [key,records] of set){
   const b=Buffer.from(records)
   const a=old.page(key),c=candidate.page(key)
   if(flag)assert(a.indexOf(b)>=0&&a.indexOf(b)===a.lastIndexOf(b))
   else assert(a.indexOf(b)<0)
   assert(c.indexOf(b)>=0&&c.indexOf(b)===c.lastIndexOf(b))
   const sha=createHash('sha256').update(b).digest('hex')
   console.log(key,flag?'rail':'walk',b.length/13,sha)
   count+=b.length/13
 }
 return count
}
for(const i of [597,716,473,553])assert.deepEqual(old.data.profile[i],candidate.data.profile[i])
assert.equal(check(emit(harvardWalk),false),166)
const rr=check(letters(),true)
assert(rr>0)
