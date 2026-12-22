import {strict as assert} from 'node:assert'
import profile from './table.json' with {type:'json'}
import plan from './target.json' with {type:'json'}

// Apply only after the town-wide vertical curves and verify the incoming
// heights so that a future DEM with the crossing already in it cannot
// silently get a second speed table. Unity reads integer millimetres.
export function tableGrade(vertices,grades,terrain){
 const original=new Map()
 for(let i=0;i<vertices.length;i+=2)original.set(vertices[i],vertices[i+1])
 const added=[]
 for(const [x,z,expected,rise] of profile.vertices){
   assert(rise>0 && rise<=Math.round(1000*profile.nominalRiseM))
   const u=(10800+x)/3,v=(9300+z)/3,id=u+11000*v
   const [cx,cz]=plan.centerXZ
   assert(Number.isInteger(u)&&Number.isInteger(v)&&Math.abs(x-cx)<7&&Math.abs(z-cz)<1.6)
   const page=grades.get(Math.floor(u/48)+256*Math.floor(v/48))
   const prior=terrain(x,z)+(page?.[u%48+(v%48)*48]||0)*.001
   assert(Math.abs(prior-expected)<.0001,'Review table baseline at '+[x,z])
   assert(!original.has(id),'Conflicting grade override at '+[x,z])
   added.push(id,Math.round(expected*1000)+rise)
 }
 assert.equal(added.length,20)
 vertices.push(...added)
 return added.length/2
}
