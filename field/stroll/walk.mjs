// SWL1. Cherry Lane's measured public bitumen only. Cell residency is
// determined by the original first vertex, not the horizon sample location.
// No changes to private paths, landing fillers, contact meshes or terrain.
import {openSync,readFileSync,readSync,closeSync} from 'node:fs'
import {join} from 'node:path'
import {inflateSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {height} from '../../graded-height.mjs'
import {plane} from '../../site-tools.mjs'

const rows=[
 [3,-8,690,'8c20ad59c28e3be9cb9b6698216f5b957665c99f8a6400da10004e858677d162'],
 [4,-8,3130,'191f8ef5cd2877338664e60d9507803ab2634d2546b7b06388fd4ac3cb4a956a'],
 [5,-8,233,'f2965d0e0b5a2bcb5f79e07dd7a6c4161656ef4c8c345e8ed8a68f6a7100a5d4']
]
const axes=[6,12,36]
function drape(faces,dx,dz){
 // Square grids are already fully split by terrainPatch's 3 m diagonals.
 const split=dx===dz?((q,emit)=>emit(q)):plane
 const xyz=[],uv=[]
 for(const points of faces){
   split(points.map(([x,z,u,v])=>[x*3/dx,z*3/dz,u,v]),ring=>{
     const corners=ring.map(([X,Z,u,v])=>{
       const x=Math.fround(X*dx/3),z=Math.fround(Z*dz/3)
       const a=dx*Math.floor(x/dx),b=dz*Math.floor(z/dz),t=(x-a)/dx,s=(z-b)/dz
       const A=height(a,b),B=height(a+dx,b),C=height(a,b+dz),D=height(a+dx,b+dz)
       const y=(t+s<=1?A*(1-t-s)+B*t+C*s:D*(t+s-1)+B*(1-s)+C*(1-t))-.54+.031
       return [x,y,z,u,v]
     })
     for(let j=2;j<corners.length;j++){
       const [a,b,c]=[corners[0],corners[j-1],corners[j]]
       const up=(b[2]-a[2])*(c[0]-a[0])-(c[2]-a[2])*(b[0]-a[0])
       // The only zero-area clips in this pack have two equal Float32
       // XZ positions. Keep all positive slivers with stable runtime normals.
       assert(up>=0,'Cherry walk winding')
       if(!up){
         assert(new Set([a,b,c].map(q=>[q[0],q[2]].join(','))).size<3)
         continue
       }
       for(const [x,y,z,u,v] of [a,b,c]){
         xyz.push(x,y,z)
         uv.push(-28,u,v)
       }
     }
   })
 }
 return Buffer.concat([Buffer.from(Float32Array.from(xyz).buffer),Buffer.from(Float32Array.from(uv).buffer)])
}

export function walkBuckets(resources='Unity/Assets/Resources'){
 const data=join(resources,'../StreamingAssets/Amherst'),index=JSON.parse(readFileSync(join(data,'index.bin')))
 const buckets=new Map(),fd=openSync(join(data,'world.bin'),'r')
 try{
  for(const [cx,cz,count,signature] of rows){
   const [start,size,length]=index[[cx,cz]],chunk=Buffer.alloc(size)
   assert.equal(readSync(fd,chunk,0,size,start),size)
   const raw=inflateSync(chunk)
   assert.equal(raw.length,length)
   const base=raw.readUInt32LE(0)+4+288*288*4,half=(raw.length-base)/2
   assert.equal(half%36,0)
   let n=0
   const hash=createHash('sha256')
   for(let i=base;i<base+half;i+=36){
    if(raw.readFloatLE(i+half)!==-28)continue
    const tri=[i,i+12,i+24].map(k=>[raw.readFloatLE(k),raw.readFloatLE(k+8),raw.readFloatLE(k+half+4),raw.readFloatLE(k+half+8)])
    // Only the west continuation of walk 2458 enters cell 3,-8.
    if(cx===3&&tri.some(([x,z])=>x<=513||z<=-1134))continue
    const axis=k=>Math.floor((tri[0][k]+tri[1][k]+tri[2][k])/(72*3))
    const hx=axis(0),hz=axis(1),key=[cx,cz,hx,hz].join(',')
    for(let j=0;j<3;j++){
      const [x,z]=tri[j]
      // 3 m survey cuts already split every 72 m boundary. Keep the
      // original owner even when all three corners overhang a neighbor.
      assert(x>=hx*72&&x<=(hx+1)*72&&z>=hz*72&&z<=(hz+1)*72,key)
      assert.equal(raw.readFloatLE(i+half+12*j),-28)
      assert(Math.abs(raw.readFloatLE(i+12*j+4)-height(x,z)-.031)<.0001)
    }
    hash.update(raw.subarray(i,i+36)).update(raw.subarray(i+half,i+half+36))
    if(!buckets.has(key))buckets.set(key,{cx,cz,hx,hz,faces:[],xyz:[],uv:[]})
    const row=buckets.get(key)
    row.faces.push(tri)
    // These 39 overhanging faces also need a tenth, native-grade
    // section to follow the ground independently of their owner.
    if(cx!==Math.floor(hx/2)||cz!==Math.floor(hz/2)){
      row.xyz.push(raw.subarray(i,i+36))
      row.uv.push(raw.subarray(i+half,i+half+36))
    }
    n++
   }
   assert.equal(n,count)
   assert.equal(hash.digest('hex'),signature)
  }
 }finally{closeSync(fd)}
 return [...buckets.values()].map(({cx,cz,hx,hz,faces,xyz,uv})=>{
   const parts=axes.flatMap(dz=>axes.map(dx=>drape(faces,dx,dz)))
   if(xyz.length)parts.push(Buffer.concat([...xyz,...uv]))
   return {cx,cz,hx,hz,parts}
 })
}

export function strollWalkBytes(resources='Unity/Assets/Resources'){
 const buckets=walkBuckets(resources)
 const ints=(...values)=>Buffer.from(Int32Array.from(values).buffer)
 const out=[Buffer.from('SWL1'),ints(buckets.length)]
 for(const {cx,cz,hx,hz,parts} of buckets){
   out.push(ints(cx,cz,hx,hz))
   for(const b of parts)out.push(ints(b.length),b)
 }
 return Buffer.concat(out)
}
