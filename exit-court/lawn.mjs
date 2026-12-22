// TOA09 3515 front strip. C-CAP marks most of this area impervious including
// the grass visible between front steps in the 2025 MassGIS spring ortho.
// Use the measured front wall and SWALK 1733 western edge. The hidden 1 m
// overlaps place the 78 cm verge filter beneath the wall and raised walk.
// North/south limits are inferred, not a survey of the planting boundary.
// Keep the land-cover raster, stand seed stream and path occupancy intact.
import assert from 'node:assert/strict'

export function groveLawn(record,greenEdge){
 const {structure,worldRing,walk}=record
 assert.equal(structure,3515)
 assert.equal(walk.id,1733)
 const facade=worldRing.slice(1,17),side=walk.excerpt.coordinates[0].slice(105,116)
 assert.deepEqual(facade[0],[145.21551,-420.29665])
 assert.deepEqual(facade.at(-1),[144.35439,-390.66934])
 assert.deepEqual(side[0],[152.19058,-423.34855])
 assert.deepEqual(side.at(-1),[146.05468,-384.63503])
 const end=(i,z)=>{
  const [x0,z0]=side[i],[x1,z1]=side[i+1]
  assert(z>=z0&&z<=z1)
  return [x0+(z-z0)*(x1-x0)/(z1-z0),z]
 }
 const north=-422.2,south=-390.3
 const east=[end(0,north),...side.slice(1,-1),end(9,south)]
 const west=[[facade[0][0],north],...facade,[facade.at(-1)[0],south]]
 greenEdge([...west.map(([x,z])=>[x-1,z]),...east.reverse().map(([x,z])=>[x+1,z])].flat())
}
