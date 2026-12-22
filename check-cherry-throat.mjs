// Read the compiled terrain page, not a model viewer. Optional --preview
// applies the same stamp in memory without changing any game file.
import {openSync,closeSync,readFileSync as read,readSync} from 'node:fs'
import {join} from 'node:path'
import {inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {southReturn,paveSouthReturn} from './cherry-throat.mjs'
const args=process.argv.slice(2),preview=args.includes('--preview')
const root=args.find(a=>a!=='--preview')||'Unity/Assets/StreamingAssets/Amherst'
const key='4,-8',tile=JSON.parse(read(join(root,'index.bin')))[key]
const [at,n,size]=tile,compressed=Buffer.alloc(n),file=openSync(join(root,'world.bin'),'r')
try{assert.equal(readSync(file,compressed,0,n,at),n)}finally{closeSync(file)}
const raw=inflateSync(compressed),first=raw.readUInt32LE()+4,pixels=raw.subarray(first,first+288*288*4)
assert.equal(raw.length,size)
const [name,,loop]=JSON.parse(read(join(root,'routes.bin'))).roads[717]
assert.equal(name,'Cherry Lane')
assert.deepEqual(loop,JSON.parse(read('native/data/routes.bin')).roads[717][2])
const widths=JSON.parse(read('Unity/Assets/Resources/RoadRules.json')).profile[717][3]
assert.ok(widths.slice(-40).every(v=>Math.abs(v-7.3152)<.0001))
const {sample,polygon}=southReturn(loop)
assert.equal(sample.length,85)
const before=Buffer.from(pixels)
const count=preview?paveSouthReturn(key,pixels,loop):0
assert.equal(paveSouthReturn(key,Buffer.from(pixels),loop),0,'South return missing in world.bin')
for(let i=3;i<pixels.length;i+=4)assert.equal(pixels[i],before[i])
function solid(x,z){
 const k=4*(Math.floor((x-576)*2)+288*Math.floor((z+1152)*2))
 assert(pixels[k]>=79&&pixels[k]<=89&&pixels[k+1]===86&&pixels[k+2]===101,'Non-paved sample at '+[x,z])
}
let covered=0,area=0,checked=0,length=0
for(let [i,[x,z]] of polygon.entries()){
 const [a,b]=polygon[(i+1)%polygon.length]
 area+=(x*b-z*a)/2
}
assert(Math.abs(Math.abs(area)-99.13584)<.002)
for(let x=634.25;x<651;x+=.5)for(let z=-1092.75;z< -1074;z+=.5){
 let winding=0
 for(let [i,[a,b]] of polygon.entries()){
   const [c,d]=polygon[(i+1)%polygon.length]
   if((b>z)===(d>z))continue
   if((x-a)<(c-a)*(z-b)/(d-b))winding+=d>b?1:-1
 }
 if(winding){solid(x,z);covered++}
}
assert.equal(covered,397)
for(let i=1;i<sample.length;i++){
 const [x,z]=sample[i-1],dx=sample[i][0]-x,dz=sample[i][1]-z,l=Math.hypot(dx,dz)
 for(let j=0;j<10;j++)for(const s of [.25,.28,.33,.36,.40,.50,.70,.90,1.3,1.7,2,2.5,3]){
   solid(x+dx*j/10+dz/l*s,z+dz*j/10-dx/l*s)
   checked++
 }
 length+=l
}
assert(Math.abs(length-16.87583)<.001)
assert.equal(checked,10920)
console.log(JSON.stringify({source:root,preview,count,covered,checked,length}))
