// Preflight both native streams without touching the signed game.
import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {groveRoofBytes} from '../far.mjs'
import {siteSolids3515} from './site.mjs'
import {property3515} from './roof.mjs'
import record from './packet.json' with {type:'json'}

import {groveModel as build} from '../install.mjs'

const base='.source-versions/court-drive-release-01/Unity/Assets/StreamingAssets/Amherst/'
const [off,n,size]=JSON.parse(readFileSync(base+'index.bin'))['0,-3']
const b=inflateSync(readFileSync(base+'world.bin').subarray(off,off+n))
assert.equal(b.length,size)
const [instances,boxes]=JSON.parse(b.subarray(4,b.readUInt32LE()+4))
const a=record.alignment
assert.deepEqual(instances[a.instanceIndex],a.instance)
assert.deepEqual(boxes[a.colliderIndex],a.collider)
const {collider}=property3515(record)
const rails=siteSolids3515(record)
assert.equal(rails.length,36)
assert.deepEqual(collider,a.proposedCollider)
const [near,adjacent]=build(true),[far,other]=build(false)
const bytes=groveRoofBytes(far,other,record)
assert.equal(bytes.length,36+8*(far.pos.length+other.pos.length))
assert.equal(bytes.readInt32LE(12),0)
assert.equal(bytes.readInt32LE(16),-3)
assert.equal(bytes.readUInt32LE(20),far.pos.length*8)
assert.deepEqual(other.pos,adjacent.pos)
assert.deepEqual(other.col,adjacent.col)
console.log(JSON.stringify({building:record.structure,owner:'0,-3',adjacent:'1,-3',near:near.pos.length/9,
 far:far.pos.length/9,approach:adjacent.pos.length/9,rails:rails.length,farBytes:bytes.length,
 scope:'Offline assembly only. No world data written.'},null,2))
