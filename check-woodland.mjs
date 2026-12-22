// The native build consumes this compact file directly. Check all proposed
// locations against the original NOAA tile, including negative indices.
import fs from 'node:fs'
import {inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
const atlas=fs.readFileSync('Unity/Assets/Resources/Crowns.bytes')
const land=fs.readFileSync('native/data/cover.bin'),names=JSON.parse(fs.readFileSync('native/data/cover.json'))
assert.equal(atlas.subarray(0,4).toString(),'ELM1')
const tiles=atlas.readUInt32LE(4)
assert.equal(atlas.length,8+tiles*1204)
const keys=new Set(),heights=[]
for(let o=8;o<atlas.length;o+=1204){
 const key=atlas.readInt16LE(o)+','+atlas.readInt16LE(o+2)
 assert(!keys.has(key));keys.add(key)
 const [start,n]=names[key]
 const cover=inflateSync(land.subarray(start,start+n))
 for(let i=0;i<400;i++){
  const at=o+4+i*3,x=atlas[at],z=atlas[at+1],h=atlas[at+2]
  if(!h){assert(!x&&!z);continue}
  assert(x<144&&z<144&&h>=22&&h<=205)
  assert.equal(Math.floor((x+.5)/7.2)+20*Math.floor((z+.5)/7.2),i)
  assert([9,10,13].includes(cover[x+144*z]),key+' canopy location')
  heights.push(h)
 }
}
for(const key of ['4,-8','-2,-21','1,1','2,4','-3,11','-7,0'])assert(keys.has(key),key)
assert(heights.length>30000)
heights.sort((a,b)=>a-b)
console.log(keys.size,'surveyed tiles,',heights.length,'estimated crowns, median height',heights[Math.floor(heights.length/2)]/5,'m')
// Independent check on the 4 m lower-return grid consumed by Woodland.cs.
// Neither gardens nor road verges can promote a non-forest cell.
const low=fs.readFileSync('Unity/Assets/Resources/LowReturns.bytes')
const [west,north,nx,ny]=[0,4,8,12].map(offset=>low.readInt32LE(offset))
assert.deepEqual([west,north,nx,ny],[-432,-3168,144,144])
assert.equal(low.length,16+nx*ny)
let occupied=0
for(let j=0;j<ny/36;j++)for(let i=0;i<nx/36;i++){
 const key=[west/144+i,north/144+j].join()
 const pair=names[key],cover=pair&&inflateSync(land.subarray(pair[0],pair[0]+pair[1]))
 for(let v=0;v<36;v++)for(let u=0;u<36;u++){
  const n=low[16+nx*(36*j+v)+36*i+u]
  if(!n)continue
  let wood=0
  for(let y=0;y<4;y++)for(let x=0;x<4;x++)wood+=[9,10,13].includes(cover[144*(4*v+y)+4*u+x])
  assert(n<=wood&&wood>=8,'Low returns outside mapped woodland '+key)
  if(n>=2)occupied++
 }
}
assert(occupied>10000)
const beds=JSON.parse(fs.readFileSync('Unity/Assets/Resources/LoopPlants.json')).plantings
assert(beds.filter(p=>p[0]>=6&&p[0]<9).length>=80)
const screens=beds.filter(p=>p[0]>=21&&p[0]<24)
assert.equal(screens.length,39)
for(const [,x,,z] of screens)assert((x>641&&x<660&&z> -1008&&z< -997)||
 (x>625&&x<629&&z>=-1147&&z< -1118)||(x>664&&x<669&&z>=-1158&&z< -1138),'ornamental conifer outside fitted hedge')
for(const p of beds){
 assert.equal(p.length,8)
 assert(p.every(Number.isFinite)&&[6,7,8,21,22,23].includes(p[0])&&p[6]>0&&p[6]<.35)
 assert(p[1]>=432&&p[1]<864&&p[3]>=-1296&&p[3]<-864)
}
console.log('Woodland low-return patches',occupied,'Cherry Lane garden plants',beds.length)
// A shared texel on either side of a tile seam prevents filtering from
// pulling from a different road when the next 144 m tile streams in.
const file=fs.readFileSync('Unity/Assets/Resources/Shoulders.bytes')
const dim=290,rowLength=dim*2,bytes=rowLength*dim
assert.equal(file.length%(bytes+4),0)
const fields=new Map()
for(let off=0;off<file.length;off+=4+bytes){
 const key=[file.readInt16LE(off),file.readInt16LE(off+2)].join()
 assert(!fields.has(key))
 fields.set(key,file.subarray(off+4,off+4+bytes))
}
let seams=0,checked=0
for(const [key,here] of fields){
 const [i,j]=key.split(',').map(Number)
 const match=(a,other,b)=>{
  if(here[a]===255&&(!other||other[b]===255))return
  assert(other,'Missing shoulder tile next to '+key)
  assert(Math.abs(here[a]-other[b])<=1&&Math.abs(here[a+1]-other[b+1])<=1,'Road seam '+key+' byte '+a)
  checked++
 }
 for(const [dx,dz] of [[1,0],[0,1],[-1,0],[0,-1]]){
    const next=fields.get([i+dx,j+dz].join())
    const first=checked
    for(let k=0;k<dim;k++)for(let t=0;t<2;t++){
       const lo=dx<0||dz<0?t:288+t
       const hi=dx<0||dz<0?288+t:t
       match(dx?rowLength*k+lo*2:rowLength*lo+k*2,next,dx?rowLength*k+hi*2:rowLength*hi+k*2)
    }
    if(checked>first)seams++
 }
}
assert(seams>0&&checked>600)
console.log('Road shoulder tiles',fields.size,'crossings',seams/2,'matched texels',checked/2)
