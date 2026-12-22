// Bake fixed geometry and road markings once. The shipped game reads local binary
// tiles and shared meshes directly, without a Node, Python or browser runtime.
import * as fs from 'node:fs'
import {deflateSync,inflateSync} from 'node:zlib'
import {createCanvas} from '@napi-rs/canvas'
import * as T from 'three'
import {Model,vehicle,walker} from '../src/models.js'
import {house,tree,building,texture} from '../src/scenery.js'
import {landmarks} from '../src/landmarks.js'
import {geography,random,size,roadWidth} from '../src/geo.js'
import {terrain as height,schoolBase} from './terrain.mjs'
import {planFor} from './home-plan.mjs'
import {places} from '../src/places.js'
import map from './map-native.mjs'
import elevation from '../src/elevation.json' with {type:'json'}
globalThis.document={createElement:()=>createCanvas(32,32)}
const geo=geography(map),stops=places(geo)
const dest='native/data/'
const coverIndex=JSON.parse(fs.readFileSync(dest+'cover.json'))
const coverData=fs.readFileSync(dest+'cover.bin')
fs.mkdirSync(dest,{recursive:true})
const save=(name,data)=>fs.writeFileSync(dest+name,data)
const json=obj=>Buffer.from(JSON.stringify(obj,(k,v)=>typeof v==='number'?Math.round(v*1000)/1000:v))
const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b}
function geometry(model){
  if(!model.pos.length)return Buffer.alloc(0)
  const f=new Float32Array(model.pos.length*2)
  f.set(model.pos);f.set(model.col,model.pos.length)
  return Buffer.from(f.buffer)
}
function bake(obj){
  const m=new Model(),p=new T.Vector3()
  obj.updateMatrixWorld(true)
  obj.traverse(mesh=>{
    if(!mesh.isMesh||mesh.material.map)return
    const g=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry
    const {position,color}=g.attributes
    for(let k=0;k<position.count;k++){
      p.fromBufferAttribute(position,k).applyMatrix4(mesh.matrixWorld)
      m.pos.push(...p.toArray())
      m.col.push(...(color?[color.getX(k),color.getY(k),color.getZ(k)]:mesh.material.color.toArray()))
    }
  })
  return m
}
const kit=[]
function asset(model){const b=geometry(model);kit.push(u32(b.length),b)}
asset(bake(vehicle()))
const avatar=walker()
for(const part of avatar.children){
  part.position.set(0,0,0);asset(bake(part))
}
for(let i=0;i<18;i++){
  const m=new Model()
  tree(m,random(70213*i+153),0,0,0,12,i>14,true);asset(m)
}
for(let i=0;i<16;i++){
  const m=new Model()
  house(m,[0,0,16,11,0,i<7?1:2,i===15?'175':i===14?'Homestead':''],new T.Group(),()=>0,random(41933*i+83))
  asset(m)
}
for(let i=0;i<4;i++){
  const m=new Model()
  building(m,[0,0,24,20,0,i+1,'',[-12,-10,-12,10,12,10,12,-10]],new T.Group(),()=>0,random(22977*i))
  asset(m)
}
save('kit.bin',Buffer.concat(kit))
const heights=new Int16Array(Buffer.from(elevation.data,'base64').buffer.slice(0))
for(let k=1;k<heights.length;k++)if(k%elevation.width)heights[k]+=heights[k-1]
save('heights.bin',Buffer.from(heights.buffer))
const graph=geo.largest
graph.forEach((n,i)=>n.id=i)
const nodes=graph.map(n=>[n.x,n.z,...n.edges.map(e=>e.to.id)])
const roads=map.roads.filter(([name,t])=>t>=0)
roads.forEach((r,i)=>r.id=i)
const data={roads,nodes,stops:stops.map(p=>[p.x,p.z,p.h,p.name,p.area,p.note,p.a.id,p.b.id])}
save('routes.bin',json(data))
const tiles={},f=fs.openSync(dest+'world.bin','w')
let offset=0,total=0
const cells=[]
for(let i=-72;i<=145;i++)for(let j=-59;j<=90;j++){
  const c=geo.cell(i,j)
  if(coverIndex[i+','+j]||c.roads.size||c.homes.length||c.areas.some(a=>a[0]!=='lake'||a[1].length<5000)||i>=76&&j>=-58)cells.push(c)
}
cells.sort((a,b)=>Math.hypot(a.i,a.j)-Math.hypot(b.i,b.j))
console.log(cells.length,'tiles')
const res=288
for(const cell of cells){
  const {i,j}=cell,x=i*size,z=j*size
  const key=i+','+j,seed=i*937711+j*32133,r=random(seed+18)
  const ref=coverIndex[key]
  const cover=ref&&inflateSync(coverData.subarray(ref[0],ref[0]+ref[1]))
  const [canvas,ctx]=texture(cell,geo,x,z,random(seed),res,cover||true)
  const pixels=ctx.getImageData(0,0,res,res).data
  // Preserve the original NOAA class in alpha. A 1 m cell spans four ground texels.
  if(cover){
    if(cover.length!==size*size)throw Error('Bad cover tile '+key)
    for(let v=0,k=0;v<size;v++)for(let u=0;u<size;u++){
      const code=cover[k++]||255, a=8*(v*res+u)+3
      pixels[a]=pixels[a+4]=pixels[a+res*4]=pixels[a+res*4+4]=code
    }
  }
  const packed=Buffer.from(pixels.buffer,pixels.byteOffset,pixels.byteLength)
  const instances=[],boxes=[],labels=[],fixed=new Model(),group=new T.Group()
  const inCell=(u,v)=>u>=x&&u<x+size&&v>=z&&v<z+size
  const base=height(x,z)
  for(const b of cell.homes){
    const [u,v,w,d,a,levels,id,p]=b
    if(!inCell(u,v))continue
    if(id==='175')boxes.push(...planFor(u,v,b.facing??a).boxes)
    else boxes.push([u,v,w,d,a,p])
    if(p.length&&stops.some(s=>Math.hypot(s.x-u,s.z-v)<220)){
      building(fixed,b,group,height,r,schoolBase)
    }else if(!p.length){
      const type=id==='175'?15:id==='Homestead'?14:Math.floor(r()*14)
      instances.push([24+type,u,height(u,v),v,b.facing??a,w/16,1,d/11])
    }else{
      const floors=Math.min(4,levels||Math.floor(1+r()*3))
      instances.push([39+floors,u,height(u,v),v,a,w/24,1,d/20])
    }
  }
  landmarks(fixed,group,cell,height,true)
  for(const m of group.children)labels.push([m.userData.text,m.position.x,m.position.y,m.position.z,m.rotation.y,m.userData.w])
  // Intersection name boards are placed off the pavement by the road
  // furniture pass. Keep the atlas independent of tile geometry.
  const ids=[...cell.roads].filter(r=>r[1]>=0).map(r=>r.id)
  const metadata=json([instances,boxes,labels,ids])
  const mesh=geometry(fixed)
  const raw=Buffer.concat([u32(metadata.length),metadata,packed,mesh])
  const bytes=deflateSync(raw,{level:3})
  tiles[key]=[offset,bytes.length,raw.length]
  fs.writeSync(f,bytes);offset+=bytes.length
  canvas.width=canvas.height=1
  if(++total%2000===0)console.log(total,Math.round(offset/1e6),'MB')
}
fs.closeSync(f);save('index.bin',json(tiles))
console.log(total,'ready',offset)
