// Inactive 3,11 only. Preserve the two original addresses before the
// ordinary residential catalogue loads, then draw one textured mesh.
import {Model} from '../../../../src/models.js'
import {texturedBlock} from '../../../court/far.mjs'
import {home9460} from './home9460.mjs'
import {home9465} from './home9465.mjs'
import record from './replaces.json' with {type:'json'}

// Use the Harvard LOD rule on individual primitives. Never prune parts of
// a clipped wall or any of the direct roof, sash and walk material faces.
class DistantHome extends Model {
 box(x,y,z,w,h,d,color){
   const [,b,c]=[Math.abs(w),Math.abs(h),Math.abs(d)].sort((i,j)=>i-j)
   // Keep thin horizontal caps (including exposed flue mouths) so the
   // distant silhouette retains the full roof height and the dark top.
   const cap=Math.abs(h)<.04&&Math.min(Math.abs(w),Math.abs(d))>.12
   if(!cap&&(b<.082&&b*c<.18 || b<.25&&b*c<.048))return
   super.box(x,y,z,w,h,d,color)
 }
 rod(a,b,r,s,color,n){
   if(Math.max(r,s)<.029)return
   super.rod(a,b,r,s,color,n)
 }
}
export function junctionHomeBytes(){
 const addresses=record.sites.map(({kit:[,x,,z]})=>[x,z])
 if(record.cell!=='3,11'||JSON.stringify(addresses)!=='[[549.5,1611.5],[506.6,1607.2]]')
   throw Error('Review South Whitney kit addresses')
 const m=new DistantHome()
 home9460(m)
 m.frame()
 home9465(m)
 const block=texturedBlock(m,...addresses[0])
 const header=Buffer.alloc(4+8*addresses.length)
 header.writeInt32LE(addresses.length)
 addresses.forEach(([x,z],i)=>{
   header.writeFloatLE(x,4+8*i)
   header.writeFloatLE(z,8+8*i)
 })
 return Buffer.concat([header,block.subarray(12)])
}
