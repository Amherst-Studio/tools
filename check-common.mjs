// Verify the actual native packet and, optionally, draw those same triangles
// on the public orthophoto. Local plan coordinates, positive z south.
import fs from 'node:fs'
import {inflateSync} from 'node:zlib'
import {strict as assert} from 'node:assert'
import {height} from './graded-height.mjs'
import {inside} from '../src/geo.js'
import rules from '../Unity/Assets/Resources/RoadRules.json' with {type:'json'}
const src='Unity/Assets/StreamingAssets/Amherst/',art='Unity/Assets/Resources/'
const [offset,len]=JSON.parse(fs.readFileSync(src+'index.bin'))['-3,11']
const world=fs.readFileSync(src+'world.bin')
const data=inflateSync(world.subarray(offset,offset+len)),at=4+data.readUInt32LE()
const [items,buildings]=JSON.parse(data.subarray(4,at))
const rgb=data.subarray(at,at+288*288*4),mesh=data.subarray(at+rgb.length)
const hall=buildings.find(row=>row[0]===-305.8&&row[1]===1614.6)
assert.equal(hall[5].length,32)
function readMesh(f,near){
 const map=new Map(),n=f.length/2
 assert(n%36===0)
 for(let i=0;i<n;i+=36){
   const id=near?f.readFloatLE(i+n):1
   if(near&&![ -6,-15,-16,-17,-18,-19 ].includes(id))continue
   const q=[0,12,24].map(k=>[f.readFloatLE(i+k),f.readFloatLE(i+k+8),f.readFloatLE(i+k+4)])
   if(!map.has(id))map.set(id,[])
   map.get(id).push(q)
 }
 return map
}
const materials=readMesh(mesh,true)
const far=fs.readFileSync(art+'CivicRoof.bytes')
assert.equal(far.readUInt32LE(),1)
assert.equal(far.readInt32LE(12),-3);assert.equal(far.readInt32LE(16),11)
assert.equal(far.readUInt32LE(20),far.length-24)
const distant=readMesh(far.subarray(24),false).get(1)
for(const asset of ['Roofscape','Hadley']){
 const f=fs.readFileSync(art+asset+'.bytes')
 for(let p=4+f.readUInt32LE()*8;p<f.length;p+=12+f.readUInt32LE(p+8))
   assert(f.readInt32LE(p)!==-3||f.readInt32LE(p+4)!==11,'conflicting distant building tile')
}
for(const [u,y,v]of [[3.54,28.55,.32],[11.42,17.99,.37],[20.09,20.72,.37],[28.6,17.96,.37],
                      [11.24,17.96,-16.94],[19.96,20.61,-16.94],[28.36,17.91,-16.94]]){
   const X=-315.48+.035089*u-.999384*v,Z=1599.06+.999384*u+.035089*v
   for(const set of [distant,materials.get(-16)])assert(set.some(t=>t.some(([x,z,h])=>Math.hypot(x-X,z-Z,h-y)<.01)),'ridge '+u)
}
for(let j=0;j<=10;j++){
 const top=2.02-.164*j
 assert.equal(materials.get(-19).filter(tri=>tri.every(p=>Math.abs(p[2]-top)<.001)).length,2)
}
const lane=rules.profile[4887]
assert(lane[0]===1&&lane[3].every(w=>w>=8.83&&w<=9.31))
const walks=[-17,-18,-6].flatMap(m=>materials.get(m))
const cover=(x,z)=>walks.some(tri=>inside(x,z,tri.flatMap(q=>q.slice(0,2))))
let error=0,area=0
for(const [a,b,c] of walks){
 const x=(a[0]+b[0]+c[0])/3,z=(a[1]+b[1]+c[1])/3
 if(z>1678||x< -391||z<1595||x> -314)continue
 const y=(a[2]+b[2]+c[2])/3
 const average=[a,b,c].reduce((sum,[u,v])=>sum+height(u,v)/3,0)
 area+=Math.abs((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]))*.5
 assert(y-average>.014&&y-average<.146)
 error=Math.max(error,Math.abs(height(x,z)-average))
}
assert(error<.0008&&area>900)
for(const [x,z]of [[-364.7,1649.2],[-372,1636.3],[-346,1625.8],[-333.8,1612],[-321.7,1609.66],[-357.4,1658.55],[-384.14,1658.91]])assert(cover(x,z),'walk missing '+[x,z])
for(const [x,z]of [[-376,1619],[-363,1620],[-344,1645],[-378,1669]]){
 const at=(Math.floor((x+432)*2)+288*Math.floor((z-1584)*2))*4
 assert.deepEqual([...rgb.subarray(at,at+3)],[111,139,67])
}
const trees=items.filter(p=>p[0]>=6&&p[0]<24&&p.length===9)
assert.equal(trees.length,16)
for(const [,x,,z,,,,,h]of trees)assert(h>10&&h<25&&!cover(x,z),'check trunk '+[x,z])
const cars=items.filter(([id,x,,z])=>id>=44&&id<50&&z>1622&&z<1676&&x> -333&&x< -322)
assert.equal(cars.length,6)
for(let z=1600;z<1677;z+=.2){
 const x=-328.3+(z<1621.7?(z-1621.7)*1.4/18.1:Math.max(0,z-1639.6)*2.2/42.5)
 for(let u of [-1.45,0,1.45])assert(!cover(x+u,z),'walk on road '+[x+u,z])
}
const paint=fs.readFileSync(src+'paint.bin'),white=[]
for(let [i,j,start,length] of rules.index)if(i===-3&&j===11){
 for(let k=start;k<start+length;k+=13){
   if(paint[k])continue
   const tri=[]
   for(let v=k+1;v<k+13;v+=4)tri.push([i*144+paint.readUInt16LE(v)/400-4,j*144+paint.readUInt16LE(v+2)/400-4])
   white.push(tri)
 }
}
for(const [x,z] of [[-325.71,1623.789],[-330.99,1636.624]])assert(white.some(t=>inside(x,z,t.flat())))
assert(!white.some(t=>t.some(([x,z])=>x> -333&&x< -325&&z>1602&&z<1622.8)))
console.log('Town Hall and North Common. 7 roof peaks in both meshes, 11 stair levels,',trees.length,'mature trees,',cars.length,'parked cars, max ground difference', (error*1000).toFixed(3),'mm.')
if(process.argv.includes('--overlay')){
 const {reference}=await import('./common-reference.mjs')
 await reference({white,materials,trees,hall,cars})
}
