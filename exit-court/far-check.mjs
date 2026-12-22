// Run from the project root. --stage validates the generation path against
// the frozen East Court release without writing assets. Default checks the
// current world, GroveRoof, material channels and anchor registration.
import assert from 'node:assert/strict'
import {readFileSync as read,openSync,readSync,closeSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {inflateSync} from 'node:zlib'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {Model} from '../../src/models.js'
import {texturedBlock} from '../../scripts/court/far.mjs'
import {walk1703} from '../../scripts/next-court/walk-1703.mjs'
import {shell} from '../../scripts/exit-court/3515/shell.mjs'
import {openings} from '../../scripts/exit-court/3515/openings.mjs'
import {site3515} from '../../scripts/exit-court/3515/site.mjs'
import {property3515} from '../../scripts/exit-court/3515/roof.mjs'
import record from '../../scripts/exit-court/3515/packet.json' with {type:'json'}
const stage=process.argv.includes('--stage')
const folder=(stage?'.source-versions/east-court-release-01/':'')+'Unity/Assets/'
const root=folder+'StreamingAssets/Amherst/'
const get=n=>read(folder+'Resources/'+n+'.bytes')
const sha=b=>createHash('sha256').update(b).digest('hex')
const packed=a=>Buffer.from(Float32Array.from(a).buffer)
const [X,Y,Z]=record.anchor,t=record.alignment
assert.deepEqual([X,Y,Z],[141.8,12.897,-406.5])
const key=(x,z)=>Math.round(x*10)===1418&&Math.round(z*10)===-4065
const hits=(b,at,stride,dx,dz)=>{
 const rows=[]
 assert.equal((b.length-at)%stride,0)
 for(let j=at;j<b.length;j+=stride)
   if(key(b.readFloatLE(j+dx),b.readFloatLE(j+dz)))rows.push((j-at)/stride)
 return rows
}
const shops=get('Storefronts'),sky=get('Skyline')
assert.equal(sha(sky),'73dc1c7a4b63a048b80fadecfe70ef264f35f21f422fc70ff41a12514c9e27e8')
assert.equal(sha(get('CourtRoof')),'58d5864bc94ff067f57dc1913aad505a08464399658432e6f76543ddfec3bf13')
assert.equal(sha(get('EastRoof')),'c61e2a70dfc8d7c32f5c367a6b7d6e4d648395a3dabbc78ce2c9ee7010c1a691')
assert.equal(sha(shops),stage?'497810afda94fc99066b6f08b2bdd229cded7e6d699c4704b64b2521589de2a6':
 '4e2c695c1962c39680af16af44a4f0efea4329d8bf99e2acf33fa930a392b22d','Storefronts must drop only 3515')
let at=8
for(let i=0;i<4;i++)at+=4+shops.readUInt32LE(at)
assert.equal(shops.length-at,shops.readUInt32LE(4)*32)
assert.deepEqual(hits(shops,at,32,4,12),stage?[t.storeRow]:[])
assert.deepEqual(hits(sky,0,32,0,8),[t.skyRow])
assert.deepEqual(hits(get('HomeSites'),8,28,4,8),[])
for(const name of ['Roofscape','Hadley','CivicRoof','BranchRoof','JonesRoof','ShopRoof','CollegeRow','CourtRoof','EastRoof']){
 const b=get(name)
 assert.deepEqual(hits(b.subarray(4,4+8*b.readUInt32LE()),0,8,0,4),[],name+' registered 3515')
}
const index=JSON.parse(read(root+'index.bin'))
function tile(owner){
 const [offset,count,size]=index[owner],raw=Buffer.alloc(count),fd=openSync(root+'world.bin','r')
 try{assert.equal(readSync(fd,raw,0,count,offset),count)}finally{closeSync(fd)}
 const data=inflateSync(raw)
 assert.equal(size,data.length)
 const end=4+data.readUInt32LE()
 const [models]=JSON.parse(data.subarray(4,end))
 assert.deepEqual(models.filter(([id,x,,z])=>id>=40&&id<=43&&key(x,z)),stage&&owner==='0,-3'?[t.instance]:[])
 return data.subarray(end+288*288*4)
}
const owner=tile('0,-3'),neighbor=tile('1,-3')
function build(detail){
 const house=new Model(),path=new Model()
 shell(house,record,detail)
 openings(house.frame(),record,detail)
 site3515(house.frame(),record,detail,path)
 walk1703(path.frame())
 return [house,path]
}
const [near,adj]=build(true),[far,side]=build(false)
assert.deepEqual(side.pos,adj.pos)
assert.deepEqual(side.col,adj.col)
const expected=Buffer.concat([texturedBlock(far,X,Z),texturedBlock(side,144,Z).subarray(12)])
if(stage){
 const src=read(new URL('./far.mjs',import.meta.url),'utf8').replace('../court/far.mjs',pathToFileURL(resolve('scripts/court/far.mjs')).href)
 const {groveRoofBytes}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'))
 assert(expected.equals(groveRoofBytes(far,side,record)),'staged GroveRoof layout')
}
const source=stage?expected:get('GroveRoof')
assert(source.equals(expected),'GroveRoof header, positions or shader attributes changed')
assert.deepEqual([source.readUInt32LE(),source.readFloatLE(4),source.readFloatLE(8)],[1,Math.fround(X),Math.fround(Z)])
let ptr=12
const chunks=[]
for(const coord of [0,1]){
 const size=source.readUInt32LE(ptr+8)
 assert.deepEqual([source.readInt32LE(ptr),source.readInt32LE(ptr+4)],[coord,-3])
 assert.equal(size%72,0)
 chunks.push(source.subarray(ptr+12,ptr+12+size))
 ptr+=12+size
}
assert.equal(ptr,source.length)
const shape=property3515(record)
const fixed=new Model()
shape.appendRoof(fixed)
const ref=packed(fixed.pos),colors=packed(fixed.col)
const canon=(data,i)=>[0,12,24].map(k=>data.toString('hex',i+k,i+k+12)).sort().join('/')
const roofSet=new Set(shape.faces.map((_,i)=>canon(ref,36*i)))
assert.equal(roofSet.size,shape.faces.length)
function scan(b,n,name){
 const found=new Set()
 for(let i=0;i<b.length/2;i+=36){
  const x=b.readFloatLE(i),z=b.readFloatLE(i+8)
  if(x<130||x>152||z< -424||z> -388)continue
  const k=canon(b,i)
  if(!roofSet.has(k))continue
  assert(!found.has(k),name+' repeated a 3515 triangle')
  found.add(k)
 }
 assert.equal(found.size,n,name+' mesh ownership')
}
scan(owner,stage?0:roofSet.size,'near primary')
scan(neighbor,0,'near adjacent')
scan(chunks[0],roofSet.size,'far primary')
scan(chunks[1],0,'far adjacent')
function has(data,m,yes){
 const q=packed(m.pos),color=packed(m.col)
 const i=data.indexOf(q)
 if(!yes){assert.equal(i,-1,'duplicate mesh');return}
 assert(i>=0&&i%36===0&&i+q.length<=data.length/2,'mesh missing from tile')
 assert.equal(data.indexOf(q,i+1),-1)
 const start=i+data.length/2
 assert(data.subarray(start,start+color.length).equals(color),'material differs from source')
}
if(!stage){
 has(owner,near,true)
 has(neighbor,adj,true)
 has(owner,adj,false)
 has(neighbor,near,false)
 const code=read('Unity/Assets/Amherst/Skyline.cs','utf8')
 assert.match(code,/ReadRooflines\("EastRoof",homes,true\);[\s\S]*ReadRooflines\("GroveRoof",homes,true\);[\s\S]*"Court 3515"[\s\S]*"Grove approach"[\s\S]*ReadStorefronts\(homes\);/)
 assert.match(code,/if\(!homes.Add\(key\)\)continue;/)
 assert.match(code,/(?:if\(homes\.Contains\(Address\(f\[i\],f\[i\+2\]\)\)\)continue;|var address=Address\(f\[i\],f\[i\+2\]\);\s*if\(address==PorchAddress\)\{[^{}]*porchRecords\+\+;\s*\}\s*if\(homes\.Contains\(address\)\)continue;)/)
 assert.match(code,/Distance\(previous,block.Key\)>FarCells\|\|active.ContainsKey\(block.Key\)/)
 assert.match(code,/GeometryUtility.TestPlanesAABB\(planes,block.Value.bounds\)/)
}
const result={stage,bytes:source.length,sha:sha(source)}
for(const [name,model] of Object.entries({near,far,approach:side})){
 let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],slots={}
 for(let i=0;i<model.pos.length;i++){
  min[i%3]=Math.min(min[i%3],model.pos[i])
  max[i%3]=Math.max(max[i%3],model.pos[i])
  if(i%9===0){const id=Math.min(0,model.col[i]);slots[id]=(slots[id]??0)+1}
 }
 result[name]={faces:model.pos.length/9,min,max,slots}
 if(model===side){
  assert(min[0]>=144&&max[0]>151)
  assert(slots[-19]&&slots[-32])
  continue
 }
 assert(packed(model.pos).subarray(0,ref.length).equals(ref))
 assert(packed(model.col).subarray(0,colors.length).equals(colors))
 assert(min[0]<144&&max[0]>144)
}
const area=t=>Math.abs(t.reduce((s,[x,z],i)=>s+x*t[(i+1)%t.length][1]-z*t[(i+1)%t.length][0],0))*.5
let projected=0,east=0
for(const f of shape.faces)if(f.tag==='roof'){
 const q=f.world.map(([x,,z])=>[Math.fround(x),Math.fround(z)]),cut=[]
 for(let j=0;j<3;j++){
  const [x,z]=q[j],[u,v]=q[(j+1)%3]
  if(x>=144)cut.push([x,z])
  if((x-144)*(u-144)<0)cut.push([144,z+(v-z)*(144-x)/(u-x)])
 }
 projected+=area(q);east+=area(cut)
}
assert(Math.abs(projected-record.area_m2)<.005&&Math.abs(east-28.61806)<.005)
console.log(JSON.stringify({...result,projected,east},null,2))
