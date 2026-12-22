// Verify the real Float32 asset, including the handedness and UV keys of
// all 36 recessed panes and the separate glass in the service door.
import {Model} from '../../../src/models.js'
import {record,world,ground,openings} from './house.mjs'
import {sash,gutterRuns} from './sash.mjs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const lights=openings.filter(o=>o.type==='window')
assert.equal(lights.length,36)
const rear=openings.find(o=>o.type==='rear')
assert.equal(rear.wall,'ring21')
assert.equal(gutterRuns.length,11)
const close=(a,b,t=.00018)=>Math.abs(a-b)<t
for(const e of record.edges.filter(q=>q.kind==='eave'||q.kind==='overlapEdge'&&Math.abs(q.start[1]-q.end[1])<.001)){
 const {start:[a,y,b],end:[c,,d]}=e
 if(Math.hypot(a-c,b-d)<.45){
   assert(e.face==='frontLow'&&close(b,4.60134))
   continue
 }
 assert(gutterRuns.some(g=>close(y,g.h)&&[[a,b],[c,d]].every(([x,z])=>{
   const t=(x-g.u)*g.dx+(z-g.v)*g.dz
   return close(g.u+g.dx*t,x)&&close(g.v+g.dz*t,z)&&t>=-.001&&t<=g.w+.001
 })),e.face+' missing eave')
}
function kit(detail){
 const m=new Model()
 sash(m,detail)
 assert.deepEqual(m.point(1,2,3),[1,2,3])
 assert(m.pos.length===m.col.length&&m.pos.length%9===0)
 const xyz=Float32Array.from(m.pos),rgb=Float32Array.from(m.col)
 const hash=createHash('sha256').update(xyz).update(rgb).digest('hex')
 const n=xyz.length/9,glass=[],service=[],duplicates=new Set()
 let min=Infinity
 for(let i=0;i<xyz.length;i+=9){
   const v=[0,3,6].map(k=>Array.from(xyz.slice(i+k,i+k+3)))
   const colors=[0,3,6].map(k=>Array.from(rgb.slice(i+k,i+k+3)))
   const [a,b,c]=v
   const [x,y,z]=b.map((q,j)=>q-a[j]),[u,h,w]=c.map((q,j)=>q-a[j])
   const norm=Math.hypot(y*w-z*h,z*u-x*w,x*h-y*u)
   assert(norm>1e-5,'triangle '+i/9+' cross '+norm)
   min=Math.min(min,norm)
   const id=v.map(q=>q.join(',')).sort().join('|')
   assert(!duplicates.has(id),'overdraw triangle '+i/9)
   duplicates.add(id)
   if(colors[0][0]===-8){
     const key=Math.floor(colors[0][1])
     assert(colors.every(([tag,x,y])=>tag===-8&&Math.floor(x)===key&&x>=.0009&&x<251&&
       (close(x-key,.001)||close(x-key,.999))&&(y===0||y===1)))
     glass.push({v,colors})
   }else{
     assert(colors.every(q=>q.every(value=>0<=value&&value<=1)))
     if(colors.every(([r,g,b])=>r===1&&g===1&&b===0))service.push(v)
   }
 }
 assert.equal(glass.length,lights.length*2)
 assert.equal(service.length,2)
 let minClearance=Infinity
 for(const [j,o] of lights.entries()){
   const q=glass.slice(j*2,j*2+2),key=Math.floor(q[0].colors[0][1])
   const [X,Z]=world(o.u,o.v),angle=record.yaw+o.a
   const A=Math.cos(angle),B=Math.sin(angle)
   const corners=[]
   for(const {v,colors} of q){
     for(const [k,[x,y,z]] of v.entries()){
       const [,uv,t]=colors[k]
       const u=Number(uv-key>.5)
       assert.equal(Math.floor(uv),key)
       assert(close((x-X)*A+(z-Z)*B,(u-.5)*(o.w-.106))&&
              close(y-record.base-o.y,.053+t*(o.h-.106))&&close((z-Z)*A-(x-X)*B,-.078),
              'pane left its actual opening at '+o.wall+' '+o.u)
       corners.push([u,t])
     }
   }
   assert.deepEqual(corners,[[0,0],[1,0],[1,1],[1,1],[0,1],[0,0]])
   minClearance=Math.min(minClearance,o.y-.092-ground(o.u,o.v))
 }
 assert(minClearance>.15)
 const [X,Z]=world(rear.u,rear.v)
 for(const [x,y,z] of service.flat()){
   assert(close((z-Z)*Math.cos(record.yaw+rear.a)-(x-X)*Math.sin(record.yaw+rear.a),-.055))
   assert(y>record.base+rear.y&&y<record.base+rear.y+rear.h)
 }
 return {hash,n,min,minClearance,glass,service}
}
const {glass,service,...near}=kit(true),{glass:farGlass,service:farService,...far}=kit(false)
assert.equal(kit(true).hash,near.hash)
assert.equal(new Set(glass.map(g=>Math.floor(g.colors[0][1]))).size,lights.length)
assert.deepEqual(glass,farGlass)
assert.deepEqual(service,farService)
assert(far.n<near.n)
console.log(JSON.stringify({near,far,windows:lights.length,gutters:gutterRuns.length,
   distinctUV:new Set(glass.map(g=>Math.floor(g.colors[0][1]))).size}))
