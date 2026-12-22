// 497 East Pleasant St, court east of structure 3528. See paint.json for
// registration. Approximate centres from the 2025 aerial. Body style,
// paint and nose direction are interpretations. Leave the two bays beside
// the hatched aisle, the cropped south row and the tree shadow unoccupied.
// The occupied NE terminal in 2025 is omitted because the historical
// paving stops short of its outside wheels. Keep both surveys intact.
import {height} from '../../scripts/graded-height.mjs'
import {inside} from '../../src/geo.js'
import lot from './lot-east.json' with {type:'json'}
import paint from './paint.json' with {type:'json'}
import assert from 'node:assert/strict'

// Row, south separator, aerial x/z, existing StreetFleet model, fitted
// x/z, yaw, uniform scale, lift in mm. Lift fits the low points of all
// four tires on the graded surface with the 14 mm asphalt overlay.
const seats=[
 ['west',0,162.82,-467.94,46,163.36,-467.33,-1.4058,.98,14],
 ['west',3,161.53,-459.24,44,162.19,-459.16, 1.7358,1,48],
 ['west',6,160.59,-451.29,47,160.66,-451.16,-1.4058,.96,19],
 ['east',2,176.00,-460.71,45,176.36,-460.48, 1.7508,.96,26],
 ['east',3,175.65,-458.00,48,175.88,-457.74, 1.7508,.94,24]
]
// Limits inside the two terminal verges. These are not extra painted lines.
const north={west:[[160.85648,-468.84913],[166.15,-467.98545]]}
export function parkedEast(){
 return seats.map(([,,,,id,x,z,a,k,mm])=>[id,x,height(x,z)+mm*.001,z,a,k,k,k])
}
export function checkCars3528(rows){
 const paving=lot.exterior.flat()
 const cars=rows.filter(([id,x,,z])=>id>=44&&id<50&&x>=156&&x<=181&&z>=-470&&z<=-440)
 assert.equal(cars.length,5,'3528 east court occupancy')
 const expected=parkedEast()
 for(const [i,[side,j,X,Z,id,x,z,a,k]] of seats.entries()){
   const found=cars.find(row=>row[1]===x&&row[3]===z)
   assert.deepEqual(found,expected[i],'3528 parked pose '+side+j)
   assert(Math.hypot(x-X,z-Z)<.85,'3528 aerial centre')
   const [A,B]=paint[side][j-1]??north[side],[D,C]=paint[side][j]
   const poly=[A,B,C,D].flat(),c=Math.cos(a),s=Math.sin(a)
   // Union of all mirror envelopes and the Neighborhood.CarFootprint boxes.
   const w=[1.082,1.048,1.05,1.143,1.064,1.178][id-44]*k
   const l=[2.52,2.43,2.43,2.53,2.469,2.496][id-44]*k
   for(const across of [-w,w])for(const along of [-l,l]){
     const u=x+c*across+s*along,v=z+s*across-c*along
     assert(inside(u,v,poly)&&inside(u,v,paving),'3528 bay clearance '+side+j)
   }
 }
 return new Set(cars)
}
export {checkCars3528 as checkParkedEast}
