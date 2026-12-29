// Run from workspace root against assets-buildings-2. Only the nearside
// frontage meshes change. Keep the original surveyed roofs, far skyline,
// road overlays, collision records and every other compressed tile intact.
// node scripts/photo-shops.mjs <base-map-folder> <new-empty-output-folder>
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {inflateSync,deflateSync} from 'node:zlib'
import {Model} from '../src/models.js'
import map from './map-native.mjs'
import {districtFront} from './district.mjs'
import {terrain} from './terrain.mjs'
import {roofline} from './roofline.mjs'

// Anchor, position offset, colour offset, byte length of each stream,
// SHA-256 over both original slices. Fail closed on a different town.
const fronts=[
 [-431.7,1696.3,2817017,7931249,155952,'1b0fa6d97e5f27a1f89d6884a73594b279dc0f8055001a2fb19e85c9bf40dd7c'],
 [-422.1,1676.6,3305321,8419553,102456,'488546778e865f1ed07bf52506527ad58d63fc134b1e4d4f7e70756fd0eac56c'],
 [-433.1,1664.2,336302,1112318,200052,'f8aca9cfe73fdd0f26f3f29e7aae1e8e8725d0ef8af8278a523fbd245ffb0e51'],
 [-421.7,1645.2,3082193,8196425,223128,'8ca02555029b0c4a82e1caac57e331c709b89f2910343c3c3c3d1a5547d43130'],
 [-424.9,1627.6,2972969,8087201,109224,'93454f2d186144128ef44a327c306c4f22d76e17f84dfe11e5adea77548ab9fa']
]
const [source,out]=process.argv.slice(2)
assert(source&&out&&resolve(source)!==resolve(out))
const index=JSON.parse(readFileSync(join(source,'index.bin')))
const world=readFileSync(join(source,'world.bin'))
const floats=a=>Buffer.from(Float32Array.from(a).buffer)
function entrances(p,c){
 const faces=[]
 for(let i=0;i<p.length;i+=36)
  if(c.readFloatLE(i)===-4&&c.readFloatLE(i+4)>=3000)
    faces.push(p.subarray(i,i+36),c.subarray(i,i+36))
 assert(faces.length)
 return Buffer.concat(faces)
}
const tiles=new Map()
for(const [x,z,p,c,n,sha] of fronts){
 const key=[Math.floor(x/144),Math.floor(z/144)].join()
 const [start,size,len]=index[key]
 if(!tiles.has(key))tiles.set(key,{raw:inflateSync(world.subarray(start,start+size)),changes:[]})
 const {raw,changes}=tiles.get(key)
 const header=4+raw.readUInt32LE()+288*288*4
 assert.equal(raw.length,len)
 assert.equal(c-p,(len-header)/2)
 assert(p>=header&&c+n<=len&&(p-header)%36===0)
 const oldP=raw.subarray(p,p+n),oldC=raw.subarray(c,c+n)
 assert.equal(createHash('sha256').update(oldP).update(oldC).digest('hex'),sha)
 const b=map.buildings.find(a=>a[0]===x&&a[1]===z)
 const m=new Model()
 assert(districtFront(m,b,terrain(x,z)+roofline(x,z,b[5]).height))
 assert(m.pos.length===m.col.length&&m.pos.length%9===0&&m.pos.every(Number.isFinite)&&m.col.every(Number.isFinite))
 const pos=floats(m.pos),col=floats(m.col)
 assert(entrances(oldP,oldC).equals(entrances(pos,col)),'Entry moved at '+x)
 changes.push([p,n,pos],[c,n,col])
 console.log(x,z,n/36,'->',pos.length/36,'triangles')
}
let offset=0,original=0
const chunks=[]
for(const [key,info] of Object.entries(index).sort((a,b)=>a[1][0]-b[1][0])){
 const [at,bytes,len]=info
 assert.equal(at,original)
 let chunk=world.subarray(at,at+bytes),length=len
 if(tiles.has(key)){
  const {raw,changes}=tiles.get(key)
  let cursor=0
  const parts=[]
  for(const [p,n,data] of changes.sort((a,b)=>a[0]-b[0])){
   assert(p>=cursor)
   parts.push(raw.subarray(cursor,p),data)
   cursor=p+n
  }
  const next=Buffer.concat([...parts,raw.subarray(cursor)])
  chunk=deflateSync(next)
  length=next.length
  assert(inflateSync(chunk).equals(next))
 }
 chunks.push(chunk)
 index[key]=[offset,chunk.length,length]
 original+=bytes
 offset+=chunk.length
}
assert.equal(original,world.length)
mkdirSync(out,{recursive:true})
writeFileSync(join(out,'world.bin'),Buffer.concat(chunks),{flag:'wx'})
writeFileSync(join(out,'index.bin'),JSON.stringify(index),{flag:'wx'})
