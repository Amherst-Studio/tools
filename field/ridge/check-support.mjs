// Read the actual feet of the ten deck columns and the front riser toes.
// At each toe corner require solid material below all rendered terrain grids.
import {readFileSync as read} from 'node:fs'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const here='scripts/field/ridge/'
const {height}=await import(pathToFileURL(resolve('scripts/graded-height.mjs')))
const {record,world,stairs4623}=await import(pathToFileURL(resolve(here+'house.mjs')))
const {supports,runs}=JSON.parse(read(here+'rear.json'))
const source=process.argv[2]==='--source'
const data=source?(await import(pathToFileURL(resolve(here+'far.mjs')))).ridgeRoofBytes():
 read(resolve(process.argv[2]||'.','Unity/Assets/Resources/RidgeRoof.bytes'))
const xyz=new Float32Array(data.buffer,data.byteOffset+16,(data.length-16)/8)
const vertices=Array.from({length:xyz.length/3},(_,i)=>Array.from(xyz.subarray(i*3,i*3+3)))
const cos=Math.cos(record.yaw),sin=Math.sin(record.yaw)
function soils(x,z){
 const a=[height(x,z)]
 for(const dx of [6,12,36])for(const dz of [6,12,36]){
   const X=Math.floor(x/dx)*dx,Z=Math.floor(z/dz)*dz
   const r=(x-X)/dx,s=(z-Z)/dz
   const A=height(X,Z),B=height(X+dx,Z),C=height(X,Z+dz),D=height(X+dx,Z+dz)
   a.push((r+s<=1?A*(1-r-s)+B*r+C*s:D*(r+s-1)+B*(1-s)+C*(1-r))-.54)
 }
 return a
}
function buried([u,v]){
 const [x,z]=world(u,v)
 const choices=vertices.filter(([X,,Z])=>Math.hypot(x-X,z-Z)<.00013)
 assert(choices.length>0,'Missing support corner '+[u,v])
 return Math.min(...soils(x,z))-Math.min(...choices.map(q=>q[1]))
}
const posts=supports.map(([u,v])=>Math.min(...[-.0765,.0765].flatMap(a=>[-.0765,.0765].map(b=>buried([u+a,v+b])))))
const footings=supports.map(([u,v])=>Math.min(...[-.1175,.1175].flatMap(a=>[-.1175,.1175].map(b=>buried([u+a,v+b])))))
const stairFeet=runs.flatMap(r=>r.treads[0].ring.map(buried))
const steps=stairs4623.flatMap(([a,b,t,d])=>[a,b].flatMap(x=>[t,d].map(z=>buried([x,z]))))
console.log({posts,footings,stairFeet,steps})
assert.equal(posts.length,10)
assert(Math.min(...posts,...footings,...stairFeet,...steps)>.09,'One or more visible supports can float')
