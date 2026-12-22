// Hash the complete prefilter candidates, their actual border triangles
// and the same next draw from a fresh process as the Eastbank control.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Model} from '../../../src/models.js'
import {loopSites,driveGap} from '../../loop-sites.mjs'
import {border} from '../../door-yard.mjs'
import {bendHedge,garden4591} from './hedge.mjs'
// Node 22 and 26 can differ before float packing. Pin the exact
// shipped Float32 stream for geometry and the full seed values for RNG.
const packed=(...v)=>createHash('sha256').update(Buffer.from(Float32Array.from(v.flat()).buffer)).digest('hex')
const digest=(...v)=>createHash('sha256').update(JSON.stringify(v)).digest('hex')
const h=loopSites.get('723.7,-1126.1'),d=h.drive.surface
const seed=garden4591(h)
const m=new Model(),b=[],calls=[]
bendHedge(m,seed,b,{border:(m,h,u,v,j)=>{calls.push([u,v,j]);border(m,h,u,v,j)}})
assert.equal(b.length,8)
assert.equal(digest(b),'a9fb47787b197d71bebf36e184e0e0f61919657126868cd052140839ced793c8')
assert.equal(packed(m.pos,m.col),'8a0ea75237ac40329d14fbef3cdf7496851785440a16d39141dc457146d5f9cb')
const after=new Model()
border(after,seed,...calls.at(-2))
assert.equal(packed(after.pos,after.col),'b241fe5d7362dcfb43dd58871ef011b1b62cce20e45287bba50e8fe4466a6b78')
const placed=b.filter(([,x,,z])=>driveGap(d,x,z)>.20&&driveGap(d.walk,x,z)>.32)
assert.deepEqual(placed,b.slice(2))
const clearance=a=>Math.min(...placed.map(([,x,,z])=>driveGap(a,x,z)))
assert(clearance(d)>1.249&&clearance(d.walk)>.62)
console.log({borders:m.pos.length/9,next:after.pos.length/9,raw:b.length,visible:placed.length,
 drive:clearance(d),path:clearance(d.walk)})
