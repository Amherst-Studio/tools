import assert from 'node:assert/strict'
import features from '../../src/court/features.json' with {type:'json'}
import {farGarden} from './far-garden.mjs'
import {garden,gardenSolids} from './garden.mjs'
import {Model} from '../../src/models.js'
import sections from '../../src/court/sections.json' with {type:'json'}
import contact from '../../src/court/site-contact.json' with {type:'json'}
import {property3531} from './roof.mjs'
import {shell} from './shell.mjs'
import {openings} from './openings.mjs'
import {site,siteSolids} from './site.mjs'
import {sharedPath} from './shared-path.mjs'
import {writeCourtRoof} from './far.mjs'

export function installCourt(meta){
 const record=sections[0]
 assert.deepEqual(meta[0][0],contact.frozenInstance)
 assert.deepEqual(meta[1][0],contact.frozenCollider)
 meta[0].shift()
 meta[1][0]=property3531(record).collider
 meta[1].push(...siteSolids(record,contact),...gardenSolids(features))
 const m=new Model()
 shell(m,record,true)
 m.frame()
 openings(m,record,true)
 m.frame()
 site(m,record,contact,true)
 m.frame()
 sharedPath(m)
 garden(m,features)
 assert(m.pos.length===m.col.length&&m.pos.length%9===0&&m.pos.every(Number.isFinite)&&m.col.every(Number.isFinite))
 const far=writeCourtRoof(record,contact,shell,openings,(model,...args)=>{
   site(model,...args)
   sharedPath(model)
   farGarden(model,features)
 })
 console.log('Village Park 3531 triangles near',m.pos.length/9,'distant',far)
 return m
}
