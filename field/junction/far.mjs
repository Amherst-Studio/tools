// Supplementary skyline geometry for the two surveyed utility runs.
// Each mesh switches with the world cell that owns the live geometry.
// Cross-boundary spans STAY with the owner specified by the near layer.
import {readFileSync} from 'node:fs'
import {Model} from '../../../src/models.js'
import {readWayside} from '../../read-wayside.mjs'
import {height} from '../../graded-height.mjs'
import {texturedBlock} from '../../court/far.mjs'
import {whitneyPoles,whitneySolids} from '../whitney/supports.mjs'
import {junctionPoles,junctionSolids} from './supports.mjs'

const path='Unity/Assets/Resources/Wayside.bytes'
const cells=['3,7','4,7','3,10','3,11']
const cell=(x,z)=>[Math.floor(x/144),Math.floor(z/144)].join()
function roots(m,x,z,existing=false){
 // Horizon.cs offsets the 6/12/36 m ground grid vertically by −.54 m.
 // Retain every surveyed vertex. Add only a buried sleeve far enough
 // below the near base to avoid exposed daylight between post and land.
 const y=height(x,z),r=existing?.152:.129
 m.frame()
 m.rod([x,y-1.105,z],[x,y-(existing?.423:.214),z],r,r,'#483b30',8)
}
function existing(maps){
 // Retain the short, directly attached Wayside branches in their entirety.
 // Do not draw the lit lens with an emissive material at skyline distances.
 const {points,spans}=readWayside(path),data=readFileSync(path)
 const ids=new Set([10278,10279,14312,14313,14314,14315])
 const kits=[]
 let at=8
 for(let k=0;k<10;k++){
  const bytes=data.readUInt32LE(at)
  at+=4
  kits.push(data.subarray(at,at+bytes))
  at+=bytes
 }
 function stamp(key,k,transform){
  const m=maps.get(key),raw=kits[k],n=raw.length/2
  if(!m)throw Error('New Wayside ownership '+key)
  for(let j=0;j<n;j+=12){
   m.pos.push(...transform(raw.readFloatLE(j),raw.readFloatLE(j+4),raw.readFloatLE(j+8)))
   m.col.push(raw.readFloatLE(n+j),raw.readFloatLE(n+j+4),raw.readFloatLE(n+j+8))
  }
 }
 for(const id of ids){
  const [x,z,yaw,flags]=points.get(id)
  if(flags!==0&&flags!==1)throw Error('Review Wayside fixture '+id)
  const key=cell(x,z),y=height(x,z),c=Math.cos(yaw),s=Math.sin(yaw)
  // Wayside.cs uses the distant model at 153 m before a tile detaches.
  const pose=(u,v,t)=>[x+c*u-s*t,y+v,z+s*u+c*t]
  stamp(key,flags+3,pose)
  if(flags===1)stamp(key,7,(u,v,t)=>pose(u+2.31,v+7.523+.369,t))
  roots(maps.get(key),x,z,true)
 }
 function tie(index,k){
  const [x,z,a]=points.get(index),offset=k===3?0:(k-1)*.911
  return [x+offset*Math.cos(a),height(x,z)+(k===3?6.572:10.045),z+offset*Math.sin(a)]
 }
 for(const [a,b] of spans){
  if(!ids.has(a)&&!ids.has(b))continue
  if(!ids.has(a)||!ids.has(b))throw Error('Review terminal span '+a+'/'+b)
  const [x,z]=points.get(a),[X,Z]=points.get(b)
  const key=cell((x+X)/2,(z+Z)/2)
  for(let k=0;k<4;k++){
   const [u,y,v]=tie(a,k),[r,h,t]=tie(b,k),dx=r-u,dz=t-v
   const length=Math.hypot(dx,dz)
   // Mirror Wayside.ProjectWayside's shear in the game's positive-south frame.
   stamp(key,k===3?9:8,(i,j,l)=>[u+i*dx-l*dz/length,y+i*(h-y)+j*length/40,v+i*dz+l*dx/length])
  }
 }
}
export function junctionRoofBytes(){
 const maps=new Map(cells.map(key=>[key,new Model()]))
 whitneyPoles(maps.get('4,7'))
 junctionPoles('3,10',maps.get('3,10'))
 for(const [x,z]of whitneySolids())roots(maps.get('4,7'),x,z)
 for(const [x,z]of junctionSolids('3,10'))roots(maps.get('3,10'),x,z)
 existing(maps)
 // Zero building addresses. Live homes, collisions and utility owners
 // stay entirely separate from this inactive-cell-only rendering fallback.
 const chunks=[Buffer.alloc(4)]
 for(const [key,m]of maps){
  const [i,j]=key.split(',').map(Number)
  chunks.push(texturedBlock(m,144*i,144*j).subarray(12))
 }
 return Buffer.concat(chunks)
}
