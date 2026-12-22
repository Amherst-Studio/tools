// Test the player data, independent of the driveway tessellator and the
// original height fit. UV markers and vehicle boxes are used at run time.
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {project,inside} from '../src/geo.js'
import fronts from '../src/loopfront.json' with {type:'json'}
import {curbGap} from './house-sites.mjs'
import peaks from '../src/yard-peaks.json' with {type:'json'}
import {height} from './graded-height.mjs'
import survey from '../src/loop-roofs.json' with {type:'json'}
import trees from '../src/loop-trees.json' with {type:'json'}
const assets='Unity/Assets/Resources/'
const path='Unity/Assets/StreamingAssets/Amherst/'
const mesh=read(assets+'Cherry.bytes')
const sites=new Set()
assert.equal(mesh.readUInt32LE(),9)
for(let i=0;i<9;i++){
 const x=mesh.readFloatLE(4+i*8),z=mesh.readFloatLE(8+i*8)
 const site=survey.homes.find(h=>Math.hypot(x-h.x,z-h.z)<.003)
 assert(site&&!sites.has(site.record)&&!/google/i.test(site.imagery))
 assert(site.parts[0][9]!==null&&site.newFit>.9)
 sites.add(site.record)
}
const dir=JSON.parse(read(path+'index.bin')),pack=read(path+'world.bin')
const boxes=[]
for(const key of ['4,-8','5,-8']){
 const [off,n]=dir[key],raw=inflateSync(pack.subarray(off,off+n))
 boxes.push(...JSON.parse(raw.subarray(4,4+raw.readUInt32LE()))[1])
}
let wings=0,registered4571=0
for(const h of survey.homes){
 if(h.x===662)continue // Hand-made porch, steps and rail at Home.
 if(h.record==='117144_905893'){
  assert.equal(h.townStructure,4571)
  assert.equal(h.outline.length,9)
  const [cx,cz,width,depth,yaw,ring]=boxes[0]
  assert.equal(ring.length,18)
  assert(Math.abs(yaw-2.967129565121529)<.000001)
  const c=Math.cos(yaw),s=Math.sin(yaw)
  for(const [i,[u,v]]of h.outline.entries()){
    const x=h.x+c*u-s*v,z=h.z+s*u+c*v
    assert(Math.hypot(x-ring[i*2],z-ring[i*2+1])<.0003,'4571 lost surveyed corner')
    assert(Math.abs((x-cx)*c+(z-cz)*s)<=width/2&&Math.abs((z-cz)*c-(x-cx)*s)<=depth/2,'4571 broad-phase bounds')
  }
  registered4571++
  continue
 }
 for(const [l,t,r,b] of h.parts){
  const x=h.x+Math.cos(h.yaw)*(l+r)/2-Math.sin(h.yaw)*(t+b)/2
  const z=h.z+Math.sin(h.yaw)*(l+r)/2+Math.cos(h.yaw)*(t+b)/2
  assert(boxes.some(([u,v,w,d,a])=>Math.hypot(u-x,v-z,w-r+l,d-b+t,a-h.yaw)<.001))
  wings++
 }
}
assert.equal(registered4571,1)
const half=(mesh.length-76)/2
let area=0,windows=0,drive=0,maxOffset=0,overlap=0
const near=[],pavement=[]
for(let i=76;i<76+half;i+=36){
 const layer=mesh.readFloatLE(i+half)
 if(layer===-8)windows++
 if(layer!==-2)continue
 drive++
 const x=mesh.readFloatLE(i),z=mesh.readFloatLE(i+8)
 area+=Math.abs((mesh.readFloatLE(i+12)-x)*(mesh.readFloatLE(i+32)-z)-
                (mesh.readFloatLE(i+24)-x)*(mesh.readFloatLE(i+20)-z))/2
 for(let j=i;j<i+36;j+=12){
  const x=mesh.readFloatLE(j),y=mesh.readFloatLE(j+4),z=mesh.readFloatLE(j+8)
  const gap=curbGap(x,z)
  maxOffset=Math.max(maxOffset,Math.abs(y-height(x,z)-.026))
  overlap=Math.max(overlap,-gap)
  if(gap<.12)near.push([x,z])
  pavement.push([x,z])
 }
}
// Approximate middles of the TOA09 recorded curb openings, projected
// onto the through road. Check both sides of the western bend.
const access=[[609.4,-1100.7],[619.2,-1104.7],[646.1,-1094.2],[644,-1063.5],[677.7,-1034.9],[694,-1036.7],[720.1,-1076.7],[712.7,-1096.3],[681.6,-1112]]
for(const [x,z]of access)assert(near.some(([a,b])=>Math.hypot(a-x,b-z)<1.85),'missing apron '+[x,z])
const {cars,crowns,orchard}=JSON.parse(read(assets+'LoopPlants.json'))
assert.deepEqual(crowns,trees)
assert(crowns.length>25&&cars.length===5)
for(const [x,z,h]of crowns){
 assert(h>4&&h<32&&Math.hypot(x-681.45,z+1073.5)<27&&curbGap(x,z)>3)
}
for(const [id,x,z,angle]of cars){
 assert(id>=44&&id<50&&curbGap(x,z)>4)
 for(const d of [-2.36,0,2.36])for(const w of [-.86,.86]){
   const u=x+Math.sin(angle)*d+Math.cos(angle)*w,v=z-Math.cos(angle)*d+Math.sin(angle)*w
   assert(!boxes.some(([a,b,width,depth,yaw])=>Math.abs((u-a)*Math.cos(yaw)+(v-b)*Math.sin(yaw))<=width/2&&
          Math.abs((v-b)*Math.cos(yaw)-(u-a)*Math.sin(yaw))<=depth/2),'car in house '+id)
   assert(pavement.some(([a,b])=>Math.hypot(u-a,v-b)<1.63),'car outside drive '+id)
 }
}
console.log({sites:sites.size,wings,windows:windows/2,drives:access.length,driveTriangles:drive,area,maxOffset,overlap,crowns:trees.length,cars:cars.length})
// Clipping survey rings replaces uniform strip subdivision. Check the
// actual paved area as well as the maximum error on the ground surface.
// Surveyed drive 1091 no longer reaches under the old western garage sill.
// Verify its new precise footprint as well as the total area of all aprons.
const bay=survey.homes.find(site=>site.townStructure===4592)
assert(bay?.newFit>.998&&bay.parts.length===3&&bay.garageRearPitch>.16&&bay.garageRearPitch<.3)
const throat=fronts['687.9']
assert(throat.id===1091&&throat.walk.source[0]===2456&&Math.abs(throat.u+4.195)<.01)
// 1077 retains its original triangles and gains a narrow tie at the
// corrected sill. Derive that area here from the surveyed boundary.
const [a1077,b1077,c1077,d1077]=fronts['662'].ring
const end1077=[668.93222,-1014.28487]
const tieArea=[a1077,b1077,c1077,d1077].slice(1).reduce((n,[x,z],i)=>{
 const [u,v]=fronts['662'].ring[i]
 return n+Math.abs((x-u)*(end1077[1]-v)-(z-v)*(end1077[0]-u))*.5
},0)
assert(fronts['662'].id===1077&&Math.abs(tieArea-3.92218)<.001)
// Compare all original sites at original tolerance, removing only 1078's
// surveyed difference from the new total. guard.py checks its local mesh.
const corrected=fronts['705.4']
assert.equal(corrected.id,1078)
const ring=corrected.ring
const garageArea=Math.abs(ring.reduce((n,[x,z],i)=>{
 const [u,v]=ring[(i+1)%ring.length]
 return n+x*v-z*u
},0))*.5
const delta1078=garageArea-92.21317501
assert(Math.abs(delta1078-4.80468338)<.001,'Review 1078 garage tie')
assert(windows>240&&Math.abs((area-tieArea-delta1078)-1400.53)<.12&&maxOffset<.0003&&overlap<.12)
// Inspect final serialized surfaces, independent of the lot generator.
const field=read(assets+'YardSurface.bytes')
assert.equal(field.length,864*768*4)
const stamped=(x,z)=>field[(Math.floor((z+1176)*4)*864+Math.floor((x-552)*4))*4]
let minClearance=Infinity
for(const [x,z,h] of orchard){
 assert(peaks.some(([u,v,r])=>u===x&&v===z&&r===h))
 assert(stamped(x,z)>120&&h>3&&h<33)
 const gap=curbGap(x,z)
 minClearance=Math.min(minClearance,gap)
 assert(gap>=1.92)
 assert(!pavement.some(([u,v])=>Math.hypot(x-u,z-v)<1.2),'tree on drive')
 for(let [u,v,w,d,a] of boxes){
   const dx=(x-u)*Math.cos(a)+(z-v)*Math.sin(a)
   const dz=(z-v)*Math.cos(a)-(x-u)*Math.sin(a)
   assert(Math.abs(dx)>w/2+.26||Math.abs(dz)>d/2+.26,'trunk inside a wall')
 }
}
assert.equal(orchard.length,182)
let bark=0,walk=0,roof=0,offset=0,projected=0
const east=fronts['742.5'].walk
assert.deepEqual(east.source,[2436,2437])
const edge=east.ring.map(([x,z])=>({x,z}))
for(let p=76;p<half+76;p+=12){
 const layer=mesh.readFloatLE(p+half)
 if(layer===-10)roof++
 if(layer!==-27&&layer!==-17)continue
 const x=mesh.readFloatLE(p),y=mesh.readFloatLE(p+4),z=mesh.readFloatLE(p+8)
 const lift=y-height(x,z)
 if(layer===-27)bark++;else walk++
 offset=Math.max(offset,layer===-27?Math.abs(lift-.023):Math.min(Math.abs(lift-.036),Math.abs(lift-.045)))
 const gap=curbGap(x,z)
 if(gap<=4){
    // PWALK 2437 extends toward the east return of the loop. Only
    // permit the short outer arm, within 2 mm of the fitted surface.
    assert(layer===-17&&x>721.95&&x<725&&z> -1075&&z< -1071&&gap>1.67,[x,z,gap])
    assert(inside(x,z,east.ring.flat())||edge.some((a,k)=>project(x,z,a,edge[(k+1)%edge.length]).d<.002))
    projected++
 }
}
assert(projected>0&&bark>170&&walk>150&&roof>=24&&offset<.00012)
console.log('Outer crowns',orchard.length,'minimum setback',minClearance.toFixed(2),'m, mulch vertices',bark,'path vertices',walk,'max height error',offset.toFixed(6),'m')
