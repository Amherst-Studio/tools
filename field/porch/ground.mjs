// Visual-only terrain variants for Cherry 175. Recover the exact authored
// footprints and UV coordinates after Float32 packing, never re-fit lines.
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {porchSupportBytes} from './support.mjs'
import {plane} from '../../site-tools.mjs'
import {height} from '../../graded-height.mjs'
import assert from 'node:assert/strict'

// All source triangles are already cut on the 3 m grade. Every square
// horizon grid is an integer multiple, including the diagonals. Re-cutting
// a pre-split edge after float packing would create submillimetre slivers.
function drape(ground,dx,dz){
 const split=dx===dz?((ring,emit)=>emit(ring)):plane
 const xyz=[],uv=[]
 for(const [slot,points] of ground){
   split(points.map(([x,z,u,v])=>[x*3/dx,z*3/dz,u,v]),ring=>{
     const corners=ring.map(([X,Z,u,v])=>{
       const x=Math.fround(X*dx/3),z=Math.fround(Z*dz/3)
       // The horizon axes change resolution on half-cell boundaries.
       assert(x>648&&x<720&&z>-1080&&z< -1008,'Porch parcel straddles two horizon resolutions')
       const a=dx*Math.floor(x/dx),b=dz*Math.floor(z/dz),t=(x-a)/dx,s=(z-b)/dz
       const A=height(a,b),B=height(a+dx,b),C=height(a,b+dz),D=height(a+dx,b+dz)
       const y=(t+s<=1?A*(1-t-s)+B*t+C*s:D*(t+s-1)+B*(1-s)+C*(1-t))-.54+(slot===-2?.026:.036)
       return [x,y,z,u,v]
     })
     for(let j=2;j<corners.length;j++){
       const [a,b,c]=[corners[0],corners[j-1],corners[j]]
       const up=(b[2]-a[2])*(c[0]-a[0])-(c[2]-a[2])*(b[0]-a[0])
       assert(up>.000002,'Porch apron winding')
       for(const [x,y,z,u,v]of [a,b,c]){
         xyz.push(x,y,z)
         uv.push(slot,u,v)
       }
     }
   })
 }
 const n=Buffer.alloc(4)
 n.writeInt32LE(xyz.length*8)
 return Buffer.concat([n,Buffer.from(Float32Array.from(xyz).buffer),Buffer.from(Float32Array.from(uv).buffer)])
}

const cuts=[24336,33798,36544,44996,47641]
const ranges=[
 [cuts[0],24391,-17,'7dae152eb62219aae07a6f96fbd2db15e5e8b1ca1d88217d975711b3f531603f'],
 [cuts[3],45168, -2,'4f33c9c4d18310f50648a5ef12180ebed079b3ffe5f4f40b6504ba30cafd662c']
]
export function porchGradeSections(resources='Unity/Assets/Resources'){
 const packets=readFileSync(join(resources,'LoopPackets.bytes')),mesh=readFileSync(join(resources,'Cherry.bytes'))
 const h=4+8*mesh.readUInt32LE(0),uvStart=(mesh.length-h)/2+h
 assert.equal(packets.toString('ascii',0,4),'LCH1')
 assert.equal(mesh.length-h,72*packets.readUInt32LE(4))
 assert.equal(packets.readUInt32LE(8),10)
 assert(h===76&&mesh.readFloatLE(20)===662&&mesh.readFloatLE(24)===-1016)
 let p=12
 for(let packet=0;packet<2;packet++)p+=4+8*packets.readUInt32LE(p)
 assert.equal(packets.readUInt32LE(p),111)
 const start=packets.readUInt32LE(p+4)
 assert.equal(packets.readUInt32LE(p+8),cuts[4])
 const ground=[],sections=[]
 for(const [lo,hi,slot,hash] of ranges){
   const slice=o=>mesh.subarray(o+36*(start+lo),o+36*(start+hi))
   const xyz=slice(h),st=slice(uvStart)
   assert.equal(createHash('sha256').update(xyz).update(st).digest('hex'),hash)
   for(let k=0;k<xyz.length;k+=36){
     const points=[]
     for(let v=k;v<k+36;v+=12){
       assert.equal(st.readFloatLE(v),slot)
       points.push([xyz.readFloatLE(v),xyz.readFloatLE(v+8),st.readFloatLE(v+4),st.readFloatLE(v+8)])
     }
     ground.push([slot,points])
   }
 }
 for(const dz of [6,12,36])for(const dx of [6,12,36])sections.push(drape(ground,dx,dz))
 return sections
}

export function porchDistanceBytes(resources='Unity/Assets/Resources',support=porchSupportBytes(resources)){
 const header=Buffer.alloc(24),size=Buffer.alloc(4)
 header.write('PRC1')
 cuts.forEach((offset,i)=>header.writeInt32LE(offset,4+i*4))
 assert(Buffer.isBuffer(support)&&support.length>0&&support.length%72===0)
 size.writeInt32LE(support.length)
 return Buffer.concat([header,...porchGradeSections(resources),size,support])
}
