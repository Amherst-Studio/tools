// Public walks and curb contact share one bilinear texture in the terrain
// compositor. Rasterize on the town grid, then copy the two border rows.
// The player seeks directly to a compressed page using the directory.
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {deflateRawSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {accessWalk} from './park/access.mjs'
import walks from '../src/public-walks.json' with {type:'json'}
import court from '../src/court/approach.json' with {type:'json'}
const root='Unity/Assets/StreamingAssets/Amherst/'
const index=JSON.parse(read(root+'index.bin'))
const n=290,side=288,scale=120,span=128/scale
const pages=new Map()
const base=read('Unity/Assets/Resources/CurbMargins.bytes')
assert.equal(base.toString('ascii',0,4),'VGE1')
for(let pos=4;pos<base.length;){
 const k=[base.readInt16LE(pos),base.readInt16LE(pos+2)].join()
 const finish=pos+8+base.readUInt32LE(pos+4)
 const rows=Buffer.alloc(n*n*4)
 assert(index[k]&&!pages.has(k))
 pages.set(k,rows)
 pos+=8
 while(pos<finish){
   const a=base.readUInt32LE(pos),b=a+base.readUInt16LE(pos+4)
   pos+=6
   for(let i=a;i<b;i++,pos+=2)rows.writeUInt16LE(base.readUInt16LE(pos),4*i)
 }
 assert.equal(pos,finish)
}
const raised=pages.size
// Evaluate distance to the closest *edge*, respecting holes. Use absolute
// lattice coordinates, including when approaching zero from a negative tile.
function put(x,z,ch,q){
 const u=Math.floor(x/side),v=Math.floor(z/side),i=x-u*side,j=z-v*side
 for(let a=i===0?-1:0;a<=(i===287?1:0);a++)for(let b=j===0?-1:0;b<=(j===287?1:0);b++){
   const key=[u+a,v+b].join()
   if(!pages.has(key)){
     assert(index[key],'absent tile '+key)
     pages.set(key,Buffer.alloc(n*n*4))
   }
   const px=pages.get(key)
   const k=4*((j+1-b*side)*n+i+1-a*side)+2+ch
   if(px[k]<q)px[k]=q
 }
}
// Carry the common path into the ground compositor, too. Otherwise
// the pre-survey tan stroke remains visible beside the raised paving.
const outlines=walks.map((walk,i)=>i===640?accessWalk(walk):walk)
// Here the raised geometry itself supplies the surface. 59 decodes
// to −0.575 m, just outside the shader's −0.57 m paving transition.
// This clears the obsolete path tint without painting on drive 3438.
outlines.push([0,[court.exterior,...court.holes],59])
for(const [ch,rings,ceiling=255] of outlines){
 const pts=rings[0].map(a=>a[1])
 const first=Math.floor((Math.min(...pts)-span)*2)
 const end=Math.ceil((Math.max(...pts)+span)*2)
 const rows=Array.from({length:end-first},()=>({hits:[],edges:[]}))
 for(const ring of rings)for(let i=0;i<ring.length;i++){
   const [x,z]=ring[i],[a,b]=ring[(i+1)%ring.length]
   const dx=a-x,dz=b-z,l2=dx*dx+dz*dz
   if(l2===0)continue
   const lo=Math.floor((Math.min(z,b)-span)*2),hi=Math.ceil((Math.max(z,b)+span)*2)
   for(let j=lo;j<hi;j++){
     const y=(j+.5)/2,r=rows[j-first],e=y-z
     if((z>y)!==(b>y))r.hits.push(x+dx*e/dz)
     let left=Math.min(x,a),right=Math.max(x,a)
     if(dz!==0){
       const x0=x+dx*e/dz,w=span*Math.abs(dx/dz)
       left=Math.max(left,x0-w);right=Math.min(right,x0+w)
     }
     const low=Math.ceil(2*(left-span)-.5),high=Math.floor(2*(right+span)-.5)
     if(low<=high)r.edges.push([low,high,x,e,dx,dz,l2])
   }
 }
 for(const [row,{hits,edges}]of rows.entries()){
   if(!edges.length)continue
   hits.sort((a,b)=>a-b)
   assert(!(hits.length%2))
   const l=Math.min(...edges.map(e=>e[0])),h=Math.max(...edges.map(e=>e[1]))
   const d2=new Float64Array(h-l+1).fill(span*span)
   for(const [lo,hi,x,e,dx,dz,denom] of edges)for(let i=lo;i<=hi;i++){
     const q=(i+.5)/2-x,t=Math.max(0,Math.min(1,(q*dx+e*dz)/denom))
     const sq=(q-t*dx)**2+(e-t*dz)**2
     if(sq<d2[i-l])d2[i-l]=sq
   }
   for(let i=l,k=0;i<=h;i++){
     while(k<hits.length&&(i+.5)/2>hits[k])k++
     const q=Math.min(ceiling,Math.round(128+((k&1)?scale:-scale)*Math.sqrt(d2[i-l])))
     if(q>0)put(i,first+row,ch,q)
   }
 }
}
const head=Buffer.alloc(8+pages.size*12)
head.write('WKS1');head.writeUInt32LE(pages.size,4)
const chunks=[head]
let at=8,offset=head.length
for(const [key,rows]of pages){
 const [x,z]=key.split(',').map(Number)
 const buf=deflateRawSync(rows,{level:6})
 head.writeInt16LE(x,at);head.writeInt16LE(z,at+2)
 head.writeUInt32LE(offset,at+4);head.writeUInt32LE(buf.length,at+8)
 at+=12;offset+=buf.length;chunks.push(buf)
}
write(root+'walks.bin',Buffer.concat(chunks))
console.log({raised,polygons:outlines.length,pages:pages.size,bytes:offset})
