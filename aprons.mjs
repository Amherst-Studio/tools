// Sub-metre vector distance fields. Each page has one shared texel on all
// sides. Build one at a time so memory use doesn't scale with town area.
import {writeFileSync,readFileSync} from 'node:fs'
import {deflateRawSync} from 'node:zlib'
import {junctionReturn} from './field/junction/return.mjs'
import patches from '../src/aprons.json' with {type:'json'}
import parking from '../src/parking.json' with {type:'json'}
const dest='Unity/Assets/StreamingAssets/Amherst/'
const index=JSON.parse(readFileSync(dest+'index.bin'))
const tiles=new Map(),n=290,band=1.25
// Off-street paving shares both the wet surface and the tree exclusion
// field with residential entrances. Preserve the original island channel.
for(const [kind,id,rings] of [...patches,...parking.paving.map(([id,p])=>['drive',id,p])]){
 const xs=rings[0].map(p=>p[0]),zs=rings[0].map(p=>p[1])
 const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs)
 for(let j=Math.floor((minZ-2)/144);j<=Math.floor((maxZ+2)/144);j++)
 for(let i=Math.floor((minX-2)/144);i<=Math.floor((maxX+2)/144);i++){
   const key=i+','+j
   if(!index[key])throw Error('Outside base world '+key)
   if(!tiles.has(key))tiles.set(key,[])
   tiles.get(key).push({kind,id,rings,minX,maxX,minZ,maxZ})
 }
}
const dist=new Float64Array(n*n),inside=new Uint8Array(n*n)
const parts=[Buffer.from('YRD1')],stats={tiles:0,bytes:0,samples:[0,0,0,0,0]}
const low=x=>Math.max(0,Math.ceil(2*(x-band))),high=x=>Math.min(n-1,Math.floor(2*(x+band)))
for(const [key,polys]of tiles){
 const [i,j]=key.split(',').map(Number),left=i*144-.25,top=j*144-.25
 const bytes=Buffer.alloc(n*n*4)
 for(const {kind,rings,minX,maxX,minZ,maxZ}of polys){
    const x0=low(minX-left),x1=high(maxX-left),z0=low(minZ-top),z1=high(maxZ-top)
    if(x1<x0||z1<z0)continue
    for(let v=z0;v<=z1;v++){
       dist.fill(band*band,v*n+x0,v*n+x1+1);inside.fill(0,v*n+x0,v*n+x1+1)
    }
    for(const ring of rings)for(let s=0;s<ring.length;s++){
       const [x,z]=ring[s],[a,b]=ring[(s+1)%ring.length]
       const dx=a-x,dz=b-z,d2=dx*dx+dz*dz
       if(!d2)continue
       const lo=low(Math.min(x,a)-left),hi=high(Math.max(x,a)-left)
       const end=high(Math.max(z,b)-top)
       for(let v=low(Math.min(z,b)-top);v<=end;v++){
          const pz=top+v*.5,ez=pz-z,k=v*n
          if((z>pz)!==(b>pz)){
             const cross=x+dx*(ez/dz)
             const limit=Math.min(x1+1,Math.ceil(2*(cross-left)))
             for(let u=x0;u<limit;u++)inside[k+u]^=1
          }
          for(let u=lo;u<=hi;u++){
             const ex=left+u*.5-x,t=Math.max(0,Math.min(1,(ex*dx+ez*dz)/d2))
             const ox=ex-t*dx,oz=ez-t*dz
             dist[k+u]=Math.min(dist[k+u],ox*ox+oz*oz)
          }
       }
    }
    const ch={drive:1,gravel:2,path:3,return:0,collar:0,island:0}[kind]
    if(ch===undefined)throw Error(kind)
    for(let v=z0;v<=z1;v++)for(let u=x0;u<=x1;u++){
       const k=v*n+u,a=4*k+ch,d=(inside[k]?1:-1)*Math.sqrt(dist[k])
       // Red 0..160 encodes the road edge. The high range transitions
       // from solid pavement to grass only inside an island's full collar.
       const q=ch?128+101.6*d:kind==='island'?208+38.4*d:80+64*d
       if(kind==='island'&&d<=-band)continue
       bytes[a]=Math.max(bytes[a],Math.min(255,Math.round(q)))
    }
 }
 junctionReturn(key,bytes)
 if(!bytes.some(v=>v!==0))continue
 for(let z=1;z<n-1;z++)for(let x=1;x<n-1;x++){
   const k=(x+z*n)*4
   if(bytes[k]>=80)stats.samples[bytes[k]>=208?4:0]++
   for(let c=1;c<4;c++)if(bytes[k+c]>=128)stats.samples[c]++
 }
 const compressed=deflateRawSync(bytes,{level:6})
 const head=Buffer.alloc(8)
 head.writeInt16LE(i);head.writeInt16LE(j,2);head.writeUInt32LE(compressed.length,4)
 parts.push(head,compressed);stats.tiles++
}
const data=Buffer.concat(parts)
stats.bytes=data.length
writeFileSync(dest+'aprons.bin',data)
console.log(stats)
