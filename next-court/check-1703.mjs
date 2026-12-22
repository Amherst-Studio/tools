import assert from 'node:assert/strict'
import {Model} from '../../src/models.js'
import {height} from '../../scripts/graded-height.mjs'
import {southExit} from './exit.mjs'
import {walk1703} from './walk-1703.mjs'
import spec from './walk-1703.json' with {type:'json'}

function packed(m){
 const p=Float32Array.from(m.pos),tri=[]
 for(let i=0;i<p.length;i+=9){
   assert.equal(m.col[i],-32)
   const [x,y,z,a,b,c,u,v,w]=p.subarray(i,i+9)
   const det=(a-x)*(w-z)-(c-z)*(u-x)
   assert(det< -1e-7)
   tri.push({x,y,z,a:a-x,b:b-y,c:c-z,u:u-x,v:v-y,w:w-z,det})
 }
 return tri
}
function sample(mesh,x,z){
 let result=-Infinity
 for(const p of mesh){
   const s=((x-p.x)*p.w-(z-p.z)*p.u)/p.det
   const t=((z-p.z)*p.a-(x-p.x)*p.c)/p.det
   if(s>=-.0001&&t>=-.0001&&s+t<=1.0001)
     result=Math.max(result,p.y+p.b*s+p.v*t)
 }
 assert(Number.isFinite(result),'Missing surface at '+[x,z])
 return 1000*(result-height(x,z))
}
const walk=packed(walk1703(new Model())),lot=packed(southExit())
const probe=([[x,z],[X,Z]],test)=>Math.max(...Array.from({length:201},(_,j)=>Math.abs(test(x+(X-x)*j/200,z+(Z-z)*j/200))))
const mismatch=probe(spec.north,(x,z)=>sample(lot,x,z)-sample(walk,x,z))
const seam=probe([[147.83479,-395.37143],[147.61024,-393.98221]],(x,z)=>sample(walk,x,z)-14)
const branch=probe([[148.52338,-394.56966],[147.72645569,-394.70121362]],(x,z)=>sample(walk,x,z)-14)
const cut=probe(spec.cut,(x,z)=>sample(walk,x,z)-3)
assert(Math.max(mismatch,seam,branch,cut)<.02)
console.log({triangles:walk.length,mismatch,seam,branch,cut})
