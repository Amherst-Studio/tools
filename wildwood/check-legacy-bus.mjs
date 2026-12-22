// From repo root. Default reads the updated Unity staging world. For the
// signed player supply its Contents/Resources/Data/StreamingAssets/Amherst.
// --before checks and replays just this filter on the Grove control.
import assert from 'node:assert/strict'
import {closeSync,openSync,readFileSync as read,readSync} from 'node:fs'
import {join} from 'node:path'
import {inflateSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {Group} from 'three'
import {landmarks} from '../../src/landmarks.js'
import {Model} from '../../src/models.js'
import {terrain} from '../../scripts/terrain.mjs'
import {withoutWildwoodBus} from './legacy-bus.mjs'
const args=process.argv.slice(2),before=args.includes('--before')
const root=args.find(a=>!a.startsWith('--'))||'Unity/Assets/StreamingAssets/Amherst'
const key='0,1'
const sha=b=>createHash('sha256').update(b).digest('hex')
function getMesh(folder,cell){
 const [off,len,size]=JSON.parse(read(join(folder,'index.bin')))[cell]
 const compressed=Buffer.alloc(len),fd=openSync(join(folder,'world.bin'),'r')
 try{assert.equal(readSync(fd,compressed,0,len,off),len)}
 finally{closeSync(fd)}
 const data=inflateSync(compressed)
 assert.equal(data.length,size)
 const geometry=data.subarray(data.readUInt32LE()+4+288*288*4)
 assert.equal(geometry.length%72,0)
 return geometry
}
// The browser landmark builder in both modes must agree with the exact
// standalone source layer, including its original terrain coordinates.
const raw=getMesh('native/data',key),rawHash=sha(raw)
for(const native of [false,true]){
 const model=new Model(),labels=new Group()
 landmarks(model,labels,{i:0,j:1},terrain,native)
 assert.equal(labels.children.length,0)
 assert.equal(model.pos.length,1012*9)
 assert(raw.equals(Buffer.from(Float32Array.from([...model.pos,...model.col]).buffer)),'Fixed layer has changed')
}
assert.equal(withoutWildwoodBus(key,raw).length,0)
assert.equal(sha(raw),rawHash,'Source mutated')
// A changed position, changed color, unrelated trailing triangle or
// partial source must never be dropped under this exception.
for(const offset of [0,raw.length/2,raw.length-1]){
 const changed=Buffer.from(raw);changed[offset]^=1
 assert.throws(()=>withoutWildwoodBus(key,changed),/Unrecognized/)
}
assert.throws(()=>withoutWildwoodBus(key,Buffer.concat([raw,Buffer.alloc(72)])),/Review changed/)
assert.throws(()=>withoutWildwoodBus(key,raw.subarray(0,-72)),/Review changed/)
for(const cell of ['1,1','1,2','2,4','1,7','-3,11','0,2']){
 assert.strictEqual(withoutWildwoodBus(cell,raw),raw)
}
// Count exact per-face matches even if layers have been reordered or the
// body has been only partly deleted. A volume or color mask is unsafe.
const reference=new Set(),positions=new Set()
function visit(mesh,fn){
 const half=mesh.length/2
 for(let p=0;p<half;p+=36){
  const vertices=mesh.toString('base64',p,p+36)
  const colors=mesh.toString('base64',p+half,p+half+36)
  fn(vertices,vertices+colors,p/36)
 }
}
visit(raw,(v,f)=>{reference.add(f);positions.add(v)})
let matches=0,xyz=0,first,last
const current=getMesh(root,key)
assert(current.length>raw.length,'Expected an assembled player world with streets and walks')
visit(current,(v,f,i)=>{
 if(positions.has(v))xyz++
 if(reference.has(f)){matches++;first??=i;last=i}
})
assert.equal(matches,before?1012:0,'Review residual legacy Wildwood faces in assembled world')
assert.equal(xyz,before?1012:0,'Review residual legacy Wildwood vertices in assembled world')
let replay
if(before){
 assert.equal(first,0);assert.equal(last,1011)
 // Preserve the exact Grove position and color streams of the other
 // layers. Additional Wildwood paths and street geometry come later.
 const n=raw.length/2,h=current.length/2
 const retained=Buffer.concat([current.subarray(n,h),current.subarray(h+n)])
 assert.equal(retained.length,14001*72)
 assert.equal(sha(retained),'2f89e840d7bb82e8a93d33f2ac05ac1f23fcb06ce6ed143c86bf0495abae148e')
 function assemble(first){
  const layers=[first,retained]
  return Buffer.concat([...layers.map(b=>b.subarray(0,b.length/2)),...layers.map(b=>b.subarray(b.length/2))])
 }
 assert(assemble(raw).equals(current),'Grove source does not reproduce the control')
 assert(assemble(withoutWildwoodBus(key,raw)).equals(retained),'Unrelated geometry changed during removal')
 replay={preservedTriangles:retained.length/72,preservedBytes:retained.length,preservedHash:sha(retained)}
}
console.log(JSON.stringify({key,root,sourceHash:rawHash,browserMatches:true,removedOnlyIfIdentical:true,
 sourceTriangles:raw.length/72,assembledTriangles:current.length/72,oldPositions:xyz,oldFaces:matches,first,last,replay},null,2))
