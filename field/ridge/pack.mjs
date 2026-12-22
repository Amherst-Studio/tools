// Incremental build of the one affected streaming cell, based on a pinned
// Hearth release. Pull every surface through the production house builder.
// Explicit face ranges are valid only against this exact input.
import {readFileSync as read,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join,resolve} from 'node:path'
import {deflateRawSync,inflateRawSync,inflateSync,deflateSync} from 'node:zlib'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
import {Model} from '../../../src/models.js'
import {homeAt} from '../../house-sites.mjs'
import {protectWalk} from '../../curb-margins.mjs'
import {houseMesh,terrainPatch} from '../../hillside.mjs'
import {frontBeds} from '../../gable-gardens.mjs'
import {wall1014} from './wall.mjs'
import {ridgeBorder} from './border.mjs'
import {ridgeGarden} from './garden.mjs'
import {ridgeLotBytes} from './lot-lod.mjs'
import {ridgeRoofBytes} from './far.mjs'
import {lot} from './house.mjs'
const source='.source-versions/hearth-release-01/Unity/Assets'
const dst=process.argv[2],charts=process.argv[3]
assert(dst&&charts&&!existsSync(dst),'Use a fresh staging root and supply a newly rendered chart directory')
const path=resolve(dst,'Unity/Assets')
const G='StreamingAssets/Amherst/',R='Resources/',KEY='3,-10'
const sha=data=>createHash('sha256').update(data).digest('hex')
function old(name,pin){
  const buf=read(join(source,name))
  assert.equal(sha(buf),pin,'Review source '+name)
  return buf
}
function write(name,buf){
  writeFileSync(join(path,name),buf,{flag:'wx'})
  console.log(name,buf.length,sha(buf))
}
const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b}
const floats=seq=>Buffer.from(Float32Array.from(seq).buffer)
const json=v=>Buffer.from(JSON.stringify(v))
const house=homeAt.get('485.9,-1345.3')
assert(house.record==='116928_906223'&&house.id===63&&house.townStructure===4623)
assert(house.drive.surveyed&&house.drive.surface.id===989)
const near=new Model(),walk=new Model(),shrubs=[]
const front=houseMesh(near,house,shrubs,null,null)
frontBeds(near,house,front)
ridgeBorder(near)
ridgeGarden(near)
const wall=new Model()
wall1014(wall)
assert.equal(wall.pos.length,2680*9)
assert(!shrubs.length)
for(const tri of lot.walk.triangles)terrainPatch(walk,tri,.036,(m,points)=>{
  for(const [x,y,z] of points){
    m.pos.push(x,y,z)
    m.col.push(-17,x/3.4,z/3.4)
  }
})
for(const m of [near,walk,wall]){
  assert(m.pos.length&&m.pos.length===m.col.length&&m.pos.length%9===0)
  assert(m.pos.every(Number.isFinite)&&m.col.every(Number.isFinite))
}
for(const folder of [G,R])mkdirSync(join(path,folder),{recursive:true})
const idx=JSON.parse(old(G+'index.bin','ab5b53f027b5e905737c97f2d08b07fcf3f5ae694e3dd84a9d3f538128edbb5f'))
const world=old(G+'world.bin','dfb7d0a27b6b3283db2ad1c4321858984356551042e67061c08161d52445195c')
const [off,len,size]=idx[KEY],raw=inflateSync(world.subarray(off,off+len))
assert.equal(raw.length,size)
const head=raw.readUInt32LE()+4,meta=JSON.parse(raw.subarray(4,head))
assert.equal(meta[1].length,52)
meta[1].splice(0,5,...house.rects)
const header=json(meta),end=head+288*288*4
const faces=raw.subarray(end)
assert.equal(faces.length,32460*72)
const pieces=[u32(header.length),header,raw.subarray(head,end)]
for(const [i,k] of ['pos','col'].entries()){
  const span=(a,b)=>faces.subarray((32460*i+a)*36,(32460*i+b)*36)
  pieces.push(span(0,9235),floats(near[k]),span(14690,24751),floats(walk[k]),span(24843,27132),floats(wall[k]),span(28848,32460))
}
const next=Buffer.concat(pieces),chunk=deflateSync(next,{level:9})
for(const [key,row] of Object.entries(idx))if(key===KEY)idx[key]=[off,chunk.length,next.length]
else if(row[0]>off)row[0]+=chunk.length-len
write(G+'world.bin',Buffer.concat([world.subarray(0,off),chunk,world.subarray(off+len)]))
write(G+'index.bin',json(idx))
// The prior 80 owner faces were last in this far packet. The 112 other
// triangles keep their original positions, paint and order.
function record(b,at,wide=false){
 const stride=wide?4:2
 let match
 while(at<b.length){
   const name=wide?[b.readInt32LE(at),b.readInt32LE(at+4)]:[b.readInt16LE(at),b.readInt16LE(at+2)]
   const n=b.readUInt32LE(at+2*stride)
   if(name.join()===KEY){assert(!match);match=[at+2*stride+4,n]}
   at+=n+stride*2+4
 }
 assert(at===b.length&&match)
 const [start,n]=match
 return [b.subarray(start,start+n),buf=>Buffer.concat([b.subarray(0,start-4),u32(buf.length),buf,b.subarray(start+n)])]
}
const roofs=old(R+'Roofscape.bytes','a9f5da57ebe2ae925d3689cc14eaefff06425211b79da4798db4488203aa4639')
const [before,replace]=record(roofs,4+8*roofs.readUInt32LE(),true)
assert.equal(before.length,192*72)
write(R+'Roofscape.bytes',replace(Buffer.concat([before.subarray(0,112*36),before.subarray(192*36,304*36)])))
write(R+'RidgeRoof.bytes',ridgeRoofBytes())
write(R+'RidgeLot.bytes',ridgeLotBytes())
// Reproject the protection bit using the same 74 cm stamp as a town bake.
// Remove only the three samples exclusively owned by the old erroneous walk.
const curb=old(R+'CurbMargins.bytes','ae65897ada60eac0c22f5439ceb189978895df0a3ecb736d074c6d58b07fe097')
const [runs,update]=record(curb,4)
const cells=290*290,rg=Buffer.alloc(2*cells)
for(let k=0;k<runs.length;){
  const pos=runs.readUInt32LE(k),n=runs.readUInt16LE(k+4)
  runs.copy(rg,pos*2,k+6,k+6+2*n);k+=6+n*2
}
const original=Buffer.from(rg)
let added=0
for(const z of [-1352.25,-1351.75,-1351.25]){
 const v=1+2*((1+(z+1440)*2-.5)*290+1+(478.25-432)*2-.5)
 assert(rg[v]&1);rg[v]&=254
}
function collect(i,j){
 const x=i-432*2+1,z=j+1440*2+1
 assert(x>0&&x<289&&z>0&&z<289)
 const at=2*(z*290+x)+1
 if(!(rg[at]&1)){rg[at]|=1;added++}
}
for(const m of [near,walk])for(let k=0;k<m.col.length;k+=9)
  if(m.col[k]===-2||m.col[k]===-17)protectWalk(m.pos,k,collect)
