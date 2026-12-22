// No bakes or disk output. Exercise only this custom building plus its
// driveway and walk, using the actual terrain clipping calls from production.
import {Model} from '../../../src/models.js'
import {terrainPatch,loopApron} from '../../hillside.mjs'
import {height} from '../../graded-height.mjs'
import {home4623,solids4623,entry4623,porch,lot,record,stairs4623,world} from './house.mjs'
import {strict as assert} from 'node:assert'
const near=new Model(),far=new Model(),drive=new Model(),walk=new Model()
home4623(near);home4623(far,false)
loopApron(drive,{surveyed:true,surface:lot,worldLine:lot.line})
for(const tri of lot.walk.triangles)terrainPatch(walk,tri,.036,(m,p)=>{
 for(const [x,y,z]of p){m.pos.push(x,y,z);m.col.push(-17,x/3.4,z/3.4)}
})
const clip=(m,slot)=>m.pos.filter((_,i)=>m.col[9*Math.floor(i/9)]===slot)
const packet={solids:solids4623(),entry:entry4623,stairs:stairs4623,roof:clip(near,-10),platform:clip(near,-30),drive:drive.pos,walk:walk.pos}
const counts={}
for(const [name,m] of Object.entries({near,far,drive,walk})){
 const p=Float32Array.from(m.pos)
 assert(p.every(Number.isFinite)&&m.col.every(Number.isFinite)&&p.length===m.col.length&&p.length%9===0)
 let flat=0
 for(let i=0;i<p.length;i+=9){
   const [x,y,z,a,b,c,d,e,f]=p.subarray(i,i+9)
   const area=Math.hypot((b-y)*(f-z)-(c-z)*(e-y),(c-z)*(d-x)-(a-x)*(f-z),(a-x)*(e-y)-(b-y)*(d-x))
   if(area<1e-9)flat++
   if(name==='walk'||name==='drive'){
     const lift=name==='walk'?.036:.026
     assert(Math.abs(y-height(x,z)-lift)<.00002)
     assert((c-z)*(d-x)-(a-x)*(f-z)>0)
   }
 }
 counts[name]={faces:p.length/9,degenerate:flat}
}
const ground=(u,v)=>height(...world(u,v))-record.base
const lip=[-1.65,0,1.65].map(off=>.55-ground(porch.axis+off,porch.toe)-.036)
const steps=[...stairs4623.slice(1).map((r,i)=>r[4]-stairs4623[i][4])]
assert([...lip,...steps].every(h=>h>.08&&h<.18))
assert.equal(lot.walk.source,2047);assert.equal(lot.id,989)
assert.equal(packet.solids[0][5].length,60)
const n=packet.roof.length+packet.platform.length
assert.deepEqual(near.pos.slice(0,packet.roof.length),far.pos.slice(0,packet.roof.length))
assert(clip(near,-8).length>300&&n>600)
Object.assign(packet,{counts,lip,steps,glass:clip(near,-8)})
console.log(JSON.stringify(process.argv.includes('--inspect')?packet:{counts,lip,steps,n}))
