// Inspect the assets that ship, independently of the compiler's report.
import {readFileSync as read,mkdirSync,writeFileSync as write} from 'node:fs'
import {loadImage,createCanvas} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
const r='Unity/Assets/Resources/',a='Unity/Assets/StreamingAssets/Amherst/'
const readFile=name=>read(r+name+'.bytes')
const sky=readFile('Skyline'),sites=readFile('HomeSites'),kit=readFile('HomeElevations')
const sills=read(a+'sills.bin'),pitches=new Map(),entries=new Set()
const pos=(x,z)=>Math.round(x*10)+','+Math.round(z*10)
for(let i=8+sills.readInt32LE(4);i<sills.length;i+=28){
 entries.add([sills.readInt32LE(i),sills.readInt32LE(i+4)].join())
}
for(let i=0;i<sky.length;i+=32)if(sky.readFloatLE(i+28)===1){
 const key=pos(sky.readFloatLE(i),sky.readFloatLE(i+8))
 pitches.set(key,(pitches.get(key)??0)+1)
}
assert.equal(sites.toString('ascii',0,4),'HSE1')
const n=sites.readInt32LE(4),block=new Set(),variants=new Set(),unique=new Set()
assert.equal(sites.length,8+28*n)
assert.equal(entries.size,n)
for(let i=8;i<sites.length;i+=28){
 const [id,x,z,yaw,sx,sy,sz]=new Float32Array(sites.buffer,sites.byteOffset+i,7)
 assert(Number.isInteger(id)&&(id>=24&&id<38||id>=50&&id<64))
 assert([x,z,yaw,sx,sy,sz].every(Number.isFinite)&&sx>0&&sz>0&&sy===1)
 const key=pos(x,z)
 assert(entries.delete(key)&&pitches.get(key)===1,key)
 block.add([Math.floor(x/144),Math.floor(z/144)].join())
 variants.add(id);unique.add(key)
}
assert.equal(unique.size,n);assert.equal(variants.size,28)
const cherry=readFile('Cherry')
let bespoke=0
for(let i=4;i<4+cherry.readUInt32LE()*8;i+=8)
 if(unique.has(pos(cherry.readFloatLE(i),cherry.readFloatLE(i+4))))bespoke++
assert.equal(bespoke,8)
assert.equal(kit.toString('ascii',0,4),'HLO1')
assert.equal(kit.readUInt32LE(4),variants.size)
let at=8,low=0,full=0
const detail=read(a+'kit.bin'),counts=[]
for(let i=0;i<detail.length;){
  const size=detail.readUInt32LE(i)
  counts.push(size/72);i+=size+4
}
for(let slot=0;slot<28;slot++){
 const raw=kit.readUInt32LE(at);at+=4
 const reference=counts[slot+(slot<14?24:36)]
 assert(raw>30&&raw<reference*.1)
 let high=-1,width=0,front=0
 for(let i=0;i<raw*3;i++){
   const [x,y,z,u,v]=new Float32Array(kit.buffer,kit.byteOffset+at,5);at+=20
   assert([x,y,z,u,v].every(Number.isFinite))
   const j=slot%14
   assert.equal(Math.floor(u*4),j%4);assert.equal(Math.floor((1-v)*4),Math.floor(j/4))
   high=Math.max(high,y);front=Math.max(front,z);width=Math.max(width,Math.abs(x))
 }
 assert(Math.abs(high-(slot%14<7?8.094:10.814))<.005)
 assert(Math.abs(width-8.36)<.002)
 assert(front<7.58&&(slot<14?front>=7.56:front<6.04))
 low+=raw;full+=reference
}
assert.equal(at,kit.length)
const tex=await loadImage(r+'HomePaint.png')
assert.equal(tex.width,2048);assert.equal(tex.height,2048)
const valley=await loadImage(r+'DistantStreets.jpg')
assert.equal(valley.width,8192);assert.equal(valley.height,8192)
const canvas=createCanvas(512,512),ctx=canvas.getContext('2d')
ctx.drawImage(valley,0,0,512,512)
const bytes=ctx.getImageData(0,0,512,512).data
let valid=0
for(let i=0;i<bytes.length;i+=4)if(bytes[i]>25&&bytes[i+1]>30)valid++
assert(valid>512*512*.99)
const stats={sites:n,blocks:block.size,bespoke,variants:variants.size,full,low}
mkdirSync('output/houseline-study',{recursive:true})
write('output/houseline-study/checked.json',JSON.stringify(stats,null,2)+'\n')
console.log('Residential distance models',stats)
