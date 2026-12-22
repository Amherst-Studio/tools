import {registerHooks} from 'node:module'
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {pathToFileURL as uri} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Model} from '../../../../src/models.js'
const [root,destination]=process.argv.slice(2)
assert(root&&destination)
const revised=read(resolve(root,'scripts/field/bend/house.mjs'),'utf8')
assert.equal(createHash('sha256').update(revised).digest('hex'),'802824d6db17c18ad5439e3c8155520dfd87ba65a9f9e97f96badeb27be12f96')
const target=uri(resolve('scripts/field/bend/house.mjs')).href
const hook=registerHooks({load(url,c,next){if(url===target)return {format:'module',shortCircuit:true,source:revised};return next(url,c)}})
const {home4591}=await import(target)
const {sash}=await import('../../bend/sash.mjs')
const {approach4591}=await import('../../bend/entry.mjs')
const sha=buffer=>createHash('sha256').update(buffer).digest('hex')
const buf=values=>Buffer.from(Float32Array.from(values).buffer)
const packet=read(resolve(root,'Unity/Assets/Resources/Cherry.bytes'))
const start=174614,base=76+start*36,colors=base+(packet.length-76)/2
assert.equal(sha(packet),'dff0e78090f40c38704403cfc781fd39c9dfc5b487c143dd0c2a08fe8c86e6bc')
for(const d of [true,false]){
 const m=new Model()
 home4591(m,d);sash(m,d);approach4591(m,d)
 const p=buf(m.pos),c=buf(m.col)
 console.log(d?'near':'far',p.length/36,sha(Buffer.concat([p,c])))
 if(d){
   assert(packet.subarray(base,base+p.length).equals(p))
   let count=0
   for(let i=0;i<c.length;i+=12){
     assert(packet.subarray(colors+i,colors+i+8).equals(c.subarray(i,i+8)))
     const V0=packet.readFloatLE(colors+i+8),V1=c.readFloatLE(i+8)
     if(V0!==V1){
       assert(c.readFloatLE(i)===-10&&V1>=.03&&V1<=.9)
       packet.writeFloatLE(V1,colors+i+8);count++
     }
   }
   assert.equal(count,231)
   console.log('Cherry.bytes',count,'Float32s changed',sha(packet))
 }
}
hook.deregister()
assert.equal(sha(packet),'9110369b74845f2a75c427f77a11b433cf2b12895f2bb8f2544f679a93cb5b9b')
write(destination,packet,{flag:'wx'})
assert(packet.equals(read(destination)))
