// From the workspace root: node scripts/check-porch-10484.mjs
// Uses the same survey and AMHERST_GRADE_INPUT as architecture.mjs.
import assert from 'node:assert/strict'
import {Model} from '../src/models.js'
import {homeAt} from './house-sites.mjs'
import {houseMesh} from './hillside.mjs'
import {frontBeds,overheadBay} from './gable-gardens.mjs'
import {hasPorch} from './porch-10484.mjs'

const matching=[...homeAt.values()].filter(hasPorch)
assert.equal(matching.length,1)
const [h]=matching
assert.equal(h,homeAt.get('-118.8,578.4'))
assert.throws(()=>hasPorch({...h,parts:h.parts.slice(0,3)}))
const measured=structuredClone(h.parts)
assert.deepEqual(h.rects,measured.slice(0,3).map(([a,b,c,d])=>
 [...h.world((a+c)/2,(b+d)/2),c-a,d-b,h.yaw,[]]))

const m=new Model(),front=houseMesh(m,h,[],null,overheadBay)
frontBeds(m,h,front)
assert.deepEqual(h.parts,measured)
assert.equal(front.entry.u,measured[0][5])
assert.equal(front.entry.d+front.entry.depth,measured[3][3])
assert.equal(m.pos.length,m.col.length)
assert.ok(m.col.every(Number.isFinite))
assert.ok(m.pos.length<6500*9,'Review near mesh budget')
const vertices=[]
for(let i=0;i<m.pos.length;i+=9){
 const [a,b,c]=[0,3,6].map(j=>{
   const [x,y,z]=m.pos.slice(i+j,i+j+3).map(Math.fround)
   const [u,v]=h.local(x,z)
   vertices.push([u,y-h.base,v,m.col[i+j]])
   return [x,y,z]
 })
 const u=b.map((x,k)=>x-a[k]),v=c.map((x,k)=>x-a[k])
 const cross=[0,1,2].map(k=>u[k]*v[(k+1)%3]-v[k]*u[(k+1)%3])
 assert.ok(Math.hypot(...cross)>.00001,'Invalid packed triangle at '+i/9)
}
for(const [,,, ,axis,mid,peak] of measured.slice(0,2))
 assert.ok(vertices.some(([u,y,v,slot])=>slot===-1&&Math.abs(y-peak)<.001&&Math.abs((axis?u:v)-mid)<.001))
assert.ok(vertices.some(([u,y,v])=>Math.abs(u-front.entry.u)<.01&&y>5.85&&v>front.entry.d))
assert.ok(!vertices.some(([u,y,v])=>Math.abs(u-front.entry.u)<.75&&y>.6&&y<2.4&&v>5.3&&v<7.2),
 'Blocked landing')
console.log('Verified roof ridges, arched window, open landing and three solid rooms.',m.pos.length/9,'faces')
