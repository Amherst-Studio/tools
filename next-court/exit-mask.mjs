// Only the tan fringe of map.roads[5510] protruding into the island at
// PARKING 111. Keep the actual connector, 5511, street edges and broad
// NOAA classification. This pass is offline, after the road renderer.
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

// South, first east and last east texel centers. The 71 uncovered centers
// plus a 38-sample guard cover bilinear filtering and GroundMix UV noise.
// The registered spring 2025 image supports the town polygon's open island.
const rows=[
 [-436.75,169.75,177.25],
 [-436.25,169.75,183.75],
 [-435.75,170.25,182.75],
 [-435.25,170.75,181.25],
 [-434.75,171.75,179.25]
]
const offsets=rows.flatMap(([z,x,end])=>Array.from({length:1+2*(end-x)},(_,i)=>
 4*((z+576-.25)*2*288+(x-144-.25)*2+i)))
export function exitMask(key,pixels){
 if(key!=='1,-4')return
 assert.equal(pixels.length,288*288*4)
 // Fail closed on source changes, rather than erasing newer surface work.
 const original=Buffer.from(offsets.flatMap(k=>[pixels[k],pixels[k+1],pixels[k+2]]))
 assert.equal(createHash('sha256').update(original).digest('hex'),
    'e734401e960b442cfd5843f1a29a7bb8f4205c1bb6e1ede280dc5f00186e82f6',
    'Review the island against the 5510 source raster')
 for(const k of offsets){
   // Exact base RGB with only the obsolete broad path stroke excluded.
   pixels[k]=146
   pixels[k+1]=155
   pixels[k+2]=67
 }
 return ()=>offsets.forEach((k,i)=>pixels.set(original.subarray(i*3,i*3+3),k))
}