assert.equal(added,95)
const packets=[]
for(let i=0;i<cells;){
 if(rg.readUInt16LE(2*i)===0){i++;continue}
 const at=i
 while(i<cells&&rg.readUInt16LE(2*i)&&i-at<65535)i++
 const count=Buffer.alloc(2);count.writeUInt16LE(i-at)
 packets.push(u32(at),count,rg.subarray(at*2,i*2))
}
write(R+'CurbMargins.bytes',update(Buffer.concat(packets)))
const pages=old(G+'walks.bin','e1a4fbc60fcfff1d63e2668b7e1b58e59b7959240f4c5b036287f93a02301ff1')
const limit=8+pages.readUInt32LE(4)*12,output=[pages.subarray(0,limit)]
let total=limit,num=0
for(let k=8;k<limit;k+=12){
 const start=pages.readUInt32LE(k+4),length=pages.readUInt32LE(k+8)
 let page=pages.subarray(start,start+length)
 if(pages.readInt16LE(k)===3&&pages.readInt16LE(k+2)===-10){
   const pix=inflateRawSync(page);assert.equal(pix.length,cells*4)
   for(let i=0;i<cells;i++){
     assert.equal(pix.readUInt16LE(4*i),original.readUInt16LE(2*i))
     pix[4*i+1]=rg[2*i+1]
   }
   page=deflateRawSync(pix,{level:9});num++
 }
 pages.writeUInt32LE(total,k+4);pages.writeUInt32LE(page.length,k+8)
 output.push(page);total+=page.length
}
assert.equal(num,1)
write(G+'walks.bin',Buffer.concat(output))
// The world chart includes other pending districts. Copy only the actual
// footprint, leaving even neighboring antialiased street edges untouched.
const canvas=createCanvas(4096,4096),ctx=canvas.getContext('2d')
const prior=old(R+'Central.png','afa1fb0a898438e946fee46652581567bda52da7dea3b8c282ff2a35c741e2f1')
ctx.drawImage(await loadImage(prior),0,0)
const bounds=[2033,1530,9,12]
const part=await loadImage(read(join(charts,'Central.png')))
ctx.drawImage(part,...bounds,...bounds)
write(R+'Central.png',canvas.toBuffer('image/png'))
console.log('site faces',near.pos.length/9,'approach',walk.pos.length/9,'contacts',house.rects.length)
