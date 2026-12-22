// Standalone test for the next court. No world files written.
import {Model} from '../../../src/models.js'
import {shell} from './shell.mjs'
import {openings} from './openings.mjs'
import {site3528,siteSolids3528} from './site.mjs'
import {property3528} from './roof.mjs'
import record from './packet.json' with {type:'json'}
import assert from 'node:assert/strict'
const fixed=new Model()
property3528(record).appendRoof(fixed)
for(const detail of [true,false]){
  const m=new Model()
  shell(m,record,detail)
  assert.deepEqual(m.pos.slice(0,fixed.pos.length),fixed.pos)
  m.frame()
  openings(m,record,detail)
  m.frame()
  site3528(m,record,detail)
  assert.equal(m.pos.length,m.col.length)
  assert(m.pos.every(Number.isFinite)&&m.col.every(Number.isFinite))
  assert.equal(siteSolids3528(record).length,36)
  console.log({detail,triangles:m.pos.length/9,railContacts:36})
}
