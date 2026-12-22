// Interpolate the exact local half widths used by the vehicle and road
// renderer. Store a signed distance and a fade at intersecting roads.
// One-texel gutter on all sides for identical sampling at tile seams.
import {writeFileSync} from 'node:fs'
import map from './map-native.mjs'
import {clamp} from '../src/geo.js'
import {parkShoulders} from './park/edges.mjs'
import {edgeWidth} from './widths.mjs'
const names=new Map([[565,'East Pleasant Street'],[871,'East Pleasant Street'],[4863,'East Pleasant Street'],
  [975,'Sand Hill Road'],[2342,'State Street'],[2797,'State Street'],[2341,'State Street']])
const n=290, pool=new Map(), tiles=new Set()
let length=0
for(let [id,[name,t,path]] of map.roads.filter(r=>r[1]>=0).entries()){
 const active=names.has(id)
 if(active&&names.get(id)!==name)throw Error('Review way '+id)
 for(let k=2;k<path.length;k+=2){
   const x=path[k-2],z=path[k-1],a=path[k],b=path[k+1]
   const dx=a-x,dz=b-z,d=Math.hypot(dx,dz)
   if(d<.01)continue
   const lo=edgeWidth(t,path,k,0)*.5,hi=edgeWidth(t,path,k,1)*.5,r=Math.max(lo,hi)+4.75
   const minX=Math.min(x,a)-r,maxX=Math.max(x,a)+r,minZ=Math.min(z,b)-r,maxZ=Math.max(z,b)+r
   if(active)length+=d
   if(minX>480||maxX< -576||minZ> -576||maxZ< -3456)continue
   for(let j=Math.floor(minZ/144);j<=Math.floor(maxZ/144);j++)
    for(let i=Math.floor(minX/144);i<=Math.floor(maxX/144);i++){
     const key=i+','+j
     if(active)tiles.add(key)
     if(!pool.has(key))pool.set(key,[])
     pool.get(key).push({x,z,u:dx/d,v:dz/d,d,lo,hi,minX,maxX,minZ,maxZ,active})
    }
 }
}
const parts=[]
for(const key of tiles){
 const [i,j]=key.split(',').map(Number),start=i*144-.25,top=j*144-.25
 const dist=new Float32Array(n*n).fill(8),other=new Float32Array(n*n).fill(8)
 for(let l of pool.get(key)){
   const data=l.active?dist:other
   for(let v=Math.max(0,Math.ceil(2*(l.minZ-top)));v<n&&top+v*.5<=l.maxZ;v++)
    for(let u=Math.max(0,Math.ceil(2*(l.minX-start)));u<n&&start+u*.5<=l.maxX;u++){
      const x=start+u*.5-l.x,z=top+v*.5-l.z
      const s=clamp(x*l.u+z*l.v,0,l.d),at=v*n+u
      data[at]=Math.min(data[at],Math.hypot(x-l.u*s,z-l.v*s)-(l.lo+(l.hi-l.lo)*s/l.d))
    }
 }
 const values=Buffer.alloc(n*n*2)
 let touched=false
 for(let v=0;v<n;v++)for(let u=0;u<n;u++){
   const k=v*n+u,gap=dist[k]
   const x=start+.5*u,z=top+.5*v
   // Respect South Beach pull-in and the surfaced path to the gate.
   const entrance=clamp((Math.max(Math.abs(x+177)-20,-z-2858,z+2841))*.37)
   const alpha=clamp((other[k]-.46)/1.32)*entrance
   values[2*k]=Math.round(255*clamp((gap+1.75)/4.75))
   values[2*k+1]=Math.round(255*alpha)
   if(gap<2.94&&alpha>0)touched=true
 }
 if(!touched)continue
 const header=Buffer.alloc(4)
 header.writeInt16LE(i);header.writeInt16LE(j,2)
 parts.push(header,values)
}
for(const key of parkShoulders(parts).keys())if(tiles.has(key))throw Error('Shoulder overlap '+key)
console.log('Woodland shoulder distance field, metres',length.toFixed(2),'tiles',parts.length/2)
writeFileSync('Unity/Assets/Resources/Shoulders.bytes',Buffer.concat(parts))
