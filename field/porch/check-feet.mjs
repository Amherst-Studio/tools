// Invoke at project root, optionally with the candidate Resources directory.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {porchSupportBytes} from './support.mjs'
const {height}=await import(pathToFileURL(resolve('scripts/graded-height.mjs')))
const root=process.argv[2]||'Unity/Assets/Resources'
const data=readFileSync(join(root,'PorchDistance.bytes')),audit=[]
assert.equal(data.toString('ascii',0,4),'PRC1')
let k=24
for(let i=0;i<9;i++)k+=data.readUInt32LE(k)+4
const feet=porchSupportBytes(root,audit)
assert.equal(data.readUInt32LE(k),204*72)
assert(data.subarray(k+4).equals(feet))
const pts=new Float32Array(feet.buffer,feet.byteOffset,feet.length/4)
const seen=new Set()
for(let j=0;j<204;j++){
 const p=[0,3,6].map(t=>pts.slice(j*9+t,j*9+t+3))
 const key=p.map(a=>a.join(',')).sort().join('/')
 assert(!seen.has(key));seen.add(key)
 const [a,b,c]=p
 const area=(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0])
 assert.equal(Math.abs(area),0)
 assert(Math.max(...p.map(q=>q[1]))-Math.min(...p.map(q=>q[1]))>.01)
}
assert.equal(audit.length,102)
const results={}
for(const dx of [6,12,36])for(const dz of [6,12,36])for(const {a,b,name,floor}of audit){
 // All possible slope changes of the triangulated horizon heightfield.
 const ts=[0,1]
 for(const [s,t]of [[1/dx,0],[0,1/dz],[1/dx,1/dz]]){
  const u=a[0]*s+a[2]*t,v=b[0]*s+b[2]*t
  for(let i=Math.floor(Math.min(u,v))+1;i<Math.max(u,v);i++)ts.push((i-u)/(v-u))
 }
 for(const t of ts){
  const x=a[0]+(b[0]-a[0])*t,z=a[2]+(b[2]-a[2])*t
  const X=dx*Math.floor(x/dx),Z=dz*Math.floor(z/dz),u=(x-X)/dx,v=(z-Z)/dz
  const y=(u+v<=1?height(X,Z)*(1-u-v)+height(X+dx,Z)*u+height(X,Z+dz)*v:height(X+dx,Z+dz)*(u+v-1)+height(X+dx,Z)*(1-v)+height(X,Z+dz)*(1-u))-.54
  const title=name<15814?'foundation':name<16222?'gallery':name<33798?'front steps':name<34348?'retaining':name<36496?'deck posts':'rear steps'
  const r=results[title]??={maxGap:-99,minBurial:99}
  r.maxGap=Math.max(r.maxGap,a[1]+(b[1]-a[1])*t-y)
  r.minBurial=Math.min(r.minBurial,y-Math.fround(floor))
  assert(y-Math.fround(floor)>=.12,'Insufficient burial at face '+name)
 }
}
assert.equal(Object.keys(results).length,6)
console.log('PRC1 verified 204 vertical support faces, 9 terrain grids',results)
