// Verify the detailed roof triangles and distant instances in the built data
// independently of the compiler, including Z convention and terrain origin.
import {readFileSync as read} from 'node:fs'
import {inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {steps,facades} from './district-plan.mjs'
import audit from '../src/downtown-roofs.json' with {type:'json'}
import manifest from '../src/downtown-tiles.json' with {type:'json'}
import {terrain} from './terrain.mjs'
const source='Unity/Assets/StreamingAssets/Amherst/'
const index=JSON.parse(read(source+'index.bin')),data=read(source+'world.bin')
const far=read('Unity/Assets/Resources/Skyline.bytes'),sky=new Map()
for(let i=0;i<far.length;i+=32){
 const x=far.readFloatLE(i),z=far.readFloatLE(i+8)
 sky.set([Math.round(x*10),Math.round(z*10)].join(),far.readFloatLE(i+4)+far.readFloatLE(i+20))
}
assert.equal(manifest.project,audit.source)
assert.equal(manifest.blocks.length,68)
assert.equal(audit.results.length,100)
let n=0,estimated=0,jones=0
for(const {x,z,median,status,q90,q10,area,samples} of audit.results){
 if(status==='custom')continue
 const cell=Math.floor(x/144)+','+Math.floor(z/144)
 const [start,size]=index[cell],file=inflateSync(data.subarray(start,start+size))
 const end=file.readUInt32LE()+4
 const [,blocks]=JSON.parse(file.subarray(4,end))
 const poly=blocks.find(r=>r[0]===x&&r[1]===z)?.[5]
 assert(poly?.length,cell+' footprint')
 if(x===-486.1&&z===1529.1){
   // The original complex roof was a flat cap. Check the actual
   // gambrel breaks and chimney caps in both rendering ranges.
   const ridge=read('Unity/Assets/Resources/JonesRoof.bytes')
   assert.equal(ridge.readUInt32LE(),1)
   assert.equal(ridge.readInt32LE(12),-4)
   assert.equal(ridge.readInt32LE(16),10)
   assert.equal(ridge.readUInt32LE(20),ridge.length-24)
   assert(Math.abs(x-ridge.readFloatLE(4))<.001&&Math.abs(z-ridge.readFloatLE(8))<.001)
   for(const packet of [file.subarray(end+288*288*4),ridge.subarray(24)]){
     const measured=new Set()
     for(let k=0;k<packet.length/2;k+=12){
       const a=packet.readFloatLE(k)+484.35,b=packet.readFloatLE(k+8)-1550.35
       const u=a*Math.cos(.038)-b*Math.sin(.038),v=a*Math.sin(.038)+b*Math.cos(.038)
       measured.add([u,packet.readFloatLE(k+4),v].map(q=>Math.round(100*q+.0005)).join())
     }
     for(let s of [-1,1])for(let p of [[978*s,1319,28],[978*s,1699,-281],[978*s,1843,-698],
       [891*s+84,2137,-616],[-82,1282,-2541]])assert(measured.has(p.join()),'Jones profile '+p)
   }
   jones++
   continue
 }
 const skyHeight=sky.get([Math.round(x*10),Math.round(z*10)].join())
 if(status==='accepted'){
   assert(q90-q10<=2.22&&samples>=Math.max(75,area*.85-.1))
   assert(Math.abs(skyHeight-terrain(x,z)-median)<.002,cell+' elevation')
   n++
 }else estimated++
 const pos=end+288*288*4,limit=pos+(file.length-pos)/2
 const corners=new Set(),rear=new Set()
 const step=facades.has([x,z].join())?steps.get(x):null
 if(step)for(let k=pos;k<limit;k+=12)if(Math.abs(file.readFloatLE(k+4)-step[2])<.002)
   rear.add([Math.round(file.readFloatLE(k)*10),Math.round(file.readFloatLE(k+8)*10)].join())
 for(let k=pos;k<limit;k+=12)if(Math.abs(file.readFloatLE(k+4)-skyHeight)<.002)
   corners.add(Math.round(file.readFloatLE(k)*10)+','+Math.round(file.readFloatLE(k+8)*10))
 let matches=0
 for(let k=0;k<poly.length;k+=2)
   if(corners.has(Math.round(poly[k]*10)+','+Math.round(poly[k+1]*10)))matches++
 if(step){
   let rearMatches=0
   for(let k=0;k<poly.length;k+=2)
     if(rear.has([Math.round(poly[k]*10),Math.round(poly[k+1]*10)].join()))rearMatches++
   assert(matches>=2&&rearMatches>=2&&matches+rearMatches>=4,'terraced roof '+[x,z,matches,rearMatches])
 }else assert(matches>=3,'roofline mismatch at '+[x,z,skyHeight,matches])
}
assert.equal(n,23)
assert.equal(jones,1)
console.log('Downtown roof and skyline geometry matches for',n,'lidar estimates and',estimated,'other buildings')
