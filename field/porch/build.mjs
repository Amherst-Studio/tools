// Create only the 175 visual sidecar. Never touch Cherry or the world pack.
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {porchDistanceBytes} from './ground.mjs'
const file='Unity/Assets/Resources/PorchDistance.bytes'
const buffer=porchDistanceBytes()
if(process.argv.length===3&&process.argv[2]==='--create')
  writeFileSync(file,buffer,{flag:'wx'})
else assert.equal(process.argv.length,2)
assert(buffer.equals(readFileSync(file)),'175 sidecar differs from signed geometry')
console.log(file,buffer.length,createHash('sha256').update(buffer).digest('hex'))
