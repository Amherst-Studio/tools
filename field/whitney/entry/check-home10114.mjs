// Position and material tests on the actual Float32 payload before packing.
import assert from 'node:assert/strict'
import {Model} from '../../../../src/models.js'
import {height} from '../../../graded-height.mjs'
import packet from './footprints.json' with {type:'json'}
import fits from './roofs.json' with {type:'json'}
import {home10114,solids10114} from './home10114.mjs'
const m=home10114(new Model())
const p=Float32Array.from(m.pos),t=Float32Array.from(m.col)
assert.equal(p.length,t.length)
assert.equal(p.length/9,13622)
assert(p.every(Number.isFinite)&&t.every(Number.isFinite))
const [[X,Z,W,D,angle,ring]]=solids10114()
const C=Math.cos(angle),S=Math.sin(angle)
assert.equal(ring.length,36)
assert.deepEqual(ring.slice(0,30),packet.features[10114].xz.slice(0,15).flat())
const {origin:[x,z],u:[c,s]}=packet.frames[10114]
const world=(u,v)=>[x+c*u-s*v,z+c*v+s*u]
assert.deepEqual(ring.slice(30),[world(9.555,-2.5154),world(9.555,-1.639),world(10.3316,-1.639)].flat())
for(let i=0;i<ring.length;i+=2){
 const a=ring[i]-X,b=ring[i+1]-Z
 assert(Math.abs(a*C+b*S)<W/2&&Math.abs(b*C-a*S)<D/2,'partial broadphase collider')
}
const y=height(x+c*16.3+s*2.335,z+s*16.3-c*2.335)
const planes=Object.entries(fits[10114].planes),seen=new Set(),counts=new Map(),panes=[],steps=[]
// A reversed east railing once reached 1.25 m into the lawn in place of the return.
let returnCap=0
for(let i=0;i<p.length;i+=3){
 const u=(p[i]-x)*C+(p[i+2]-z)*S,v=(p[i+2]-z)*C-(p[i]-x)*S
 assert(v<.34,'Porch geometry outside verge-side fascia')
 if(Math.abs(u-10.189)<.064&&Math.abs(v+1.496)<.001&&Math.abs(p[i+1]-y-1.497)<.001)returnCap++
}
assert(returnCap>=2,'East veranda rail must meet stair post')
let maxError=0
for(let i=0;i<p.length;i+=9){
 const [a,b,d,e,f,g,h,j,k]=p.slice(i,i+9)
 const nx=(f-b)*(k-d)-(g-d)*(j-b),ny=(g-d)*(h-a)-(e-a)*(k-d),nz=(e-a)*(j-b)-(f-b)*(h-a)
 assert(Math.hypot(nx,ny,nz)>.0001,'degenerate face at '+i/9)
 const tag=t[i]
 if(tag>0)continue
 assert([-6,-8,-10].includes(tag)&&t[i+3]===tag&&t[i+6]===tag)
 counts.set(tag,1+(counts.get(tag)||0))
 const q=[i,i+3,i+6].map(o=>[(p[o]-x)*C+(p[o+2]-z)*S,p[o+1]-y,(p[o+2]-z)*C-(p[o]-x)*S])
 if(tag===-8){
   assert(Math.abs(ny)<.0002)
   panes.push(...q)
 }else{
   assert(ny>0)
   if(tag===-10){
     const [[error,name]]=planes.map(([name,{abc:[u,v,w]}])=>[Math.max(...q.map(([a,b,d])=>Math.abs(b-a*u-d*v-w))),name]).sort((a,b)=>a[0]-b[0])
     assert(error<.00035,'displaced '+name)
     seen.add(name)
     maxError=Math.max(error,maxError)
   }else steps.push(...q)
 }
}
assert.equal(seen.size,10)
assert.deepEqual([counts.get(-6),counts.get(-8),counts.get(-10)],[6,78,24])
const garage=panes.filter(([u,h,v])=>u>13&&v>-4)
assert.equal(garage.length,8*6)
const drive=packet.features[2928].uv
assert(garage.every(([u,h,v])=>u>drive.at(-2)[0]&&u<drive[0][0]&&v>drive[0][1]&&v<drive[0][1]+.2))
const walk=packet.features[6360].uv
assert.equal(steps.filter(([u,h,v])=>u>walk[4][0]&&u<walk[6][0]&&v>walk[5][1]&&v<walk[4][1]&&Math.abs(h-.392)<.001).length,6)
console.log({id:10114,triangles:p.length/9,fits:seen.size,maxError,garagePanes:garage.length/6,stairs:steps.length/6})
