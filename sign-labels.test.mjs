import assert from 'node:assert/strict'
import test from 'node:test'
import {addRoadSigns,validateRoadSigns} from './sign-labels.mjs'

test('append unique labels from both faces and report missing names in order',()=>{
    const names=new Set(['AMHERST','175','Main'])
    const row=(a,b)=>[0,0,0,0,0,0,a,b,'ignored']
    const labels=addRoadSigns(names,[row('Main','Echo'),row('Amity','Echo'),row('',null)])
    assert.deepEqual([...names],['AMHERST','175','Main','Amity','Echo'])
    assert.deepEqual(labels,['Amity','Echo','Main'])
    validateRoadSigns({Main:0,Amity:1,Echo:2},labels)
    assert.throws(()=>validateRoadSigns({Main:0},labels),/Missing street signs: Amity, Echo/)
})

test('capacity includes the appended labels',()=>{
    const names=new Set(Array.from({length:1023},(_,i)=>String(i)))
    addRoadSigns(names,[[0,0,0,0,0,0,'A','A']])
    assert.equal(names.size,1024)
    assert.throws(()=>addRoadSigns(names,[[0,0,0,0,0,0,'A','B']]),/1025 exceeds 1024/)
})
