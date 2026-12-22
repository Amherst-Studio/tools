// Parse the actual native asset. Ensure track and court skins follow the
// triangulated ground, preserve their scales, and leave road space open.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {height} from './graded-height.mjs'
import {project,roadWidth} from '../src/geo.js'
import map from '../src/map.json' with {type:'json'}
const root='Unity/Assets/Resources/',b=readFileSync(root+'SchoolFields.bytes')
let offset=4+b.readUInt32LE()
const {inventory,barriers,gates,lanes,buses}=JSON.parse(b.subarray(4,offset))
assert.equal(lanes.length,6)
assert.equal(gates.length,3)
assert.equal(buses.length,7)
assert(Math.abs(lanes[0]-400)<.25)
const sites=[0,0,0,0,0]
let lowest=Infinity,highest=-Infinity,triangles=0
for(const {name,tex,count} of inventory){
 assert(tex>=0&&tex<=9&&count>0,name)
 const n=count*9
 const f=new Float32Array(n*2)
 Buffer.from(f.buffer).set(b.subarray(offset,offset+n*8))
 offset+=n*8;triangles+=count
 assert(f.every(Number.isFinite),name)
 if(tex>=1&&tex<=4){
  for(let j=0;j<n;j+=3){
    let x=f[j],z=f[j+2],d=f[j+1]-height(x,z)
    lowest=Math.min(lowest,d);highest=Math.max(highest,d)
    for(let k=1;k<=2;k++)assert(f[n+j+k]>=-.00001&&f[n+j+k]<=1.00001,'out of bounds '+name)
    if(j%9===0){
      let area=((f[j+5]-z)*(f[j+6]-x)-(f[j+3]-x)*(f[j+8]-z))/2
      assert(area>0,'ground winding '+name)
      sites[tex]+=area
    }
  }
 }
}
assert.equal(offset,b.length)
assert(lowest>.0258&&highest<.0262)
assert(Math.abs(sites[2]-33.4*36.55*3)<.1)
assert(sites[1]>12300&&sites[1]<14600)
assert(sites[3]>2500&&sites[4]>380)
const near=[]
for(const [name,type,p] of map.roads){
 if(type<0)continue
 for(let i=2;i<p.length;i+=2){
   const a={x:p[i-2],z:p[i-1]},b={x:p[i],z:p[i+1]}
   if(Math.min(a.x,b.x)<400&&Math.max(a.x,b.x)>-210&&Math.min(a.z,b.z)<1400&&Math.max(a.z,b.z)>370)
      near.push({name,type,a,b})
 }
}
let clearance=1e6,closest
for(const [x,z,a,w,d] of barriers){
 const c=Math.cos(a),s=Math.sin(a)
 for(let i=0;i<=Math.ceil(w/.2);i++)for(let j=0;j<=Math.ceil(d/.2);j++){
   if(i*j>0&&i!==Math.ceil(w/.2)&&j!==Math.ceil(d/.2))continue
   const u=w*(i/Math.ceil(w/.2)-.5),v=d*(j/Math.ceil(d/.2)-.5)
   for(const r of near){
     const e=x+u*c-v*s,t=z+u*s+v*c
     const gap=project(e,t,r.a,r.b).d-roadWidth(r.type)/2
     if(gap<clearance){clearance=gap;closest=[x,z,w,d,r.name,r.a,r.b]}
   }
 }
}
console.log({triangles,lowest,highest,areas:sites.slice(1),clearance,closest})
assert(clearance>.85,'field barrier reaches a through lane')

// The rotated building footprint used to cut the straight and part of the
// bend out of the through road. Test the actual pixel layer for both lanes,
// then check the painted boxes and the tree placements in the same asset.
import {inflateSync} from 'node:zlib'
import {inside} from '../src/geo.js'
import {highTurn} from './high-drive.mjs'
const source='Unity/Assets/StreamingAssets/Amherst/'
const tileId=JSON.parse(readFileSync(source+'index.bin')),world=readFileSync(source+'world.bin')
const ground=new Map()
for(let cell of ['1,7','2,7']){
 const [offset,n]=tileId[cell],tile=inflateSync(world.subarray(offset,offset+n))
 const at=4+tile.readUInt32LE(),data=JSON.parse(tile.subarray(4,at))
 for(let [id,x,,z] of data[0]){
  if(id>=6&&id<24)assert(!inside(x,z,highTurn.flat()),'tree on high school approach at '+[x,z])
 }
 ground.set(cell,tile.subarray(at,at+288*288*4))
}
function asphalt(x,z){
 const i=Math.floor(x/144),j=Math.floor(z/144),p=ground.get(i+','+j)
 const k=4*(Math.floor((x-i*144)*2)+288*Math.floor((z-j*144)*2))
 return p&&p[k]===89&&p[k+1]===86&&p[k+2]===101
}
let probes=0
for(const [x,z,u,v] of [[283.6,1042,283.6,1086],[283.6,1086,281.1,1117.1],[281.1,1117.1,278.8,1135.8]]){
 for(let k=0;k<=200;k++)for(let dx of [-2.8,-1.4,0,1.4,2.8]){
   let X=x+(u-x)*k/200+dx,Z=z+(v-z)*k/200
   assert(asphalt(X,Z),'lane cut by lawn '+[X,Z])
   probes++
 }
}
let at=4+b.readUInt32LE(),yellow=0,white=0
for(let part of inventory){
 if(part.walk)for(let k=0;k<part.count*9;k+=3){
    let x=b.readFloatLE(at+k*4),z=b.readFloatLE(at+(k+2)*4)
    assert(x>=144&&x<288&&z>=1008&&z<1152,'walk has crossed its tile boundary')
    let p=at+(part.count*9+k)*4,r=b.readFloatLE(p),g=b.readFloatLE(p+4),blue=b.readFloatLE(p+8)
    if(r>.64&&g>.4&&blue<.25){yellow++;assert(asphalt(x,z),'hatching off pavement '+[x,z])}
    if(r>.7&&g>.7&&blue>.6){white++;assert(asphalt(x,z),'crosswalk off pavement '+[x,z])}
 }
 at+=part.count*72
}
assert(yellow>100&&white>60)
console.log(probes,'pavement samples,',yellow,'yellow and',white,'white marking vertices')
