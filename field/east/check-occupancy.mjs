// Reproduce only the cell-level dependencies of architecture.mjs for 4571.
// Signed turf from 1078 is intentionally distinct from new vehicle coverage.
// No resource writes. Run from root against the packed player.
import {readFileSync as read,openSync,readSync,closeSync} from 'node:fs'
import {inflateSync, inflateRawSync} from 'node:zlib'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const roots=['.source-versions/ridgewalk-release-01',process.argv[2]||'.']
const src=x=>import(pathToFileURL(resolve('scripts',x)))
const {protectWalk}=await src('curb-margins.mjs')
const S='Unity/Assets/StreamingAssets/Amherst/',R='Unity/Assets/Resources/',key='4,-8'
const cell=(s,root)=>{
 const [i,n]=JSON.parse(read(resolve(root,s+'index.bin')))[key]
 const f=openSync(resolve(root,s+'world.bin'),'r'),d=Buffer.alloc(n)
 try{assert.equal(readSync(f,d,0,n,i),n)}finally{closeSync(f)}
 const b=inflateSync(d)
 const j=b.readUInt32LE()+4
 return {meta:JSON.parse(b.subarray(4,j)),pixels:b.subarray(j,j+288**2*4)}
}
const base=cell('native/data/','.')
const prior=cell(S,roots[0]), now=cell(S,roots[1])
const {fitCherryContacts}=await src('homeward/porch-contact.mjs')
const {planFor}=await src('home-plan.mjs')
const {transformHomes}=await src('house-sites.mjs')
const data=await Promise.all(roots.map(root=>import(pathToFileURL(resolve(root,'scripts/loop-sites.mjs')))))
for(const [idx,{loopBoxes}] of data.entries()){
 const meta=structuredClone(base.meta)
 transformHomes(key,meta)
 meta[1]=meta[1].flatMap(loopBoxes)
 fitCherryContacts(meta,planFor)
 assert.deepEqual(meta[1],[prior,now][idx].meta[1].slice(0,meta[1].length))
}
const probes=data.map(({loopSites,loopGarden},i)=>{
 const key='705.4,-1016.6', d=loopSites.get(key).drive, masks=[d.surface,d.surface.walk].map(s=>{
  const samples=new Set()
  for(const [[x,z],[u,v],[a,b]]of s.triangles)protectWalk([x,0,z,u,0,v,a,0,b],0,(i,j)=>samples.add((j+2304+1)*290+(i-1152+1)))
  return samples
 })
 const bio=new Set(),visible=new Set(),turf=Buffer.from([146,155,67])
 for(let k=0;k<288**2;k++){
   const x=576+(k%288+.5)/2,z=-1152+(Math.floor(k/288)+.5)/2
   if(loopGarden(x,z)){bio.add(k); if(base.pixels.subarray(k*4,k*4+3).equals(turf))visible.add(k)}
 }
 const walk=read(resolve(roots[i],S+'walks.bin')),curb=read(resolve(roots[i],R+'CurbMargins.bytes'))
 let rgba,rg=Buffer.alloc(290**2*2)
 for(let j=8;j<8+walk.readUInt32LE(4)*12;j+=12){
    if(walk.readInt16LE(j)===4&&walk.readInt16LE(j+2)===-8){
      const a=walk.readUInt32LE(j+4);rgba=inflateRawSync(walk.subarray(a,a+walk.readUInt32LE(j+8)))
    }
 }
 for(let j=4;j<curb.length;){
  const end=j+8+curb.readUInt32LE(j+4)
  if(curb.readInt16LE(j)===4&&curb.readInt16LE(j+2)===-8){
    for(let q=j+8;q<end;){const from=curb.readUInt32LE(q),size=curb.readUInt16LE(q+4);curb.copy(rg,from*2,q+6,q+6+size*2);q+=6+size*2}
  }
  j=end
 }
 const packed=new Set()
 for(let k=0;k<290**2;k++){assert.equal(rg.readUInt16LE(k*2),rgba.readUInt16LE(k*4));if(rg[k*2+1]&1)packed.add(k)}
 return {bio,visible,drive:masks[0],walk:masks[1],packed}
})
const [a,b]=probes
assert.deepEqual(prior.pixels,now.pixels)
assert.deepEqual(b.bio,a.bio,'5 m lawn footprint drift')
assert.deepEqual(b.visible,a.visible,'legacy turf material')
assert.equal(b.visible.size,27629)
assert.equal(a.drive.size,523)
assert.equal(b.drive.size,544)
assert.equal(a.walk.size,135)
assert.equal(b.walk.size,125)
assert.equal(a.drive.difference(b.drive).size,0,'released 1078 samples')
assert.equal(a.drive.difference(a.packed).size,0,'historical 1078 mask gaps')
assert.equal(b.drive.difference(b.packed).size,0,'1078 mask gaps')
assert.deepEqual(a.packed.union(b.drive),b.packed,'unexpected low-bit G changes')
assert.equal(b.packed.size-a.packed.size,21)
// Loop footpaths are painted and stamped on YardSurface. Blindly applying
// the asphalt mask to 2427 would also clear two retained garden shrubs.
const plants=JSON.parse(read(resolve(roots[1],R+'LoopPlants.json')))
const stamped=(set,x,z)=>set.has((1+Math.floor((z+1152)*2))*290+1+Math.floor((x-576)*2))
const shadows={plantings:[],yard:[],orchard:[]}
for(const [j,[,x,,z]] of plants.plantings.entries()) if(stamped(b.walk,x,z)&&!stamped(b.packed,x,z))shadows.plantings.push(j)
for(const [id,x,z] of plants.lots.trees) if(stamped(b.walk,x,z)&&!stamped(b.packed,x,z))shadows.yard.push(id)
for(const [j,[x,z,h]] of plants.orchard.entries()) if(h>6&&stamped(b.walk,x,z)&&!stamped(b.packed,x,z))shadows.orchard.push(j)
assert.deepEqual(shadows,{plantings:[2,94],yard:[],orchard:[]})
console.log('4,-8 source collision chain, 27629 turf samples, 544 occupied 1078 samples. 21 newly occupied. Kept brushes 2 and 94 beside 2427.')
