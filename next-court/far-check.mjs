// Run from the project root. Default reads the packed game. --stage evaluates
// both generators and verifies the frozen pre-replacement address inventory.
import assert from 'node:assert/strict'
import {readFileSync as read,openSync,closeSync,readSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {Model} from '../../src/models.js'
import {shell} from '../../scripts/next-court/3528/shell.mjs'
import {openings} from '../../scripts/next-court/3528/openings.mjs'
import {site3528} from '../../scripts/next-court/3528/site.mjs'
import {property3528} from '../../scripts/next-court/3528/roof.mjs'
import grove from '../exit-court/3515/packet.json' with {type:'json'}
import packet from '../../scripts/next-court/3528/packet.json' with {type:'json'}

const stage=process.argv.includes('--stage')
const assets=(stage?'.source-versions/courtyard-release-01/':'')+'Unity/Assets/'
const root=assets+'StreamingAssets/Amherst/'
const physical=name=>read(assets+'Resources/'+name+'.bytes')
const hash=b=>createHash('sha256').update(b).digest('hex')
const pos=a=>Buffer.from(Float32Array.from(a).buffer)
const t=packet.alignment,[east,,south]=packet.anchor
assert.deepEqual([east,south],[152.4,-461.4])
const same=(x,z)=>Math.round(x*10)===1524&&Math.round(z*10)===-4614
function rows(b,at,stride,dx,dz){
 assert.equal((b.length-at)%stride,0)
 const hits=[]
 for(let j=at;j<b.length;j+=stride)
   if(same(b.readFloatLE(j+dx),b.readFloatLE(j+dz)))hits.push((j-at)/stride)
 return hits
}
// Courtyard release hashes. Only remove the 32-byte legacy placement and
// decrement the count. Keep every other storefront, the western court and
// the generic skyline intact. The latter is suppressed at runtime.
const shops=physical('Storefronts'),sky=physical('Skyline'),westRoof=physical('CourtRoof')
assert.equal(hash(sky),'73dc1c7a4b63a048b80fadecfe70ef264f35f21f422fc70ff41a12514c9e27e8')
assert.equal(hash(westRoof),'58d5864bc94ff067f57dc1913aad505a08464399658432e6f76543ddfec3bf13')
assert.equal(shops.readInt32LE(),0x31504653)
let first=8
for(let j=0;j<4;j++)first+=4+shops.readUInt32LE(first)
assert.equal(shops.length-first,shops.readUInt32LE(4)*32)
assert.deepEqual(rows(shops,first,32,4,12),stage?[t.storeRow]:[])
assert.deepEqual(rows(sky,0,32,0,8),[t.skyRow])
let remaining=shops
if(stage){
 const i=first+t.storeRow*32
 assert(shops.subarray(i,i+32).equals(pos(t.instance)))
 remaining=Buffer.concat([shops.subarray(0,i),shops.subarray(i+32)])
 remaining.writeUInt32LE(shops.readUInt32LE(4)-1,4)
}else if(process.argv.includes('--grove')){
 // Reconstruct the exact East Court inventory for the original hash.
 // The independent Grove check also validates the missing record by ID.
 const {storeRow,instance}=grove.alignment,i=first+storeRow*32
 assert.equal(shops.readUInt32LE(4),3198)
 assert.equal(storeRow,7)
 remaining=Buffer.concat([shops.subarray(0,i),pos(instance),shops.subarray(i)])
 remaining.writeUInt32LE(shops.readUInt32LE(4)+1,4)
}
assert.equal(hash(remaining),'497810afda94fc99066b6f08b2bdd229cded7e6d699c4704b64b2521589de2a6','unrelated storefront substitutions')
assert.deepEqual(rows(physical('HomeSites'),8,28,4,8),[])
for(const name of ['Roofscape','Hadley','CivicRoof','BranchRoof','JonesRoof','ShopRoof','CollegeRow','CourtRoof']){
 const b=physical(name)
 assert.deepEqual(rows(b.subarray(4,4+b.readUInt32LE()*8),0,8,0,4),[],name+' claims the eastern anchor')
}
function readTile(key){
 const [at,n,unpacked]=JSON.parse(read(root+'index.bin'))[key]
 const f=openSync(root+'world.bin','r'),b=Buffer.alloc(n)
 try{assert.equal(readSync(f,b,0,n,at),n)}finally{closeSync(f)}
 const body=inflateSync(b),end=4+body.readUInt32LE()
 assert.equal(body.length,unpacked)
 const [items]=JSON.parse(body.subarray(4,end))
 const legacy=items.filter(([id,x,,z])=>id>=40&&id<=43&&same(x,z))
 assert.deepEqual(legacy,stage&&key==='1,-4'?[t.instance]:[],key+' still owns a legacy model')
 return body.subarray(end+288*288*4)
}
const owner=readTile('1,-4'),adjacent=readTile('0,-4')
const fixed=new Model(),shape=property3528(packet)
shape.appendRoof(fixed)
assert.equal(fixed.pos.length,600*9)
// A canonical position key also catches a duplicated face with a different
// winding or material. Both triangles of every step belong to one tile.
const key=(b,i)=>[0,12,24].map(k=>b.toString('hex',i+k,i+k+12)).sort().join('')
const ref=pos(fixed.pos),lookup=new Set()
for(let i=0;i<ref.length;i+=36)lookup.add(key(ref,i))
assert.equal(lookup.size,600)
function ownership(label,b,expected){
 assert.equal(b.length%72,0)
 const found=new Set()
 for(let i=0;i<b.length/2;i+=36){
   const x=b.readFloatLE(i),z=b.readFloatLE(i+8)
   if(x<141||x>159||z< -476||z> -445)continue
   const k=key(b,i)
   if(!lookup.has(k))continue
   assert(!found.has(k),label+' duplicated a 3528 face')
   found.add(k)
 }
 assert.equal(found.size,expected,label+' 3528 ownership')
}
ownership('near 0,-4',adjacent,0)
ownership('far 0,-4',westRoof.subarray(24),0)
ownership('near 1,-4',owner,stage?0:600)
let distant
if(!stage){
 const b=physical('EastRoof')
 assert.deepEqual([b.readInt32LE(),b.readFloatLE(4),b.readFloatLE(8),b.readInt32LE(12),b.readInt32LE(16),b.readInt32LE(20)],
   [1,Math.fround(east),Math.fround(south),1,-4,b.length-24])
 distant=b.subarray(24)
 ownership('far 1,-4',distant,600)
 const code=read('Unity/Assets/Amherst/Skyline.cs','utf8')
 assert.match(code,/ReadRooflines\("CourtRoof",homes,true\);[\s\S]*ReadRooflines\("EastRoof",homes,true\);[\s\S]*"Court 3528"[\s\S]*ReadStorefronts\(homes\);[\s\S]*(?:if\(homes\.Contains\(Address\(f\[i\],f\[i\+2\]\)\)\)continue;|var address=Address\(f\[i\],f\[i\+2\]\);\s*if\(address==PorchAddress\)\{[^{}]*porchRecords\+\+;\s*\}\s*if\(homes\.Contains\(address\)\)continue;)/)
 assert.match(code,/if\(!homes.Add\(key\)\)continue;/)
 assert.match(code,/Distance\(previous,block.Key\)>FarCells\|\|active.ContainsKey\(block.Key\)/)
 assert.match(code,/GeometryUtility.TestPlanesAABB\(planes,block.Value.bounds\)/)
}
function westArea(p){
 const q=[]
 for(let i=0;i<3;i++){
  const [x,,z]=p[i],[u,,v]=p[(i+1)%3]
  if(x<=144)q.push([x,z])
  if((x-144)*(u-144)<0)q.push([144,z+(v-z)*(144-x)/(u-x)])
 }
 return Math.abs(q.reduce((a,[x,z],i)=>a+x*q[(i+1)%q.length][1]-z*q[(i+1)%q.length][0],0))/2
}
const survey=shape.faces.filter(f=>f.tag==='roof')
const result={mode:stage?'staged models and Courtyard baseline':'live pack'}
for(const detail of [true,false]){
 const model=new Model(),ranges={}
 for(const [name,emit] of [['shell',shell],['openings',openings],['site',site3528]]){
   model.frame()
   const first=model.pos.length/9
   emit(model,packet,detail)
   ranges[name]=[first,model.pos.length/9]
 }
 const xyz=pos(model.pos),colors=pos(model.col)
 assert.equal(xyz.length,colors.length)
 assert(xyz.subarray(0,ref.length).equals(ref))
 assert(colors.subarray(0,ref.length).equals(pos(fixed.col)))
 const body=stage?Buffer.concat([xyz,colors]):detail?owner:distant
 const at=body.indexOf(xyz)
 assert(at>=0&&at%36===0&&at+xyz.length<=body.length/2,'missing geometry '+detail)
 assert.equal(body.indexOf(xyz,at+1),-1)
 const channel=at+body.length/2
 assert(body.subarray(channel,channel+colors.length).equals(colors),'UV or tint changed '+detail)
 const stats={}
 for(const [name,[a,b]]of Object.entries(ranges)){
   let cut=0,west=0
   for(let i=a;i<b;i++){
     const xs=[0,12,24].map(j=>body.readFloatLE(at+i*36+j))
     if(Math.max(...xs)<144)west++
     else if(Math.min(...xs)<144)cut++
   }
   assert(cut>0&&west>0&&cut+west<b-a,'missing west wing in '+name)
   stats[name]={faces:b-a,cut,west}
 }
 let area=0,across=0,seams=0
 for(let i=0;i<shape.faces.length;i++){
   if(shape.faces[i].tag!=='roof')continue
   const p=[0,12,24].map(j=>[0,4,8].map(k=>body.readFloatLE(at+36*i+j+k)))
   const [[x,,z],[u,,v],[a,,d]]=p
   const m=((v-z)*(a-x)-(u-x)*(d-z))*.5
   assert(m>0&&body.readFloatLE(channel+36*i)===-10)
   area+=m
   const q=westArea(p)
   across+=q
   if(q>1e-7&&q<m-1e-7)seams++
 }
 assert.equal(survey.length,214)
 assert.equal(seams,10)
 assert(Math.abs(area-packet.area_m2)<.005&&Math.abs(across-20.6162265)<.005)
 result[detail?'near':'far']={...stats,area,across,seams}
}
console.log(JSON.stringify(result,null,2))
