// 4571 is the first Cherry packet. Its original shell, millwork, deck,
// lamps and panes stay in that packet. This sidecar only references their
// ranges and drapes drive 1078 + path 2427 against the nine horizon grids.
import {plane} from '../../site-tools.mjs'
import {height} from '../../graded-height.mjs'
import assert from 'node:assert/strict'

function drape(ground,dx,dz){
 const xyz=[],uv=[]
 for(const [slot,points] of ground){
   plane(points.map(([x,z,u,v])=>[x*3/dx,z*3/dz,u,v]),ring=>{
     const corners=ring.map(([X,Z,u,v])=>{
       const x=Math.fround(X*dx/3),z=Math.fround(Z*dz/3)
       // The horizon axes change resolution on half-cell boundaries.
       assert(x>648&&x<720&&z>-1080&&z< -1008,'East parcel straddles two horizon resolutions')
       const a=dx*Math.floor(x/dx),b=dz*Math.floor(z/dz),t=(x-a)/dx,s=(z-b)/dz
       const A=height(a,b),B=height(a+dx,b),C=height(a,b+dz),D=height(a+dx,b+dz)
       const y=(t+s<=1?A*(1-t-s)+B*t+C*s:D*(t+s-1)+B*(1-s)+C*(1-t))-.54+(slot===-2?.026:.036)
       return [x,y,z,u,v]
     })
     for(let j=2;j<corners.length;j++){
       const [a,b,c]=[corners[0],corners[j-1],corners[j]]
       const up=(b[2]-a[2])*(c[0]-a[0])-(c[2]-a[2])*(b[0]-a[0])
       assert(up>=-.000002,'East apron winding')
       if(up<.000002)continue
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

export function eastBytes(m,entries,deckStart,deckEnd,parcelEnd){
 const shellEnd=m.eastShellEnd
 assert(entries.length===9&&entries[0][1]===705.4&&entries[0][3]===-1016.6&&entries[0][0]===27)
 assert([shellEnd,deckStart,deckEnd,parcelEnd].every(Number.isInteger))
 assert(0<shellEnd&&shellEnd<deckStart&&deckStart<deckEnd&&deckEnd<parcelEnd)
 const centers=entries.map(([,x,,z])=>[x,z])
 centers.push([681.45,-1073.5])
 const ground=[]
 for(let t=0;t<parcelEnd;t++){
   const k=t*9,id=m.col[k]
   const mean=i=>(Math.fround(m.pos[k+i])+Math.fround(m.pos[k+i+3])+Math.fround(m.pos[k+i+6]))/3
   const x=mean(0),z=mean(2)
   const distances=centers.map(([a,b])=>(a-x)**2+(b-z)**2)
   assert(Math.min(...distances)===distances[0],'East face outside packet 0: '+t)
   if(id!==-2&&id!==-17)continue
   assert(t>=shellEnd&&t<deckStart&&m.col[k+3]===id&&m.col[k+6]===id,'Unexpected East pavement slot')
   const p=[k,k+3,k+6].map(i=>[m.pos[i],m.pos[i+2],m.col[i+1],m.col[i+2]])
   for(let i=0;i<3;i++){
     const [x,z]=p[i]
     assert(Math.abs(m.pos[k+i*3+1]-height(x,z)-(id===-2?.026:.036))<.00008,'Unexpected East pavement grade')
   }
   ground.push([id,p])
 }
 assert(ground.some(([s])=>s===-17)&&ground.some(([s])=>s===-2))
 const axes=[6,12,36]
 const head=Buffer.from(Int32Array.from([0x31534145,shellEnd,deckStart,deckEnd,parcelEnd]).buffer)
 return Buffer.concat([head,...axes.flatMap(z=>axes.map(x=>drape(ground,x,z)))])
}
