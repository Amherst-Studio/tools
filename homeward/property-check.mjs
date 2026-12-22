// Reuse the release decoder. The dated Pavement tests and goldens stay intact.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {compare} from '../../scripts/pavement/property-check.mjs'

const {values:{before,after,report}}=parseArgs({options:{
 before:{type:'string'},after:{type:'string',default:'Unity/Assets'},report:{type:'string'}
}})
const json=f=>JSON.parse(readFileSync(f,'utf8'))
const {records,result:gold}=json('scripts/pavement/property-signatures.json')
const fit=json(new URL('./garage-signature.json',import.meta.url))
const key='117100_905895'
assert.equal(fit.id,key)
assert.equal(fit.boxes.length,2)
assert.deepEqual(fit.before, gold.packets[key].packed,'Pavement identity for 175 Cherry Lane')
const target=structuredClone(gold)
for(const {from,to} of fit.boxes){
 const boxes=target.properties[key].colliders
 const i=boxes.findIndex(b=>b[0]===from[0])
 assert.deepEqual(boxes[i],from,'Pavement garage and connector')
 boxes[i]=to
}
target.resources.yard=fit.yard
target.packets[key].packed=fit.after
function verify(root,expected){
 const state=compare(records,root)
 const {resources,properties,packets}=state.result
 assert.deepEqual(resources,expected.resources,root+' yard and planting masks')
 for(const id of Object.keys(expected.packets)){
   const {index,packed}=expected.packets[id]
   assert.deepEqual(packets[id],{index,packed},root+' mesh and appearance '+id)
   assert.deepEqual(properties[id],expected.properties[id],root+' placement, colliders and deck '+id)
 }
 return state
}
const baseline=before&&verify(before,gold)
const {result,files}=verify(after,target)
if(report)writeFileSync(report,JSON.stringify({files:{current:files.current,baseline:baseline?.files.current},records,...result},null,2)+'\n')
console.log('Verified',records.length,'Cherry Lane properties and island. 175 packet',fit.before.faces,'to',fit.after.faces,
 'faces,',fit.boxes.length,'revised colliders. Frozen assets checked:',!!baseline)
