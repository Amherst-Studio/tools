// Exercise the exported stair heights against the actual planks and the
// colliders of the shipped houses. No imported landing or deck generator.
import {readFileSync as read} from 'node:fs'
import {inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {height} from './graded-height.mjs'
import {inside} from '../src/geo.js'
import records from '../src/orchard-records.json' with {type:'json'}
import {curbGap} from './house-sites.mjs'

const dir='Unity/Assets/Resources/',base='Unity/Assets/StreamingAssets/Amherst/'
const {lots,orchard}=JSON.parse(read(dir+'LoopPlants.json'))
const mesh=read(dir+'Cherry.bytes'),start=mesh.readUInt32LE()*8+4,end=(mesh.length+start)/2
const plan=JSON.parse(read(base+'index.bin')),world=read(base+'world.bin')
const solids=lots.rails.slice()
for(let i=3;i<=5;i++)for(let j=-9;j<=-7;j++){
   const [off,size]=plan[[i,j]],buf=inflateSync(world.subarray(off,off+size))
   for(const [x,z,w,d,a] of JSON.parse(buf.subarray(4,4+buf.readUInt32LE()))[1])solids.push([x,z,w/2,d/2,a])
}
const layer=new Map()
for(let j=start;j<end;j+=36){
   const y=mesh.readFloatLE(j+4)
   if(mesh.readFloatLE(j+16)!==y||mesh.readFloatLE(j+28)!==y)continue
   const key=Math.round(y*1000)
   if(!layer.has(key))layer.set(key,[])
   layer.get(key).push([0,8,12,20,24,32].map(n=>mesh.readFloatLE(j+n)))
}
function plank(x,z,y){
 const k=Math.round(y*1000)
 return [k-1,k,k+1].some(h=>layer.get(h)?.some(t=>inside(x,z,t)))
}
function dist(x,z,[a,b,w,d,t]){
 const u=(x-a)*Math.cos(t)+(z-b)*Math.sin(t),v=(z-b)*Math.cos(t)-(x-a)*Math.sin(t)
 return Math.max(Math.abs(u)-w,Math.abs(v)-d)
}
function sample(x,z){
 let level=height(x,z)
 for(const b of lots.floors)if(dist(x,z,b)<.007)level=Math.max(level,b[5])
 return level
}
const trace=[]
let checked=0,clearance=100,maxRise=0
assert.deepEqual(lots.stairs.map(s=>s.id).sort(),[6009,6014,6015,6016,6021,6022,6023,7741])
for(const {id,steps,probes} of lots.stairs){
 assert(records.STRUCTURES[id])
 assert.equal(steps+2,probes.length)
 let previous=probes[0][2]
 for(let i=0;i<=steps;i++){
   const [x,z,y]=probes[i],[a,b,h]=probes[i+1]
   assert(plank(x+.002,z+.003,y),'no board over stair '+[id,i,x,z,y])
   assert(h<y&&Math.abs(y-sample(x,z))<.009,'landing '+id)
   // The playable walker has 24 cm collision margins. Sample the center
   // and both sides along the entire run, including the last step to turf.
   const length=Math.hypot(x-a,z-b)
   for(let k=0;k<=12;k++)for(let side of [0,.14,-.14]){
      const u=x+(a-x)*k/12+(z-b)*side/length,v=z+(b-z)*k/12+(a-x)*side/length
      const top=sample(u,v)
      for(const box of solids)clearance=Math.min(clearance,dist(u,v,box))
      if(side===0){
         maxRise=Math.max(maxRise,Math.abs(top-previous))
         previous=top
      }
      checked++
   }
 }
 trace.push([id,steps])
}
assert(clearance>.24&&maxRise<.202,[clearance,maxRise])
for(const [x,z,w,d,a,y,id]of lots.floors){
   assert(plank(x+.02,z+.013,y)||plank(x-.08,z-.043,y),'missing slab '+[x,z,id])
}
assert.equal(lots.trees.length,5)
for(let [id,x,z,h] of lots.trees){
   assert.deepEqual(records.TREE[id][1][0],[x,z])
   assert.equal(h,records.crowns[id][0])
   assert(curbGap(x,z)>.74&&orchard.every(([a,b])=>Math.hypot(x-a,z-b)>2.6))
}
for(let [id,length] of lots.walls)assert(records.WALL[id]&&length>2)
const {outer,cover,y}=lots.court
for(const p of cover){
  assert(inside(...p,outer.flat()))
  assert(height(...p)<y)
}
assert(plank(663.93,-1154,y))
const field=read(dir+'YardSurface.bytes')
const variants=new Set()
for(let j=3;j<field.length;j+=4)variants.add(field[j])
assert(variants.size>110,'yard cutting and shading lost')
console.log(JSON.stringify({checked,clearance,maxRise,trace,trees:lots.trees.length,guards:lots.rails.length,shades:variants.size}))
