// Read two packed pages, not an image or live CPU map. --preview only
// tests the in-memory transform and must not stand in for a native run.
import {openSync,closeSync,readSync,readFileSync as read} from 'node:fs'
import {join} from 'node:path'
import {inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {parkStamp,parkSurface,parkEdge} from './park-asphalt.mjs'
import site from '../src/village-park.json' with {type:'json'}
const args=process.argv.slice(2),preview=args.includes('--preview')
const root=args.find(a=>!a.startsWith('--'))||'Unity/Assets/StreamingAssets/Amherst'
const pages={},index=JSON.parse(read(join(root,'index.bin')))
const routes=JSON.parse(read(join(root,'routes.bin'))).roads
assert.deepEqual(routes[943][2].slice(14,20),[-54.9,-529.5,-53.7,-538.3,-51.7,-551.7])
assert.equal(routes[574][0],'497 East Pleasant Street')
let changed=0,footprint=0,bad=0
function solid(x,z){
 const row=Math.floor(z/144),data=pages[row],k=4*(288*Math.floor(2*(z-row*144))+Math.floor(2*(x+144)))
 return data[k]>=79&&data[k]<=89&&data[k+1]===86&&data[k+2]===101
}
const f=openSync(join(root,'world.bin'),'r')
try {
 for(const row of [-5,-4]){
   const key='-1,'+row,[at,n,size]=index[key],bytes=Buffer.alloc(n)
   assert.equal(readSync(f,bytes,0,n,at),n)
   const raw=inflateSync(bytes),first=4+raw.readUInt32LE()
   assert.equal(raw.length,size)
   const base=raw.subarray(first,first+288*288*4),pixels=pages[row]=Buffer.from(base)
   if(preview)changed+=parkSurface(key,pixels)
   for(let j=0;j<288;j++)for(let i=0;i<288;i++){
     const x=-143.75+i*.5,z=row*144+.25+j*.5,k=4*(i+288*j)
     assert.equal(pixels[k+3],base[k+3])
     if(x< -76||x> -29||z< -590||z> -490||!parkStamp(x,z))continue
     footprint++
     if(!solid(x,z))bad++
   }
 }
}finally{closeSync(f)}
const transects=[]
for(const [z,side] of [[-549.75,1],[-504.75,-1]]){
 let x=side>0?-52.75:-58.75
 while(Math.abs(x+55)<21&&solid(x,z))x+=side*.5
 const actual=x-side*.25,reference=parkEdge(side,z)
 transects.push({z,actual,reference,error:Math.abs(actual-reference)})
}
let crossing=0,edges=0,railMiss=0,edgeMiss=0
function probe([x,z],[u,v],offsets,steps,isRail){
 const dx=u-x,dz=v-z,l=Math.hypot(dx,dz)
 for(let j=0;j<=steps;j++)for(const d of offsets){
   const ok=solid(x+dx*j/steps-dz*d/l,z+dz*j/steps+dx*d/l)
   if(isRail){crossing++;if(!ok)railMiss++}
   else{edges++;if(!ok)edgeMiss++}
 }
}
for(const [a,b] of Object.values(site.crossings)){
 probe(a,b,[-.125,-.09375,-.0625,-.03125,0,.03125,.0625,.09375,.125],
   Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])*50),true)
}
for(const [name,line] of Object.entries(site.edges)){
 const offsets=[.25,.30,.40,.60,.80,1,1.5,2].map(t=>name==='west'?-t:t)
 for(let i=1;i<line.length;i++){
   const a=line[i-1],b=line[i]
   probe(a,b,offsets,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])*20),false)
 }
}
console.log(JSON.stringify({root,preview,changed,footprint,bad,transects,crossing,railMiss,edges,edgeMiss}))
assert(footprint>3000&&crossing>23000&&edges>19000)
assert.equal(bad,0,'Missing base asphalt in Village Park')
assert.equal(railMiss,0,'Rail over non-pavement')
assert.equal(edgeMiss,0,'Unpaved bay')
assert(transects.every(a=>a.error<.36),'Review bay widths')
