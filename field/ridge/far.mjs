// Roofscape continues to claim the existing address at site 63. Keep the
// fitted shell separate so its slate, glass and steps use the near UVs,
// winding and HDRP slots. Only whole small trim primitives may drop out.
import {Model} from '../../../src/models.js'
import {texturedBlock} from '../../court/far.mjs'
import {home4623,record} from './house.mjs'

class DistantHome extends Model {
 box(x,y,z,w,h,d,color){
   const [,b,c]=[Math.abs(w),Math.abs(h),Math.abs(d)].sort((i,j)=>i-j)
   if(b<.065&&b*c<.094)return
   super.box(x,y,z,w,h,d,color)
 }
 rod(a,b,r,s,color,n){
   if(Math.max(r,s)<.029)return
   super.rod(a,b,r,s,color,n)
 }
}

export function ridgeRoofBytes(){
 if(record.townStructure!==4623||record.record!=='116928_906223'||record.x!==485.9||record.z!==-1345.3)
   throw Error('Review Ridge address')
 const m=new DistantHome()
 home4623(m)
 const data=texturedBlock(m,record.x,record.z)
 // Zero additional addresses, one ordinary 3,-10 textured skyline block.
 return Buffer.concat([Buffer.alloc(4),data.subarray(12)])
}
