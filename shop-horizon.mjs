// Reduce the same masonry, window and roof triangles that ship in the
// player. Pack one color-only draw per distant cell. The old oriented
// boxes are suppressed by the same anchor keys as the residential kit.
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {Color} from 'three'
import {Model} from '../src/models.js'
import map from './map-native.mjs'
import {districtFront} from './district.mjs'
import {frontage} from './shared-shops.mjs'
import {terrain} from './terrain.mjs'
import {roofline} from './roofline.mjs'
import survey from '../src/market-roofs.json' with {type:'json'}

const rgb=new Map(Object.entries({
 '-4':'#393f42','-8':'#484f54','-15':'#935b4a','-20':'#796655',
 '-21':'#c5b392','-22':'#854f41','-23':'#aaa69e','-24':'#887f77','-25':'#645f5c',
 magenta:'#8c5645',green:'#967462',yellow:'#434d50',cyan:'#66564c'
}).map(([k,hex])=>[k,new Color(hex).toArray()]))
const int=(...q)=>Buffer.from(Int32Array.from(q).buffer)
const floats=q=>Buffer.from(Float32Array.from(q).buffer)
const blocks=new Map(),anchors=[],record=[]
const source='Unity/Assets/StreamingAssets/Amherst/'
const index=JSON.parse(read(source+'index.bin'))
const world=read(source+'world.bin')
let total=0,retained=0,panes=0,panels=0
const paint=(r,g,b)=>r<0?rgb.get(String(r)):r===1&&g===0&&b===1?rgb.get('magenta'):
 r===0&&g===1&&b===0?rgb.get('green'):r===1&&g===1&&b===0?rgb.get('yellow'):
 r===0&&g===1&&b===1?rgb.get('cyan'):null
for(const {x,z} of survey.sites){
 if(x===-486.1&&z===1529.1)continue
 const b=map.buildings.find(t=>t[0]===x&&t[1]===z)
 assert(b&&b[7].length)
 const id=[Math.floor(x/144),Math.floor(z/144)].join()
 if(!blocks.has(id)){
   const [start,size]=index[id]
   const raw=inflateSync(world.subarray(start,start+size))
   const mesh=raw.subarray(4+raw.readUInt32LE()+288*288*4)
   blocks.set(id,{pos:[],col:[],mesh:mesh.subarray(0,mesh.length/2)})
 }
 const cell=blocks.get(id),m=new Model(),floor=terrain(x,z),{levels,height}=roofline(x,z,b[5])
 if(!districtFront(m,b,floor+height))
   frontage(m,b[7],floor,levels,Math.round(x*13+z*49),false,height,[x,z].join())
 // Compare the full-resolution position stream, including precise eave
 // height and signage. Do not silently simplify a different map revision.
 const raw=floats(m.pos)
 assert(raw.length>0&&cell.mesh.indexOf(raw)>=0,'street mesh changed '+[x,z])
 anchors.push(x,z)
 const p=m.pos,q=m.col
 let count=0,roofs=0,windows=0
 for(let i=0;i<p.length;i+=9){
   const r=q[i],g=q[i+1],b=q[i+2]
   const texture=paint(r,g,b)
   const roof=r===-23||r===-24||r===-25
   const glass=r===-4||r===-8||(r===1&&g===1&&b===0)
   const masonry=r===-15||r===-21||r===-22||texture===rgb.get('magenta')||texture===rgb.get('green')
   if(!roof&&!masonry&&!glass){
     if(r<0&&!texture)continue
     const a=p[i+3]-p[i],c=p[i+4]-p[i+1],d=p[i+5]-p[i+2]
     const e=p[i+6]-p[i],f=p[i+7]-p[i+1],h=p[i+8]-p[i+2]
     // Retain broad trim and the upward faces of parapets and plant.
     // Narrow trim, decals and undersides disappear beyond 430 metres.
     const nx=c*h-d*f,ny=d*e-a*h,nz=a*f-c*e
     if(ny<-.001||nx*nx+ny*ny+nz*nz<.68)continue
   }
   if(glass)windows++
   if(roof)roofs++
   count++
   for(let j=i;j<i+9;j+=3){
     cell.pos.push(p[j],p[j+1],p[j+2])
     if(texture)cell.col.push(...texture)
     else cell.col.push(q[j],q[j+1],q[j+2])
   }
 }
 assert(roofs&&count<m.pos.length/9,'incomplete shell '+[x,z])
 record.push({x,z,id,source:m.pos.length/9,far:count,roofs,windows})
 total+=m.pos.length/9;retained+=count;panels+=roofs;panes+=windows
}
assert.equal(anchors.length,196)
assert.equal(new Set(record.map(r=>[r.x,r.z].join())).size,98)
const out=[int(anchors.length/2),floats(anchors)]
for(const [key,b] of blocks){
 assert(b.pos.length===b.col.length&&b.pos.every(Number.isFinite))
 assert(b.col.every(n=>n>=0&&n<=1),'invalid swatch '+key)
 out.push(int(...key.split(',').map(Number),b.pos.length*8),floats(b.pos),floats(b.col))
}
const payload=Buffer.concat(out),file='Unity/Assets/Resources/ShopRoof.bytes'
if(process.argv.includes('--verify'))assert(payload.equals(read(file)),'distant district is stale')
else write(file,payload)
const result={addresses:anchors.length/2,cells:blocks.size,source_triangles:total,distant_triangles:retained,roof_triangles:panels,glass_triangles:panes,bytes:payload.length}
if(process.argv.includes('--study'))write('output/amity-study/district.json',JSON.stringify({...result,records:record},null,2)+'\n')
console.log(result)
