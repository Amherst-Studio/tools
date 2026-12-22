// A half-metre vegetation texel reserves 740 mm around a path. Use the
// actual packed triangle edges to assess stands within that larger strip.
import {strict as assert} from 'node:assert'
import {limitsAt} from './apron.mjs'
export function checkBank(mesh,x,z){
 const tagSet=new Set([-6,-17,-18,-19,-28,-30,-32])
 let dist=Infinity,triangles=0
 for(let i=0;i<mesh.length/2;i+=36){
   if(!tagSet.has(mesh.readFloatLE(mesh.length/2+i)))continue
   triangles++
   let lo=Infinity,hi=-Infinity
   for(let j=0;j<3;j++){
     const a=i+12*j,b=i+12*((j+1)%3)
     const px=mesh.readFloatLE(a),pz=mesh.readFloatLE(a+8)
     const dx=mesh.readFloatLE(b)-px,dz=mesh.readFloatLE(b+8)-pz
     const t=Math.max(0,Math.min(1,((x-px)*dx+(z-pz)*dz)/(dx*dx+dz*dz||1)))
     dist=Math.min(dist,Math.hypot(x-px-t*dx,z-pz-t*dz))
     const d=(x-px)*dz-(z-pz)*dx
     lo=Math.min(lo,d);hi=Math.max(hi,d)
   }
   if(lo<0&&hi>0)continue
   if(lo<0||hi>0){
     const area=(mesh.readFloatLE(i+12)-mesh.readFloatLE(i))*(mesh.readFloatLE(i+32)-mesh.readFloatLE(i+8))-
        (mesh.readFloatLE(i+24)-mesh.readFloatLE(i))*(mesh.readFloatLE(i+20)-mesh.readFloatLE(i+8))
     assert(Math.abs(area)<1e-10,'Stand inside walking surface')
   }
 }
 const [west,east]=limitsAt(z)
 const road=Math.max(west-x,x-east)
 assert(triangles>1000&&east!==null)
 assert(dist>.60&&road>.58,'Stand clearance at '+[x,z,dist,road])
 return {walk:+dist.toFixed(5),road:+road.toFixed(5)}
}
