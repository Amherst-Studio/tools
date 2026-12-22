// Inspect the final binary, independent of the mesh and lot generators.
import {readFileSync as read} from 'node:fs'
import {inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
import survey from '../src/hadley.json' with {type:'json'}
import tiles from '../src/hadley-tiles.json' with {type:'json'}
import {world,local,wings,tile,onLot} from './hadley-frame.mjs'
import {inside,project,geography} from '../src/geo.js'
import {height} from './graded-height.mjs'
import map from '../src/map.json' with {type:'json'}
assert.equal(tiles.points,survey.samples)
assert.equal(tiles.blocks.length,82)
assert(survey.surveys[0].overlap>.97&&survey.surveys[1].overlap>.92)
const src='Unity/Assets/StreamingAssets/Amherst/'
const idx=JSON.parse(read(src+'index.bin')),buf=read(src+'world.bin')
const far=read('Unity/Assets/Resources/Hadley.bytes')
const anchors=far.readUInt32LE(),exclusions=[]
assert.equal(anchors,7)
for(let i=0;i<anchors;i++)exclusions.push([far.readFloatLE(4+8*i),far.readFloatLE(8+8*i)])
const cells=new Map(),points=new Set(),geo=geography(map)
function id(x,y,z){return [x,y,z].map(f=>Math.round(f*100)).join()}
for(let off=4+8*anchors;off<far.length;){
   const key=[far.readInt32LE(off),far.readInt32LE(off+4)].join(),n=far.readUInt32LE(off+8)
   off+=12
   assert(!cells.has(key)&&n>0&&n%72===0&&off+n<=far.length)
   const positions=new Set()
   for(let j=off;j<off+n/2;j+=12){
      const point=id(far.readFloatLE(j),far.readFloatLE(j+4),far.readFloatLE(j+8))
      positions.add(point);points.add(point)
   }
   cells.set(key,positions);off+=n
}
const covered=new Map(),cars=[],footprints=[]
let paint=0,concrete=0,glass=0,roof=0,registered=0,nearest=Infinity
for(let i=-22;i<=-17;i++)for(let j=23;j<=27;j++){
   const key=[i,j].join()
   if(!idx[key])continue
   const [start,size]=idx[key],data=inflateSync(buf.subarray(start,start+size)),end=data.readUInt32LE()+4
   const [items,boxes,labels]=JSON.parse(data.subarray(4,end))
   for(const [x,z]of exclusions){
      assert(!items.some(([k,a,,b])=>k>=24&&Math.hypot(a-x,b-z)<.001))
      assert(!boxes.some(([a,b])=>Math.hypot(a-x,b-z)<.001))
   }
   assert(!labels.some(([t])=>t==='HAMPSHIRE MALL'))
   footprints.push(...boxes)
   for(const [k,x,,z,yaw,sx,,sz] of items)if(k>=44&&onLot(x,z)){
      assert.equal(key,tile(x,z))
      assert(Math.abs(Math.cos(yaw+.595))<.032,'vehicle misaligned')
      for(const r of geo.local(x,z).lines)if(r.t>=0)nearest=Math.min(nearest,project(x,z,r.a,r.b).d)
      cars.push([x,z])
   }
   const first=end+288*288*4,half=(data.length-first)/2
   for(let at=first;at<first+half;at+=12){
     const x=data.readFloatLE(at),y=data.readFloatLE(at+4),z=data.readFloatLE(at+8)
     const tag=data.readFloatLE(at+half)
     if(tag===-3)concrete++
     if(tag===-4)glass++
     if(onLot(x,z)&&Math.abs(y-height(x,z)-.023)<.00026)paint++
     const k=id(x,y,z)
     if(points.has(k)&&cells.get(key)?.has(k))covered.set(k,true)
   }
}
for(const [name,{p,n,roof:y}] of Object.entries(wings)){
   if(name==='bank')assert(!n&&wings.bank.estimate)
   else assert(n>1000)
   const poly=p.flatMap(([u,v])=>world(u,v))
   assert(footprints.some(b=>b[5].length===poly.length&&b[5].every((k,j)=>Math.abs(k-poly[j])<.0001)),'missing collision '+name)
   registered++
   for(const [u,v]of p){
      const [x,z]=world(u,v),key=id(Math.fround(x),Math.fround(y-95),Math.fround(z))
      assert(covered.has(key),'missing roof in close or far model '+[name,u,v])
      roof++
   }
}
for(const [i,[x,z]] of cars.entries()){
   for(const [a,b]of cars.slice(i+1)){
     const [u,v]=local(x,z),[r,t]=local(a,b)
     assert(Math.abs(u-r)>4.98||Math.abs(v-t)>2.05,'overlapping parked vehicles at '+[u,v])
   }
   for(const [a,b,w,d,rot,p]of footprints){
     if(p.length)assert(!inside(x,z,p),'vehicle inside building')
     else if(w<1&&d<1)assert(Math.hypot(a-x,b-z)>2.55,'vehicle on bollard or lamp')
   }
}
assert(registered===13&&paint>25000&&glass>1500&&concrete>9000&&cars.length>120&&nearest>6.24)
console.log({roofVertices:roof,registered,distantTiles:cells.size,paint,glass,concrete,vehicles:cars.length,minimumRoadCenterDistance:nearest.toFixed(2)})
// Require the eastbound and exit controls to fall on their own broad
// white stripes, including both sides of the lane. Match the aerial
// tolerances in site space independently of the road generator.
const rules=JSON.parse(read('Unity/Assets/Resources/RoadRules.json'))
const paintData=read(src+'paint.bin')
function painted(x,z){
   const [i,j]=tile(x,z).split(',').map(Number)
   const [,,start,n]=rules.index.find(([a,b])=>i===a&&j===b)
   for(let k=start;k<start+n;k+=13)if(paintData[k]===0){
      const p=Array.from({length:6},(_,r)=>paintData.readUInt16LE(k+1+r*2)/400+(r%2?j:i)*144-4)
      if(inside(x,z,p))return true
   }
   return false
}
const junction=rules.bars.filter(b=>b[9]===61791367||b[9]===61799950)
assert.equal(junction.length,3)
assert(junction.every(b=>b[5]===3&&b[6]===junction[0][6]))
for(const [road,U,V]of [[3482,166,-187.7],[172,201,-174.9]]){
   const [x,z,u,v,width]=junction.find(b=>b[8]===road)
   const [s,t]=local(x,z)
   assert(Math.hypot(s-U,t-V)<.32,'stop bar '+road)
   for(let h of [-.73,-.24,.24,.73])assert(painted(x-v*h*width,z+u*h*width),'missing paint at stop '+road)
}
assert.notEqual(junction.find(b=>b[8]===3482)[7],junction.find(b=>b[8]===172)[7])
console.log('Route 9 stop paint, phase groups and control locations checked')
