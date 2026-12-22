// Incremental rebuild from a preserved Rooflines pack. The full generator
// emits the same model directly, without any dependency on a previous app.
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {deflateSync,inflateSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {Model} from '../src/models.js'
import {jones,jonesGround,writeJonesRoof,libraryCell as key} from './jones.mjs'
const src=process.argv[2],dest='Unity/Assets/StreamingAssets/Amherst/'
assert(src,'Specify the original StreamingAssets/Amherst directory')
const world=read(src+'/world.bin'),idx=JSON.parse(read(src+'/index.bin'))
const [a,len]=idx[key],b=a+len,raw=inflateSync(world.subarray(a,b)),at=raw.readUInt32LE()+4
const meta=JSON.parse(raw.subarray(4,at)),pixels=raw.subarray(at,at+288*288*4),faces=raw.subarray(at+pixels.length)
const half=faces.length/2,starts=[0,half],start=12320*36,end=18414*36
const source=Buffer.concat(starts.map(s=>faces.subarray(s+start,s+end)))
assert.equal(createHash('sha256').update(source).digest('hex'),'ebee812c634134497daa060976ee8c505e0d384fdecfd3b14dd9dc63a13efab9','Unexpected storefront. Use full bake.')
const m=new Model()
jones(m)
assert.equal(m.pos.length,m.col.length)
assert(m.pos.every(Number.isFinite)&&m.col.every(Number.isFinite))
jonesGround(meta,pixels)
let tags=Buffer.from(JSON.stringify(meta))
const near=Buffer.concat([Buffer.from(Uint32Array.of(tags.length).buffer),tags,pixels,...starts.flatMap((s,i)=>[
 faces.subarray(s,s+start),Buffer.from(Float32Array.from(i?m.col:m.pos).buffer),faces.subarray(s+end,s+half)])])
const packet=deflateSync(near,{level:3})
for(const e of Object.values(idx))if(e[0]>=b)e[0]+=packet.length-len
idx[key]=[a,packet.length,near.length]
const far=writeJonesRoof()
write(dest+'world.bin',Buffer.concat([world.subarray(0,a),packet,world.subarray(b)]))
write(dest+'index.bin',JSON.stringify(idx))
console.log('Jones Library',m.pos.length/9,'near triangles',far,'far',key,len,'to',packet.length,'bytes')
