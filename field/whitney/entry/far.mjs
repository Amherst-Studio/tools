// One textured ridge block replaces the three original kit addresses.
// Keep every authored face, including clipped siding, panes and rake
// triangles. Only separate, closed embellishments can be dropped.
import {Model} from '../../../../src/models.js'
import {texturedBlock} from '../../../court/far.mjs'
import {home10089} from './home10089.mjs'
import {home10114} from './home10114.mjs'
import record from './replaces.json' with {type:'json'}

// At 300 m, 1080 px and 60 degrees vertical a pixel spans about 32 cm.
// Keep projecting long strips and subpixel structural posts. Cull small
// hardware, sash bars and mortar as whole primitives, never as single
// triangles of a wall. All direct material slots retain their source UV.
class DistantHome extends Model {
 box(x,y,z,w,h,d,color){
   const [,b,c]=[Math.abs(w),Math.abs(h),Math.abs(d)].sort((i,j)=>i-j)
   if(b<.082&&b*c<.18 || b<.25&&b*c<.048)return
   super.box(x,y,z,w,h,d,color)
 }
 rod(a,b,r,s,color,n){
   if(Math.max(r,s)<.029)return
   super.rod(a,b,r,s,color,n)
 }
}
export function whitneyRoofBytes(){
 const addresses=record.sites.map(({kit:[,x,,z]})=>[x,z])
 if(record.cell!=='4,7'||JSON.stringify(addresses)!=='[[627.1,1037.1],[634.3,1068.3],[621.9,1068.1]]')
   throw Error('Review North Whitney kit addresses')
 const m=new DistantHome()
 home10089(m)
 home10114(m)
 const block=texturedBlock(m,...addresses[0])
 const header=Buffer.alloc(4+8*addresses.length)
 header.writeInt32LE(addresses.length)
 addresses.forEach(([x,z],i)=>{
   header.writeFloatLE(x,4+8*i)
   header.writeFloatLE(z,8+8*i)
 })
 // The shared encoder starts with one address. Replace that prefix,
 // leaving its cell coordinates, byte count and textured geometry intact.
 return Buffer.concat([header,block.subarray(12)])
}
