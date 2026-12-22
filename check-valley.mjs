// Independently verify the whole indexed layer and its agreement with the
// cooked surface. Optional first argument points to a saved pre-extension
// StreamingAssets/Amherst directory for a geography regression test.
import {readFileSync as read} from 'node:fs'
import {inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
const root='Unity/Assets/StreamingAssets/Amherst/'
const from=dir=>({world:read(dir+'world.bin'),cells:JSON.parse(read(dir+'index.bin'))})
const now=from(root)
const origin=process.argv[2]?process.argv[2]+'/':null
const before=origin?from(origin):null
if(before){
  for(const item of ['routes','survey','reservoirs','heights']){
     assert(read(origin+item+'.bin').equals(read(root+item+'.bin')),item+' changed')
  }
  console.log('Unchanged road graph, survey, reservoir pages and elevation file.')
}
const buf=read('Unity/Assets/Resources/ValleyTrees.bytes')
assert.equal(buf.toString('ascii',0,4),'OAK1')
assert.equal(buf.readUInt16LE(4),218)
assert.equal(buf.readUInt16LE(6),150)
assert.equal(buf.length,8+32700*288)
const core=JSON.parse(read('native/data/cover.json')),land=read('native/data/cover.bin')
assert.equal(Object.keys(core).length,32700)
assert.equal(Object.keys(now.cells).length,32700)
function decode(source,key){
 const [pos,n,size]=source.cells[key],data=inflateSync(source.world.subarray(pos,pos+n))
 assert.equal(size,data.length)
 const a=data.readUInt32LE()+4,b=a+288*288*4
 return {meta:data.subarray(4,a),paint:data.subarray(a,b),mesh:data.subarray(b)}
}
let woods=0,pine=0,same=0,metaDiff=0,meshDiff=0,raw=0,occupied=0,old=0
const places=new Map([['17,-27',0],['17,-24',0],['-2,-20',0],['4,-8',0],['98,79',0],['107,-29',0],['-16,10',0]])
for(let j=0;j<150;j++)for(let i=0;i<218;i++){
 const key=(i-72)+','+(j-59),[pos,n]=core[key]
 const c=inflateSync(land.subarray(pos,pos+n))
 const page=decode(now,key)
 if(before?.cells[key]){
    old++
    const prev=decode(before,key)
    const a=prev.meta.equals(page.meta),b=prev.mesh.equals(page.mesh)
    if(!a)metaDiff++
    if(!b)meshDiff++
    if(a&&b)same++
 }
 const offset=8+(i+218*j)*288
 let count=0
 for(let p=0;p<144;p++){
   const v=buf[offset+p*2],t=buf[offset+p*2+1]
   if(!t){assert.equal(v,0);continue}
   assert((v&15)<12&&(v>>4)<12&&(t&127)>=11&&(t&127)<=103)
   const x=p%12*12+(v&15),z=Math.floor(p/12)*12+(v>>4)
   const k=(x*2+1+(z*2+1)*288)*4
   const cls=c[x+z*144]
   assert(cls===9||cls===10||cls===13,key+' nonwoodland')
   assert.equal(cls===10,!!(t&128))
   assert(page.paint[k]===146&&page.paint[k+1]===155&&page.paint[k+2]===67&&page.paint[k+3]===cls,key+' painted feature')
   if(t&128)pine++
   count++
 }
 if(count)occupied++
 woods+=count
 raw+=c.length
 if(places.has(key))places.set(key,count)
}
console.log({raw,woods,pine,occupied,locations:Object.fromEntries(places)})
if(before){
 console.log({old,same,metaDiff,meshDiff})
 assert.equal(old,Object.keys(before.cells).length)
 assert.equal(old,same)
}
assert(woods>2450000&&pine>500000&&places.get('17,-27')>0)
