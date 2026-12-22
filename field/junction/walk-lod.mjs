// Measured Main × Whitney walks, on the published approach-paint grid.
// No house addresses or collision geometry. Stages 3 grids per owner.
// Build from the same upper faces to keep every bend, reveal and UV.
import {Model} from '../../../src/models.js'
import {plane} from '../../site-tools.mjs'
import {height} from '../../graded-height.mjs'
import {junctionWalk,lift} from './landing.mjs'

const cells=[[3,10,5306,5171],[3,11,5134,5121]]
function tile([i,j,north,east],grid){
 const dx=grid&1?12:6,dz=grid&2?12:6
 const mesh=junctionWalk(new Model(),i+','+j)
 const vertices=[],indices=[],byPoint=new Map()
 function vertex([u,v]){
  const x=Math.fround(u*dx/3),z=Math.fround(v*dz/3)
  const key=x+','+z
  if(byPoint.has(key))return byPoint.get(key)
  // Grid spacing changes only on multiples of 144. Horizon.cs forms
  // the two SW/NE triangles of every rectangle on this exact diagonal.
  const a=dx*Math.floor(x/dx),b=dz*Math.floor(z/dz),t=(x-a)/dx,s=(z-b)/dz
  const A=height(a,b),B=height(a+dx,b),C=height(a,b+dz),D=height(a+dx,b+dz)
  const y=(t+s<=1?A*(1-t-s)+B*t+C*s:D*(t+s-1)+B*(1-s)+C*(1-t))-.54+lift(x,z)
  const row=vertices.length/5,L=x-534,R=z-1581
  vertices.push(x,y,z,(.8*L+.6*R)/4.75,(-.6*L+.8*R)/4.75)
  byPoint.set(key,row)
  return row
 }
 for(let k=0;k<mesh.col.length;k+=9){
  if(mesh.col[k]!==-28)continue
  // Split anisotropic diagonals. The original 3 m diagonals alone
  // do not follow the 12 × 6 and 6 × 12 m height transitions.
  const tri=[k,k+3,k+6].map(t=>[mesh.pos[t]*3/dx,mesh.pos[t+2]*3/dz])
  plane(tri,ring=>{
   const q=ring.map(vertex)
   for(let n=2;n<q.length;n++){
    const a=q[0],b=q[n-1],c=q[n]
    if(a===b||b===c||a===c)continue
    const X=p=>vertices[p*5],Z=p=>vertices[p*5+2]
    const side=(Z(b)-Z(a))*(X(c)-X(a))-(X(b)-X(a))*(Z(c)-Z(a))
    if(!side)continue
    if(side<0)throw Error('Inverted walk facet '+[i,j,grid,a,b,c,side])
    // The player negates z. Reverse the winding once, here.
    indices.push(a,c,b)
   }
  })
 }
 if(!vertices.length||vertices.length>=5*65536||indices.length>65535)throw Error('Walk mesh capacity')
 const head=Buffer.alloc(16)
 ;[i,j,north,east,grid,30,vertices.length/5,indices.length].forEach((n,i)=>head.writeUInt16LE(n,i*2))
 return Buffer.concat([head,Buffer.from(Float32Array.from(vertices).buffer),Buffer.from(Uint16Array.from(indices).buffer)])
}

export function junctionWalkBytes(){
 const head=Buffer.alloc(8)
 head.write('JWL1')
 head.writeInt32LE(cells.length,4)
 return Buffer.concat([head,...cells.flatMap(cell=>[1,2,3].map(grid=>tile(cell,grid)))])
}
