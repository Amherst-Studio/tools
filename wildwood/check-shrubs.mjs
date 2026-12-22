// Run from project root. No GPU required. Intersect conservative full card
// hulls, not just the visible texels, against each surveyed pavement edge.
import assert from 'node:assert/strict'
import {openSync,readSync,readFileSync as read,closeSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {schoolFrame} from '../../scripts/school-sites.mjs'
import {westRing} from '../../scripts/wildwood/connector.mjs'
import {height} from '../../scripts/graded-height.mjs'
import {shrubs,westShrubs} from './shrubs.mjs'
import {local} from './brush.mjs'
import pad from '../../scripts/wildwood/pad.json' with {type:'json'}
import site from '../../src/wildwood.json' with {type:'json'}
import picnic from '../../scripts/wildwood/picnic.json' with {type:'json'}
const path=JSON.parse(read(process.argv.slice(2).find(q=>q.endsWith('.json'))||'scripts/wildwood/walk-west.json'))
assert(path.registered&&path.id===7330)
assert.deepEqual(shrubs.map(({u,v})=>[u,v]),[pad.bush.center,[-70.62649,-3.56992],[-66.04571,-4.37325]])
const frame=schoolFrame('wild'),rows=westShrubs(frame)
assert.equal(rows.length,9)
assert.deepEqual(path.shrubs.map(q=>q.samples),[17,22,20])
assert.deepEqual(shrubs.map(({u,v,h})=>[u,v,h]),path.shrubs.map(q=>[...q.uv,Math.round(q.medianHeightM*1000)/1000]))
function cross([x,z],[u,v],[p,q]){return (u-x)*(q-z)-(v-z)*(p-x)}
function hull(points){
 const chain=rows=>{
   const p=[]
   for(const a of rows){
     while(p.length>1&&cross(p.at(-2),p.at(-1),a)<=0)p.pop()
     p.push(a)
   }
   return p.slice(0,-1)
 }
 const sorted=[...points].sort((a,b)=>a[0]-b[0]||a[1]-b[1])
 return [...chain(sorted),...chain(sorted.reverse())]
}
function distance([u,v],[x,z],[a,b]){
 const p=a-x,q=b-z,t=Math.min(1,Math.max(0,((u-x)*p+(v-z)*q)/(p*p+q*q||1)))
 return Math.hypot(x+t*p-u,z+t*q-v)
}
function edges(ring){return ring.map((q,i)=>[ring[(i+1)%ring.length],q])}
function inside([x,y],shape){
 let state=false
 for(const [[a,b],[u,v]]of edges(shape))if((b>y)!==(v>y)&&x<a+(u-a)*(y-b)/(v-b))state=!state
 return state
}
function clearance(p,q){
 assert(!inside(p[0],q)&&!inside(q[0],p))
 let d=Infinity
 for(const [a,b] of edges(p))for(const [c,e]of edges(q)){
  assert(!(cross(a,b,c)*cross(a,b,e)<0&&cross(c,e,a)*cross(c,e,b)<0),'Crown intersects hardscape')
  d=Math.min(d,distance(a,c,e),distance(b,c,e),distance(c,a,b),distance(e,a,b))
 }
 return d
}
const tables=picnic.placements.map(([u,v,a])=>[[-1,-.9],[-1,.9],[1,.9],[1,-.9]].map(([x,z])=>[u+Math.cos(a)*x-Math.sin(a)*z,v+Math.sin(a)*x+Math.cos(a)*z]))
const concrete=[[-66.62,-9.43],[-39.08,-9.43],[-39.08,-6.18],[-66.62,-6.18]]
const area=[],report=[]
for(const [i,{u,v,h}] of shrubs.entries()){
 const center=height(...frame.world(u,v)),all=[]
 assert(Math.abs(path.grade.shrubY[i]-center)<.00001)
 const tuft=rows.slice(i*3,i*3+3)
 assert.deepEqual(tuft.map(r=>r[0]).sort(),[6,7,8])
 for(const row of tuft){
   const [id,x,y,z,a,w,r,d,blank,root]=row
   assert(row.length===10&&root===1&&blank===0&&r<.35&&r>0)
   assert(x>=0&&x<144&&z>=288&&z<432)
   assert(Math.abs(y-height(x,z)+.121)<.00001)
   const p=local([id,...frame.local(x,z),a-frame.a,w,r,d,y-center])
   assert.equal(p.length,174)
   assert(p.some(([u,v,s])=>s+center<height(...frame.world(u,v))))
   all.push(...p)
 }
 const peak=Math.max(...all.map(q=>q[2]))
 assert(Math.abs(peak-h)<.0001)
 const box=hull(all.map(([x,y])=>[x,y]))
 const walk=Math.min(clearance(box,path.ring),clearance(box,westRing()))
 const slab=clearance(box,pad.ring),wall=clearance(box,site.outline)
 const table=Math.min(...tables.map(q=>clearance(box,q)))
 const oldWalk=clearance(box,concrete)
 const trees=Math.min(...[pad.tree.after,[-73,-2]].flatMap(q=>edges(box).map(([a,b])=>distance(q,a,b)-.65)))
 assert(walk>.085&&slab>.18&&table>1&&trees>.55&&wall>2&&oldWalk>.35)
 for(const prev of area)assert(clearance(box,prev)>1)
 area.push(box)
 report.push({u,v,peak,walk,slab,table,trees,wall,oldWalk})
}
if(process.argv.includes('--packed')){
 const root='Unity/Assets/StreamingAssets/Amherst/'
 const [at,n]=JSON.parse(read(root+'index.bin'))['0,2']
 const data=Buffer.alloc(n),fd=openSync(root+'world.bin','r')
 try{assert.equal(readSync(fd,data,0,n,at),n)}finally{closeSync(fd)}
 const blob=inflateSync(data),meta=JSON.parse(blob.subarray(4,4+blob.readUInt32LE()))
 for(const [id,x,y,z,...rest] of rows){
   const nearby=meta[0].filter(r=>Math.hypot(r[1]-x,r[3]-z)<.003)
   assert.deepEqual(nearby,[[id,x,y,z,...rest]])
 }
}
const under=read('Unity/Assets/Amherst/Understory.cs','utf8')
assert(under.includes('kind*439+2639')&&under.includes('i<29')&&under.includes('1.67f+.42f*f'))
console.log({packed:process.argv.includes('--packed'),shoots:rows.length*29,triangles:rows.length*116,report})
