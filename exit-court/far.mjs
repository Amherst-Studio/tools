// GroveRoof contains one reserved address and two independently culled
// meshes, in the same owner cells as their detailed equivalents.
import assert from 'node:assert/strict'
import {texturedBlock} from '../court/far.mjs'

export function groveRoofBytes(house,approach,record){
 const [x,y,z]=record.anchor
 assert.deepEqual([record.structure,x,y,z],[3515,141.8,12.897,-406.5])
 const primary=texturedBlock(house,x,z)
 // The second address isn't serialized. Its first world vertex chooses the
 // record key. The remaining surface channels stay byte-for-byte intact.
 const path=texturedBlock(approach,approach.pos[0],approach.pos[2])
 for(const [i,b] of [primary,path].entries()){
  assert.equal(b.readInt32LE(),1)
  assert.deepEqual([b.readInt32LE(12),b.readInt32LE(16)],[i,-3])
  assert.equal(b.readUInt32LE(20),b.length-24)
 }
 return Buffer.concat([primary,path.subarray(12)])
}
