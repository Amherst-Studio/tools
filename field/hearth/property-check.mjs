// Read the active Unity resources. Preserve the dated Homeward and Pavement
// tests and compare each site with the same canonical corner decoder.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync as read,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
const {values:{before,after,report}}=parseArgs({options:{
 before:{type:'string'},after:{type:'string',default:'Unity/Assets'},report:{type:'string'}
}})
const {compare}=await import(pathToFileURL(resolve('scripts/pavement/property-check.mjs')))
const hash=v=>createHash('sha256').update(v).digest('hex')
const checked=(file,sha)=>{
 const raw=read(file)
 assert.equal(hash(raw),sha,'Review prior property reference '+file)
 return JSON.parse(raw)
}
const {records,result:gold}=checked('scripts/pavement/property-signatures.json','f38653c3458a2ec5bc95ef1d08c4fa8e36be977f187292357a2d778c4d4ce5f1')
const garage=checked('scripts/homeward/garage-signature.json','8283b1877dbf60e08a9445e2900609c59b1c5fc762ccc0a77804352ecfa2181c')
const fit=JSON.parse(read(new URL('./property-signature.json',import.meta.url)))
const id='117100_905895'
assert.equal(garage.id,id)
assert.equal(garage.boxes.length,2)
assert.deepEqual(garage.before,gold.packets[id].packed)
assert.equal(fit.id,id)
assert.deepEqual(fit.before,garage.after)
assert.equal(gold.packets[id].index,2)
assert.equal(records.length,9)
const expected=structuredClone(gold)
for(const {from,to} of garage.boxes){
 const boxes=expected.properties[id].colliders
 const i=boxes.findIndex(b=>b[0]===from[0])
 assert.deepEqual(boxes[i],from)
 boxes[i]=to
}
expected.resources.yard=garage.yard
expected.packets[id].packed=garage.after
const prior=structuredClone(expected)
expected.resources.yard=fit.yard
expected.resources.plant=fit.plant
expected.packets[id].packed=fit.after

function verify(root,target){
 const state=compare(records,root)
 const {resources,properties,packets}=state.result
 assert.deepEqual(resources,target.resources,root+' yard and planting masks')
 for(const key of Object.keys(target.packets)){
   const {index,packed}=target.packets[key]
   assert.deepEqual(packets[key],{index,packed},root+' mesh and appearance '+key)
   assert.deepEqual(properties[key],target.properties[key],root+' placement, colliders and deck '+key)
 }
 return state
}
const baseline=before&&verify(before,prior)
const {result,files}=verify(after,expected)
const resource=name=>read(join(after,'Resources',name))
const batch=JSON.parse(resource('LoopPlants.json'))
assert.equal(batch.plantings.length,144)
const moving=batch.plantings.splice(11,4)
assert.deepEqual(moving,fit.plantings)
assert.equal(hash(JSON.stringify(batch)),'054876002c9aac59cefec422662f3dc8940c2a23c6811a6d4162ad237117f7ce','Other landscaping or lot contacts changed')

// These face boundaries come from the signed Lookout packet. Check the
// exact ordered source bytes of both halves, including every shader value.
// The first face of the opposite bed is an unchanged triangle downstream
// of the revised path. The rear deck starts a constant-length suffix.
const mesh=resource('Cherry.bytes'),header=76,span=(mesh.length-header)/2
const faces=span/36
function range(first,last){
 assert(Number.isInteger(first)&&first>=0&&first<last&&last<=faces)
 const part=offset=>mesh.subarray(offset+36*first,offset+36*last)
 return hash(Buffer.concat([part(header),part(header+span)]))
}
// The only subassembly that can move in the house frame is the western
// downspout, which must clear the surveyed wall. Check the east one too.
assert.equal(range(27055,51231),'9053a92fe0c207e1ebd6b84e7bad8cf05fc18f53cd8d63b0da08157aeef3b8d4','175 house, garage and porch')
assert.equal(range(0,51231),'72e7c0ddad7e76ace39d10119138d70a4888a5b959855fda60a023b1fb99f931','Leading lots and house')
assert.equal(hash(mesh.subarray(header+span+36*51231,header+span+36*51273)),'5e8e799edc30ca3f5b51da18787584ddb5167e8fa3fe25871b7ea5c045d497fc','West pipe finish')
assert.equal(range(51273,51391),'212cb4f618ec314d916bdde82feece16fc487d8dc79394cec45a56b6fe96d0ab','West brackets and east gutter')
const marker=Buffer.from('00002544643b49c1004080c4000025447c4e49c17e4180c41cff2444713a49c1004080c4','hex')
const start=mesh.indexOf(marker)
assert(start>header&&start===mesh.lastIndexOf(marker))
const east=(start-header)/36,bank=east+4669,deck=faces-202400
assert(east>51391&&bank<deck)
assert.equal(range(east,bank),'a0e2f4a5bdba29329b5f1697b83e711c21068539d1a4e943dfc52e0b5de78eb2','Other front bed')
assert.equal(range(deck,deck+11328),'4ed04363b1e1cdf3ae6ded0b22a499cca16eeee54ff10c989d2533abdbc3171c','Rear deck, features and drive')
const grass=deck+11328
assert.equal(hash(mesh.subarray(header+span+grass*36,header+span+(grass+68)*36)),'6cda6eb7254d50d634a5c43f222662a2653becd8af6a2f68c2316a3a6a5c8d2e','17 grass clump material records')
assert.equal(range(grass+68,faces),'a80da9414321a057078a97f1acea8dc48c28f1fa1112a3c693759468f6b24422','Retained streets, drive and gardens')
assert.deepEqual(files.current,fit.files,'Serialized face order or packet runs')
if(report)writeFileSync(report,JSON.stringify({files:{current:files.current,baseline:baseline?.files.current},records,...result},null,2)+'\n')
console.log('Verified all nine Cherry Lane properties and island. Preserved 24,176 house, garage and porch faces and 140 other planting records. Packet 2:',fit.before.faces,'to',fit.after.faces,'faces.')
