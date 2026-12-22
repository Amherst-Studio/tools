// Replace one TOA09 building and its contacts. Both representations belong
// to the anchor cell, including the west deck beyond x=144.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {Model} from '../../src/models.js'
import {texturedBlock} from '../court/far.mjs'
import record from './3528/packet.json' with {type:'json'}
import {shell} from './3528/shell.mjs'
import {openings} from './3528/openings.mjs'
import {site3528,siteSolids3528} from './3528/site.mjs'
import {property3528} from './3528/roof.mjs'
import {sharedEast} from './shared-east.mjs'
import features from './context.json' with {type:'json'}
import {context,contextPlants,contextSolids} from './context.mjs'
import {parking} from './parking.mjs'
import {parkedEast} from './parked.mjs'

export function eastModel(detail){
 const m=new Model()
 shell(m,record,detail)
 openings(m.frame(),record,detail)
 site3528(m.frame(),record,detail)
 sharedEast(m.frame())
 context(m.frame(),features,detail)
 parking(m.frame(),detail)
 assert(m.pos.length%9===0&&m.pos.length===m.col.length&&m.pos.every(Number.isFinite)&&m.col.every(Number.isFinite))
 return m
}

export function installEast(meta){
 const a=record.alignment
 assert.deepEqual(meta[0][a.instanceIndex],a.instance)
 assert.deepEqual(meta[1][a.colliderIndex],a.collider)
 const [x,,z]=record.anchor
 assert.equal(meta[0].filter(t=>t[1]===x&&t[3]===z).length,1)
 meta[0].splice(a.instanceIndex,1)
 meta[1][a.colliderIndex]=property3528(record).collider
 meta[1].push(...siteSolids3528(record),...contextSolids(features))
 meta[0].push(...contextPlants(features),...parkedEast())
 const near=eastModel(true),far=eastModel(false)
 writeFileSync('Unity/Assets/Resources/EastRoof.bytes',texturedBlock(far,x,z))
 console.log('Village Park 3528 triangles near',near.pos.length/9,'distant',far.pos.length/9)
 return near
}
