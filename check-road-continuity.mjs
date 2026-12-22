// Walk the route network as shipped, including through intersections,
// on unnamed drives and on roads outside the town width inventory.
// This checks the game's ground raster. A continuous raster is not
// evidence of real-world paving, access rights or correct lane routing.
import {readFileSync as read} from 'node:fs'
import {join} from 'node:path'
import {inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {roadWidth} from '../src/geo.js'
const root=process.argv[2]||'Unity/Assets/StreamingAssets/Amherst'
const load=name=>read(join(root,name+'.bin'))
const index=JSON.parse(load('index')),pack=load('world')
const {roads}=JSON.parse(load('routes'))
const {profile}=JSON.parse(read(process.argv[3]||'Unity/Assets/Resources/RoadRules.json'))
assert.equal(roads.length,profile.length)
const cache=new Map()
function paved(x,z){
 const i=Math.floor(x/144),j=Math.floor(z/144),id=i+j*512
 assert(i>=-256&&i<256)
 if(!cache.has(id)){
   const [start,n]=index[i+','+j],buf=inflateSync(pack.subarray(start,start+n)),at=buf.readUInt32LE()+4
   // Keep a single bit per half-metre texel instead of caching the whole map.
   assert(buf.length>=at+288*288*4)
   const v=new Uint8Array(288*288/8)
   for(let p=0,k=at;p<288*288;p++,k+=4){
     if(Math.abs(buf[k]-89)+Math.abs(buf[k+1]-86)+Math.abs(buf[k+2]-101)<39)v[p>>3]|=1<<(p&7)
   }
   cache.set(id,v)
 }
 const p=Math.floor((x-i*144)*2)+288*Math.floor((z-j*144)*2)
 return (cache.get(id)[p>>3]>>(p&7))&1
}
const pitch=.5
let total=0,metres=0,center=0,inner=0,outer=0,longest=0
const flagged=[]
for(const [id,[name,t,p]] of roads.entries()){
 const widths=profile[id][3]
 if(widths)assert.equal(widths.length,p.length/2)
 // Include even the very short connector at the map boundary.
 let length=0
 for(let k=2;k<p.length&&length<pitch;k+=2)length+=Math.hypot(p[k]-p[k-2],p[k+1]-p[k-1])
 let left=Math.min(pitch,length)/2,count=0,previous=0
 for(let j=2;j<p.length;j+=2){
   const x=p[j-2],z=p[j-1],u=p[j]-x,v=p[j+1]-z,d=Math.hypot(u,v)
   if(!d)continue
   metres+=d
   for(;left<d;left+=pitch){
     total++;count++
     const e=x+left*u/d,s=z+left*v/d
     const a=j/2,w=widths?widths[a-1]+left*(widths[a]-widths[a-1])/d:roadWidth(t)
     // Check the middle half of a narrow track, up to 1 m each side.
     // Use separate margin probes inset by half a texel diagonal so a
     // partially covered outer texel cannot count as two different misses.
     const edge=Math.min(2.3,w/2-Math.SQRT2*.25),core=Math.min(1,w/4)
     assert(core>0&&edge>core)
     const test=o=>paved(e-o*v/d,s+o*u/d)
     const c=test(0),l=test(-core),r=test(core),L=test(-edge),R=test(edge)
     center+=1-c;inner+=2-l-r;outer+=2-L-R
     if(c&&l&&r&&L&&R){previous=0;continue}
     if(!previous)flagged.push({id,name,east:+e.toFixed(2),south:+s.toFixed(2),stations:0,core:0})
     const rec=flagged.at(-1)
     rec.stations++;if(!c||!l||!r)rec.core++
     longest=Math.max(longest,++previous)
   }
   left-=d
 }
 assert(count>0,'Empty route '+id)
}
const stats={roads:roads.length,metres:+metres.toFixed(2),tiles:cache.size,pitch,stations:total,probes:total*5,
   centerMisses:center,innerMisses:inner,outerMisses:outer,longestRun:longest,
   runs:flagged.sort((a,b)=>b.core-a.core||b.stations-a.stations)}
console.log(JSON.stringify(process.argv[2]?stats:{...stats,runs:flagged.slice(0,3)},null,2))
assert.equal(center,0,'Ground cuts across a road centerline')
assert.equal(inner,0,'Ground cuts into a travel corridor')
// Isolated edge samples can be mixtures of shoulder and pavement.
// Keep reporting those. Catch both new erosion and contiguous holes.
assert(outer/(total*2)<.00005,'Review increased margin losses')
assert(longest<=2,'Review continuous losses at a road margin')
