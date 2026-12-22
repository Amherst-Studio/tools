// Verify the west shoulder of school loop 2277 at half-metre spacing.
// The road moved but the native input, NOAA classes and surveyed lot did
// not. Reconstruct the pre-registration page for all other scenery tests.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync as read} from 'node:fs'
import {inside,project,roadWidth} from '../../src/geo.js'
import {schoolFrame} from '../school-sites.mjs'
import outer from '../../src/wildwood-outer.json' with {type:'json'}

const digest=b=>createHash('sha256').update(b).digest('hex')
function distance(x,z,line){
 let d=Infinity
 for(let i=2;i<line.length;i+=2)
  d=Math.min(d,project(x,z,{x:line[i-2],z:line[i-1]},{x:line[i],z:line[i+1]}).d)
 return d
}
export function checkWildwoodRaster(source,packed,map){
 assert.equal(source.length,288*288*4)
 assert.equal(packed.length,source.length)
 assert.equal(digest(source),'ca1a5bfaa79c3167af36d1f186cb6a0ec6cc9df05c51a36ca55c07a2f2799555','Wildwood native source')
 const route=JSON.parse(read('Unity/Assets/StreamingAssets/Amherst/routes.bin')).roads[2277]
 assert.deepEqual(route,map.roads.filter(r=>r[1]>=0)[2277])
 const [name,type,path]=route
 assert.deepEqual([name,type],['',0])
 const bend=path.slice(36,46)
 assert.deepEqual(bend,[95.9,244.3,91.22,247.95,85,256.6,82.3,269.7,83.1,278.4])
 const original=[95.9,244.3,91.4,248.2,85.4,256.7,83.3,269.7,83.1,278.4]
 const frame=schoolFrame('wild'),[du,dv]=outer.registration.offsetUV
 assert.deepEqual([outer.id,du,dv],[999,.7124,-.5714])
 const edge=outer.ring.flatMap(([u,v])=>frame.world(u+du,v+dv))
 // src/scenery.js adds 28 cm per side to the 5.70 m aisle. Include
 // half the diagonal of a 50 cm sample for fractional stroke coverage.
 const half=roadWidth(type)/2
 const prior=Buffer.from(packed)
 let count=0
 for(const [i,j,n] of [[158,536,11],[159,531,26],[160,541,17]]){
  for(let row=j;row<j+n;row++){
   const k=4*((row-288)*288+i),x=(i+.5)/2,z=(row+.5)/2
   assert.equal(source[k+3],2)
   assert.equal(packed[k+3],source[k+3])
   assert.notEqual(packed.readUInt32LE(k),source.readUInt32LE(k))
   assert(inside(x,z,edge)&&distance(x,z,edge)>1.16,'outside surveyed parking')
   assert(distance(x,z,original)>half,'old travel lane overwritten')
   assert(distance(x,z,bend)<=half+.28+Math.SQRT2*.25,'outside new shoulder')
   prior.writeUInt32LE(source.readUInt32LE(k),k)
   count++
  }
 }
 assert.equal(count,54)
 assert.equal(digest(prior),'252f581b42202b4ca962b2c7323eac558ed661e2216290640e4b65b801dabef1','unregistered Grove field difference')
 assert.equal(digest(packed),'e5125f1dc3dc89262c7af01ae1507fd0f9cd020954c64d173dcba1b870629594','registered Wildwood field differs')
 return prior
}
