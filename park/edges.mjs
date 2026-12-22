// Use the existing two-channel signed distance field in GroundMix.
// Match the road side of each curb, not the outer edge of its backfill.
// No new textures or shader work on frames after the terrain is composed.
import {parkWest,parkEast} from '../park-asphalt.mjs'
import {accessEdges} from './access.mjs'
import {clamp} from '../../src/geo.js'
import assert from 'node:assert/strict'
const [north,south]=accessEdges,join=parkEast.findIndex(([x])=>x===-38.5)
assert(join>0)
const chains=[
 [parkWest,-1],
 [[...parkEast.slice(0,join),...north],1],
 [[...south.slice(1).reverse(),...parkEast.slice(join)],1]
]
export function parkShoulders(parts){
 const fields=new Map()
 for(const key of ['-1,-5','-1,-4','0,-4']){
   const [i,j]=key.split(',').map(Number),data=Buffer.alloc(290*290*2),best=new Float32Array(290*290).fill(10)
   for(let a=0;a<best.length;a++)data[2*a]=255
   const originX=i*144-.25,originZ=j*144-.25
   for(const [points,sign] of chains)for(let k=1;k<points.length;k++){
     const [x,z]=points[k-1],[a,b]=points[k],dx=a-x,dz=b-z,len=Math.hypot(dx,dz)
     const lo=(q,o)=>Math.max(0,Math.floor(2*(q-o-3.6)))
     for(let v=lo(Math.min(z,b),originZ);v<290&&originZ+v*.5<=Math.max(z,b)+3.6;v++)
     for(let u=lo(Math.min(x,a),originX);u<290&&originX+u*.5<=Math.max(x,a)+3.6;u++){
       const px=originX+u*.5-x,pz=originZ+v*.5-z
       const t=clamp((px*dx+pz*dz)/(len*len))
       const d=Math.hypot(px-dx*t,pz-dz*t),q=u+v*290
       if(d>=best[q]||d>=3.5)continue
       best[q]=d
       const sta=x+dx*t,curb=clamp((-sta-37.5)*.5)
       const gap=((px*dz-pz*dx)*sign>=0?d:-d)-curb*.15
       const endFade=(k===1?clamp(t*len/1.2):1)*(k===points.length-1?clamp((1-t)*len/1.4):1)
       // Fade past the edge bedding so the grass strip remains visible.
       const fade=endFade*clamp((.89-gap)/.51)
       data[q*2]=Math.round(255*clamp((gap+1.75)/4.75))
       data[q*2+1]=Math.round(255*fade)
     }
   }
   const head=Buffer.alloc(4)
   head.writeInt16LE(i);head.writeInt16LE(j,2)
   fields.set(key,data)
   parts.push(head,data)
 }
 return fields
}
