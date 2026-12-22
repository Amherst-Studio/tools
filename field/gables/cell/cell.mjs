// Cherry Lane 4591, world directory and one collision cell. Run from the
// repository root with Node 22.23.3. Default mode writes nothing.
// --emit DIR writes a compact cell, new directory, manifest.
// --assemble DIR streams a new world + index into unused names only.
// --verify DIR checks a completed pair. DIR directly contains the two files.
// --registry PATH supplies the *source* of a staged scripts/loop-sites.mjs.
import {openSync,closeSync,readFileSync as read,readSync,writeFileSync as write,
        existsSync,statSync,fsyncSync,writeSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {registerHooks} from 'node:module'
import {deflateSync,inflateSync,inflateRawSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const {values:opts}=parseArgs({options:Object.fromEntries(
  ['emit','assemble','verify','registry'].map(k=>[k,{type:'string'}]))})
assert([opts.emit,opts.assemble,opts.verify].filter(Boolean).length<=1,'Use one mode')
const S='Unity/Assets/StreamingAssets/Amherst',B='.source-versions/bend-release-01'
const key='5,-8',old=join(B,S),pixels=288*288*4
const pin={
  native:{index:'ae87442069a71e82ab3e8caadfb4ff62d1739080020c1deb0af4b980ca442f6a',world:'1898214b02c0bf1d29cc41c3944a38f27ab5fefd0a148f4eccf52b6f311491b0'},
  before:{index:'66d4d902da055ca10ed2239557939ac093cd0f0779ad0415af17db6ee11adddb',world:'fe3050731271cc2bc291727be4fdb162d1986f967ab74a6ded6dc6583beabdd2'},
  after:{index:'20c928fb08049871625e82fd9693fdb5a7eab55ca1d47fd653fc3027cc8094d7',world:'5feaea5dd85ae2a93b871aff20911721bbcf250d80eea63c1a5cccccdf881878'},
  zlib:'43e4d2245b332555f7507d660a392bbd4a8f71ad55e3a2658269393b8c14eb63',
  raw:'1c0c4debf307a70b65509460a2a43691d3f8569be6e0289205f00b88472e9eeb'
}
const json=v=>Buffer.from(JSON.stringify(v))
const sha=x=>createHash('sha256').update(x).digest('hex')
const url=file=>pathToFileURL(resolve(file)).href
function tile(root,index){
 const [at,n,m]=index[key],b=Buffer.alloc(n),fd=openSync(join(root,'world.bin'),'r')
 try{assert.equal(readSync(fd,b,0,n,at),n)}finally{closeSync(fd)}
 return {...decode(b,m),b}
}
function decode(b,m){
 const raw=inflateSync(b)
 // Replay WorldData.Read: skip CMF/FLG, inflate to the directory's size,
 // consume a little-endian UTF8 length, pixels, then paired float arrays.
 assert(inflateRawSync(b.subarray(2)).equals(raw))
 assert.equal(raw.length,m)
 const n=raw.readUInt32LE(),head=raw.subarray(4,4+n),meta=JSON.parse(head)
 assert(json(meta).equals(head))
 const payload=raw.subarray(4+n),geo=payload.subarray(pixels)
 assert.equal(geo.length,m-4-n-pixels)
 assert.equal(geo.length%72,0)
 return {raw,head,meta,payload,geo}
}
function directory(root,pin){
 const index=read(join(root,'index.bin'))
 assert.equal(sha(index),pin.index)
 const table=JSON.parse(index)
 assert.equal(length(table),statSync(join(root,'world.bin')).size)
 return table
}
function length(table){
 let count=0,bytes=0
 for(const [off,n,m] of Object.values(table)){
   assert.equal(off,bytes,'non-contiguous index')
   assert(n>0&&m>=4+pixels)
   bytes+=n;count++
 }
 assert.equal(count,32700)
 return bytes
}
// At most one 1 MiB source slab. Every retained byte goes to both digests.
function stream(root,swap=null,out=null){
 const fd=openSync(join(root,'world.bin'),'r'),buf=Buffer.allocUnsafe(1<<20)
 const before=createHash('sha256'),after=createHash('sha256')
 let pos=0,bytes=0
 const push=b=>{
   if(out!==null)for(let i=0;i<b.length;){
      const n=writeSync(out,b,i,b.length-i);assert(n>0);i+=n
   }
   after.update(b);bytes+=b.length
 }
 function span(end,keep){
   while(pos<end){
      const n=readSync(fd,buf,0,Math.min(buf.length,end-pos),pos);assert(n>0)
      const slice=buf.subarray(0,n)
      before.update(slice);if(keep)push(slice);pos+=n
   }
 }
 try{
   if(swap){
      span(swap.at,true);span(swap.at+swap.len,false);push(swap.b)
   }
   span(statSync(join(root,'world.bin')).size,true)
 }finally{closeSync(fd)}
 return {input:before.digest('hex'),world:after.digest('hex'),bytes}
}
const N='native/data',native=directory(N,pin.native),prior=directory(old,pin.before)
assert.equal(stream(N).input,pin.native.world)
const source=tile(N,native),frozen=tile(old,prior)
assert.deepEqual(prior[key],[35296168,16066,367949])
assert(deflateSync(frozen.raw,{level:3}).equals(frozen.b),'Use Node 22.23.3 for Bend zlib')
const {transformHomes}=await import(url('scripts/house-sites.mjs'))
const original=await import(url(join(B,'scripts/loop-sites.mjs')))
const target=url('scripts/loop-sites.mjs')
const hook=opts.registry&&registerHooks({load(name,ctx,next){
  return name===target?{format:'module',shortCircuit:true,source:read(opts.registry,'utf8')}:next(name,ctx)
}})
let next
try{next=await import(target)}finally{hook?.deregister()}
const {solids4591}=await import(url('scripts/field/bend/house.mjs'))
// Replay architecture.mjs on the original unsplit native placeholders.
function city(registry){
 const meta=structuredClone(source.meta)
 transformHomes(key,meta)
 meta[1]=meta[1].flatMap(registry.loopBoxes)
 return meta
}
assert.deepEqual(city(original),frozen.meta)
const meta=city(next),slots=solids4591()
const expected=structuredClone(frozen.meta)
assert.deepEqual(expected[1].slice(4),JSON.parse(read('scripts/field/stroll/next/plan.json')).sites[4591].physical.oldBoxes.map(a=>a[1]))
expected[1].splice(4,2,...slots)
assert.deepEqual(meta,expected,'4591 solids only. Confirm loop-sites registration.')
assert.equal(slots[0][5].length,44);assert.equal(slots.length,4)
// Changing this lot must not move the 5 m landcover mask in either cell.
let garden=0
for(const x0 of [576,720])for(let k=0;k<288*288;k++){
 const x=x0+(k%288+.5)/2,z=-1152+(Math.floor(k/288)+.5)/2
 const a=original.loopGarden(x,z)
 assert.equal(next.loopGarden(x,z),a)
 if(a)garden++
}
const h=json(meta),prefix=Buffer.alloc(4);prefix.writeUInt32LE(h.length)
const raw=Buffer.concat([prefix,h,frozen.payload]),b=deflateSync(raw,{level:3})
const now=decode(b,raw.length)
assert.deepEqual(now.meta,expected)
assert(now.payload.equals(frozen.payload))
assert.equal(sha(raw),pin.raw);assert.equal(sha(b),pin.zlib)
const [at,len]=prior[key],delta=b.length-len,swap={at,len,b}
const index=structuredClone(prior)
let shifted=0
for(const [name,row] of Object.entries(index)){
 if(name===key)index[name]=[at,b.length,raw.length]
 else if(row[0]>at){row[0]+=delta;shifted++}
}
assert.deepEqual(index[key],[35296168,16818,368960])
const dir=json(index)
const dry=stream(old,swap)
assert.equal(dry.input,pin.before.world);assert.equal(dry.world,pin.after.world)
assert.equal(sha(dir),pin.after.index);assert.equal(length(index),dry.bytes)
const manifest={key,prior:prior[key],projected:index[key],delta,shifted,garden,
  cellBytes:b.length,metadataBytes:h.length,pixels,geometryBytes:now.geo.length,triangles:now.geo.length/72,
  pixelsSha:sha(now.payload.subarray(0,pixels)),geometrySha:sha(now.geo),
  worldBytes:dry.bytes,indexBytes:dir.length,sha256:pin}
function verify(root){
 const found=directory(root,pin.after)
 assert.deepEqual(found,index)
 assert(tile(root,found).b.equals(b))
 assert.equal(stream(root).input,pin.after.world)
 console.log('Verified assembled stream',root)
}
function fresh(root,names){
 assert(statSync(root).isDirectory())
 for(const name of names)assert(!existsSync(join(root,name)),'Destination must be unused: '+join(root,name))
}
if(opts.emit){
 const dest=opts.emit
 fresh(dest,['5,-8.zlib','index.bin','manifest.json'])
 write(join(dest,'5,-8.zlib'),b,{flag:'wx'})
 write(join(dest,'index.bin'),dir,{flag:'wx'})
 write(join(dest,'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'})
 assert(read(join(dest,'5,-8.zlib')).equals(b))
 assert(read(join(dest,'index.bin')).equals(dir))
}
if(opts.assemble){
 const dest=opts.assemble
 fresh(dest,['world.bin','index.bin'])
 const out=openSync(join(dest,'world.bin'),'wx')
 try{assert.deepEqual(stream(old,swap,out),dry);fsyncSync(out)}finally{closeSync(out)}
 write(join(dest,'index.bin'),dir,{flag:'wx'})
 verify(dest)
}
if(opts.verify)verify(opts.verify)
console.log(JSON.stringify(manifest,null,2))
