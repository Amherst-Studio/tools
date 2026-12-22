// Verify both 4591 signatures without writing either packet. Only the 231
// slate V words on the fitted shell can differ. Run at the project root.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync as read} from 'node:fs'
import {resolve} from 'node:path'
import {registerHooks} from 'node:module'
import {pathToFileURL} from 'node:url'

const [mode,trial,...rest]=process.argv.slice(2)
assert(!rest.length&&(!mode||(mode==='--study'&&trial)))
const old='.source-versions/bend-release-01'
const owner='scripts/field/bend/house.mjs'
const url=(root,name)=>pathToFileURL(resolve(root,name)).href
const sha=b=>createHash('sha256').update(b).digest('hex')
const before=read(resolve(old,owner)),after=read(resolve(trial||'.',owner))
assert.equal(sha(before),'83dd4ceb771ef9be950b9e2f2d3ba89bb938b74168d9c353250e4133f3339a27')
assert.equal(sha(after),'802824d6db17c18ad5439e3c8155520dfd87ba65a9f9e97f96badeb27be12f96')
const target=url('.',owner)
const hook=registerHooks({load(path,context,next){
 if(path===target)return {format:'module',shortCircuit:true,source:after.toString()}
 return next(path,context)
}})
const {Model}=await import(url(old,'src/models.js'))
const pkt=read(trial?resolve(trial,'finish/Cherry.bytes'):'Unity/Assets/Resources/Cherry.bytes')
assert.equal(sha(pkt),'9110369b74845f2a75c427f77a11b433cf2b12895f2bb8f2544f679a93cb5b9b')
assert.equal(pkt.length,76+314039*72)
const pos=76+174614*36,col=pos+314039*36
async function faces(path){
 const model=new Model()
 ;(await import(path)).home4591(model,true)
 const bytes=values=>Buffer.from(Float32Array.from(values).buffer)
 const p=bytes(model.pos),c=bytes(model.col)
 assert.equal(p.length,16120*36);assert.equal(c.length,p.length)
 assert(p.equals(pkt.subarray(pos,pos+p.length)))
 return c
}
try{
 const original=await faces(url(old,owner)),finished=await faces(target)
 assert(finished.equals(pkt.subarray(col,col+finished.length)))
 let n=0
 for(let i=0;i<finished.length;i+=12){
  assert.equal(original.readBigUInt64LE(i),finished.readBigUInt64LE(i))
  if(original.readUInt32LE(i+8)===finished.readUInt32LE(i+8))continue
  assert.equal(finished.readFloatLE(i),-10)
  assert(finished.readFloatLE(i+8)>=.03&&finished.readFloatLE(i+8)<=.90)
  pkt.writeUInt32LE(original.readUInt32LE(i+8),col+i+8)
  n++
 }
 assert.equal(n,231)
 assert.equal(sha(pkt),'dff0e78090f40c38704403cfc781fd39c9dfc5b487c143dd0c2a08fe8c86e6bc')
 if(trial)assert(pkt.equals(read(resolve(trial,'Unity/Assets/Resources/Cherry.bytes'))))
 console.log('4591 exact 231 roof V revisions. All 314,039 faces retain their positions, material slots, U values and every other word.')
}finally{hook.deregister()}
