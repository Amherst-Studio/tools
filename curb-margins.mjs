// A half-metre texture shared by the ground bake and the raised street kit.
// R darkens contact with the vertical faces, G marks the maintained verge.
// Work in the global texel lattice, then duplicate one full texel at each seam.
import {clamp,mix,inside} from '../src/geo.js'
import {writeFileSync} from 'node:fs'
const grids=new Map(),n=290
let runs=0,meters=0
export function stamp(x,y,r,g,walk=false){
 const i=Math.floor(x/288),j=Math.floor(y/288),a=x-i*288,b=y-j*288
 for(let dx=a===0?-1:0;dx<=(a===287?1:0);dx++)
 for(let dy=b===0?-1:0;dy<=(b===287?1:0);dy++){
   const key=[i+dx,j+dy].join()
   if(!grids.has(key))grids.set(key,Buffer.alloc(n*n*2))
   const pixels=grids.get(key),k=2*((b+1-dy*288)*n+a+1-dx*288)
   pixels[k]=Math.max(pixels[k],r)
   pixels[k+1]=Math.max(pixels[k+1]&254,g&254)|Number(walk||!!(pixels[k+1]&1))
 }
}
// Store a continuous verge across the small triangular lawns, where
// assigning each 50 cm square entirely to pavement or turf makes stairs.
export function greenEdge(p){
 const x=p.filter((_,i)=>!(i%2)),z=p.filter((_,i)=>i%2)
 const endX=2*(Math.max(...x)+.82),endY=2*(Math.max(...z)+.82)
 for(let i=Math.floor(2*(Math.min(...x)-.82));i<endX;i++)
 for(let j=Math.floor(2*(Math.min(...z)-.82));j<endY;j++){
    const s=(i+.5)/2,t=(j+.5)/2
    let distance=.78
    for(let k=0,a=x.length-1;k<x.length;a=k++){
       const u=x[k]-x[a],v=z[k]-z[a],dx=s-x[a],dz=t-z[a]
       const f=clamp((dx*u+dz*v)/(u*u+v*v||1))
       distance=Math.min(distance,Math.hypot(dx-f*u,dz-f*v))
    }
    const signed=inside(s,t,p)?distance:-distance
    if(signed>-.78)stamp(i,j,0,Math.round(254*(.5+signed/1.56)))
 }
}
export function margin(from,to,side,A,B,h1,h2){
 const [x,z]=from,dx=to[0]-x,dz=to[1]-z,len=Math.hypot(dx,dz)
 if(len<.08)return
 const u=dx/len,v=dz/len
 runs++;meters+=len
 const width=Math.max(A.edge+A.width,B.edge+B.width)+2.1
 const right=Math.floor((Math.max(x,to[0])+width)*2-.5),bottom=Math.floor((Math.max(z,to[1])+width)*2-.5)
 const gauss=(s,k)=>Math.exp(-s*s*k)
 for(let i=Math.ceil((Math.min(x,to[0])-width)*2-.5);i<=right;i++)
 for(let j=Math.ceil((Math.min(z,to[1])-width)*2-.5);j<=bottom;j++){
   const a=(i+.5)*.5-x,b=(j+.5)*.5-z,raw=u*a+v*b,d=side*(u*b-v*a),t=clamp(raw/len)
   const end=Math.abs(raw-t*len)
   if(end>1.14||d< -1.6||d>width)continue
   const inner=mix(A.edge,B.edge,t),outer=inner+mix(A.width,B.width,t)
   const fade=gauss(end,4.4)*clamp((mix(h1,h2,t)-.028)/.11)
   if(fade<.002)continue
   const groove=gauss(d+.119,6.15)
   const edges=.74*Math.max(gauss(d-.33,6),gauss(d-inner,8),gauss(d-outer,8))
   const r=Math.round(255*fade*Math.max(groove,edges))
   const g=Math.round(255*fade*clamp((inner-.39)*2.33)*clamp((d-.03)*2.03)*clamp((outer+1.81-d)*.56))
   if(r||g)stamp(i,j,r,g)
 }
}
// The low bit of G protects the sidewalk from automatic trunks. Grow the
// occupancy by 0.74 m, including half a texel diagonal. This also catches
// paths on the opposite side of a tile boundary from the mesh owner.
export function protectWalk(p,k,apply=stamp){
 const x=p[k],y=p[k+2],u=p[k+3],v=p[k+5],a=p[k+6],b=p[k+8]
 const x1=Math.ceil(2*(Math.max(x,u,a)+.74)),y1=Math.ceil(2*(Math.max(y,v,b)+.74))
 const near=(s,t,x,y,u,v)=>{
   const dx=u-x,dy=v-y
   const f=clamp(((s-x)*dx+(t-y)*dy)/(dx*dx+dy*dy||1))
   return (s-x-dx*f)**2+(t-y-dy*f)**2<.74**2
 }
 for(let i=Math.floor(2*(Math.min(x,u,a)-.74));i<x1;i++)
 for(let j=Math.floor(2*(Math.min(y,v,b)-.74));j<y1;j++){
    const s=(i+.5)/2,t=(j+.5)/2
    const d=(s-x)*(v-y)-(t-y)*(u-x),e=(s-u)*(b-v)-(t-v)*(a-u),f=(s-a)*(y-b)-(t-b)*(x-a)
    if(Math.min(d,e,f)>=0||Math.max(d,e,f)<=0||
       near(s,t,x,y,u,v)||near(s,t,u,v,a,b)||near(s,t,a,b,x,y))apply(i,j,0,0,true)
 }
}
export function saveMargins(streets){
 for(const {mesh} of streets.values())for(let k=0;k<mesh.col.length;k+=9)
    if(mesh.col[k]===-28||mesh.col[k]===-6||mesh.col[k]===-17||mesh.col[k]===-18)protectWalk(mesh.pos,k)
 const chunks=[Buffer.from('VGE1')]
 // Empty spans dominate even in downtown Amherst. Store only occupied runs.
 for(const [key,data] of grids){
   const [x,z]=key.split(',').map(Number)
   const header=Buffer.alloc(8)
   header.writeInt16LE(x);header.writeInt16LE(z,2);chunks.push(header)
   let size=0
   for(let k=0;k<n*n;){
     if(!data.readUInt16LE(k*2)){k++;continue}
     const start=k
     while(k<n*n&&data.readUInt16LE(k*2)&&k-start<65535)k++
     const batch=Buffer.alloc(6)
     batch.writeUInt32LE(start);batch.writeUInt16LE(k-start,4)
     chunks.push(batch,data.subarray(2*start,2*k))
     size+=6+2*(k-start)
   }
   header.writeUInt32LE(size,4)
 }
 const file=Buffer.concat(chunks)
 writeFileSync('Unity/Assets/Resources/CurbMargins.bytes',file)
 console.log('Raised edges',runs,'meters',meters.toFixed(2),'cells',grids.size,'bytes',file.length)
}
