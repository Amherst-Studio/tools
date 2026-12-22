// One unique source model. Keep the roof on its anchor and the connecting
// walk on the terrain cell where it ends. Never split the building by LOD.
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Model} from '../../src/models.js'
import {greenEdge} from '../curb-margins.mjs'
import {groveLawn} from './lawn.mjs'
import {groveRoofBytes} from './far.mjs'
import {walk1703} from '../next-court/walk-1703.mjs'
import {shell} from './3515/shell.mjs'
import {openings} from './3515/openings.mjs'
import {site3515,siteSolids3515} from './3515/site.mjs'
import {property3515} from './3515/roof.mjs'
import record from './3515/packet.json' with {type:'json'}

export function groveModel(detail){
 const house=new Model(),publicSide=new Model()
 shell(house,record,detail)
 openings(house.frame(),record,detail)
 // The 1714 approach reaches x=151.036. The floor query across the
 // owner boundary reaches 151. Carry the complete apron on its own side.
 site3515(house.frame(),record,detail,publicSide)
 walk1703(publicSide.frame())
 for(const m of [house,publicSide]){
  assert(m.pos.length>0&&m.pos.length%9===0&&m.col.length===m.pos.length)
  assert(m.pos.every(Number.isFinite)&&m.col.every(Number.isFinite))
 }
 return [house,publicSide]
}

export function groveInstaller(){
 const [near,walk]=groveModel(true),[far,other]=groveModel(false)
 assert.deepEqual(walk.pos,other.pos)
 assert.deepEqual(walk.col,other.col)
 const seen=new Set()
 return {
  install(key,meta){
   assert(!seen.has(key),'Duplicate Grove tile')
   seen.add(key)
   if(key==='1,-3')return walk
   assert.equal(key,'0,-3')
   const a=record.alignment,[x,,z]=record.anchor
   assert.deepEqual(meta[0][a.instanceIndex],a.instance)
   assert.deepEqual(meta[1][a.colliderIndex],a.collider)
   assert.equal(meta[0].filter(t=>t[1]===x&&t[3]===z).length,1)
   const {collider}=property3515(record),rails=siteSolids3515(record)
   assert.deepEqual(collider,a.proposedCollider)
   assert.equal(rails.length,36)
   meta[0].splice(a.instanceIndex,1)
   meta[1][a.colliderIndex]=collider
   meta[1].push(...rails)
   return near
  },
  finish(){
   assert.deepEqual(seen,new Set(['0,-3','1,-3']))
   groveLawn(record,greenEdge)
   writeFileSync('Unity/Assets/Resources/GroveRoof.bytes',groveRoofBytes(far,other,record))
   console.log('Village Park 3515 triangles',near.pos.length/9,'distant',far.pos.length/9,'walk',walk.pos.length/9)
  }
 }
}
