// From repo root, run node scripts/court/far-check.mjs --live after packing.
// Default run encodes only the registered roof using the real 3531 generator.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {inflateSync} from 'node:zlib'
import {Model} from '../../src/models.js'
import {property3531} from '../../scripts/court/roof.mjs'
import {courtRoofBytes} from './far.mjs'
const live=process.argv.includes('--live')
const json=f=>JSON.parse(fs.readFileSync(f))
const [record]=json('src/court/sections.json')
const contact=json('src/court/site-contact.json')
const {appendRoof,faces}=property3531(record)
const m=new Model();appendRoof(m)
const resources='Unity/Assets/Resources/',root='Unity/Assets/StreamingAssets/Amherst/'
const name=f=>fs.readFileSync(resources+f+'.bytes')
const slots=new Map([...fs.readFileSync('Unity/Assets/Amherst/Neighborhood.cs','utf8').matchAll(/(-\d+)f=>(\d+)/g)].map(m=>[+m[1],+m[2]]))
assert.equal(slots.get(-10),16)
function index(b){
 assert(b.length%72===0)
 const map=new Map()
 for(let i=0;i<b.length/2;i+=36){
  const pos=b.subarray(i,i+36).toString('hex')
  if(!map.has(pos))map.set(pos,[])
  map.get(pos).push(b.subarray(b.length/2+i,b.length/2+i+36))
 }
 return map
}
function findRoof(label,payload){
 const triangles=index(payload)
 let roof=0,area=0,maxHeight=-Infinity
 for(let i=0;i<faces.length;i++){
  const q=faces[i],pos=Buffer.from(Float32Array.from(q.world.flat()).buffer)
  const colors=triangles.get(pos.toString('hex'))
  assert.equal(colors?.length,1,label+' missing or duplicated roof face '+i)
  assert(colors[0].equals(Buffer.from(Float32Array.from(m.col.slice(i*9,i*9+9)).buffer)),label+' differing slot or UV '+i)
  if(q.tag!=='roof')continue
  roof++
  const [a,b,c]=q.world.map(v=>v.map(Math.fround))
  const projected=((b[2]-a[2])*(c[0]-a[0])-(c[2]-a[2])*(b[0]-a[0]))*.5
  assert(projected>0,'flipped roof normal')
  area+=projected
  maxHeight=Math.max(maxHeight,a[1],b[1],c[1])
 }
 assert(Math.abs(area-record.area_m2)<.01)
 return {roof,all:faces.length,area,maxHeight}
}
const known=courtRoofBytes(record,contact,appendRoof,()=>{},()=>{})
assert.equal(known.length,24+72*faces.length)
assert.equal(faces.length,524)
assert.throws(()=>courtRoofBytes({...record,structure:3532},contact,appendRoof,()=>{},()=>{}),/registration/)
const b=live?name('CourtRoof'):known
assert.equal(b.readInt32LE(0),1)
assert.equal(b.readFloatLE(4),Math.fround(record.anchor[0]))
assert.equal(b.readFloatLE(8),Math.fround(record.anchor[2]))
assert.equal(b.readInt32LE(12),0)
assert.equal(b.readInt32LE(16),-4)
assert.equal(b.readInt32LE(20),b.length-24)
const far=findRoof('far',b.subarray(24))
const colors=b.subarray(24+(b.length-24)/2),materials={}
for(let i=0;i<colors.length;i+=36){
 const id=colors.readFloatLE(i)
 if(id<0){
  assert(slots.has(id),'unsupported texture '+id)
  assert.equal(colors.readFloatLE(i+12),id)
  assert.equal(colors.readFloatLE(i+24),id)
 }
 const slot=id<0?slots.get(id):'RGB'
 materials[slot]=(materials[slot]||0)+1
}
const same=(x,z)=>Math.round(x*10)===1249&&Math.round(z*10)===-4748
const row=(b,start,stride,x,z)=>{let n=0;for(let i=start;i<b.length;i+=stride)if(same(b.readFloatLE(i+x),b.readFloatLE(i+z)))n++;return n}
for(const key of ['Roofscape','Hadley','CivicRoof','BranchRoof','JonesRoof','ShopRoof','CollegeRow']){
 const b=name(key);assert.equal(row(b.subarray(4,4+b.readUInt32LE()*8),0,8,0,4),0,key)
}
const skyline=row(name('Skyline'),0,32,0,8),home=row(name('HomeSites'),8,28,4,8)
assert.equal(skyline,1);assert.equal(home,0)
const shops=name('Storefronts')
let first=8
for(let i=0;i<4;i++)first+=4+shops.readUInt32LE(first)
assert.equal((shops.length-first)/32,shops.readInt32LE(4))
const storefront=row(shops,first,32,4,12)
assert(storefront===0||storefront===1)
if(live){
 const [s,len]=json(root+'index.bin')['0,-4'],fd=fs.openSync(root+'world.bin','r'),page=Buffer.alloc(len)
 try{assert.equal(fs.readSync(fd,page,0,len,s),len)}finally{fs.closeSync(fd)}
 const tile=inflateSync(page),end=4+tile.readUInt32LE(0)
 const [items]=JSON.parse(tile.subarray(4,end))
 assert(!items.some(([id,x,y,z])=>id>=40&&id<=43&&same(x,z)),'near storefront retained')
 const near=findRoof('near',tile.subarray(end+288*288*4))
 assert.deepEqual(near,far)
 const source=fs.readFileSync('Unity/Assets/Amherst/Skyline.cs','utf8')
 assert.match(source,/ReadRooflines\("CourtRoof",homes,true\);[\s\S]*ReadStorefronts\(homes\);[\s\S]*(?:if\(homes\.Contains\(Address\(f\[i\],f\[i\+2\]\)\)\)continue;|var address=Address\(f\[i\],f\[i\+2\]\);\s*if\(address==PorchAddress\)\{[^{}]*porchRecords\+\+;\s*\}\s*if\(homes\.Contains\(address\)\)continue;)/)
 assert.match(source,/if\(!homes.Add\(key\)\)continue;/)
 assert.match(source,/Distance\(previous,block.Key\)>FarCells\|\|active.ContainsKey\(block.Key\)/)
 assert((b.length-24)/72>524)
}
console.log({mode:live?'live pack':'roof envelope',bytes:b.length,faces:(b.length-24)/72,far,materials,skyline,storefront,home})
