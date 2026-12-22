// 497 East Pleasant St. The six occupied positions in MassGIS spring 2025
// are evidence of use, not the identity of vehicles or present-day signs.
// The fitted poses favour the nearest inferred bays where imagery and
// historical lines disagree. One interval (4364–4365) stays unoccupied.
import entrance from '../src/entrance-574.json' with {type:'json'}
import {height} from './graded-height.mjs'
import {inside} from '../src/geo.js'
import assert from 'node:assert/strict'
export const parkCell='0,-4'
// West separator, existing StreetFleet shell, east, south, uniform scale.
// The eastbound heading follows the measured parking edge, independent
// of the bend in the road centreline. Unity converts south to negative Z.
const poses=[
 [4361,45, 91.39,-508.81,1],
 [4362,49, 97.27,-508.16,.96],
 [4363,47,102.64,-507.58,.98],
 [4365,44,113.53,-506.42,.98],
 [4366,48,119.34,-505.78,1],
 [4367,46,125.02,-505.14,.98]
]
const strip=entrance.parkingStrip,poly=strip.flat()
const yaw=Math.atan2(strip[6][0]-strip[3][0],strip[3][1]-strip[6][1])
export function parkCars(){
 return poses.map(([,id,x,z,k])=>[id,x,height(x,z)+.012,z,yaw,k,k,k])
}

// Strictly match every packed pose. Both mirror envelope and Neighborhood
// collision box must fit between the two separators and inside the strip.
export function checkParkCars(rows){
 const vehicles=rows.filter(([id,x,,z])=>id>=44&&id<50&&inside(x,z,poly))
 assert.equal(vehicles.length,6,'Village Park occupancy')
 const expected=parkCars()
 for(const [i,[line,id,x,z,k]] of poses.entries()){
    const row=vehicles.find(r=>r[1]===x&&r[3]===z)
    assert.deepEqual(row,expected[i],'Village Park parked pose '+line)
    const [a,b]=entrance.parkedCenters2025[i]
    assert(Math.hypot(x-a,z-b)<2.1,'Village Park photo position '+line)
    const mark=n=>entrance.parkingLines.find(l=>l.id===n).estimated2025
    const [p,q]=mark(line),[r,s]=mark(line+1),bay=[p,r,s,q].flat()
    const w=[1.082,1.048,1.05,1.143,1.064,1.178][id-44]*k
    const l=[2.52,2.43,2.43,2.53,2.469,2.496][id-44]*k
    const c=Math.cos(row[4]),f=Math.sin(row[4])
    for(const side of [-w,w])for(const along of [-l,l]){
      const u=x+along*f+side*c,v=z-along*c+side*f
      assert(inside(u,v,poly)&&inside(u,v,bay),'Village Park vehicle clearance '+line)
    }
 }
 return new Set(vehicles)
}
