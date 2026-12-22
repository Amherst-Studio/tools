// 4571 and rear deck 6009 share all persistent supports, even after
// near terrain is retired. Read the actual packed toes without re-cooking.
import {readFileSync as read} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const {height}=await import(pathToFileURL(resolve('scripts/graded-height.mjs')))
const file=f=>resolve('scripts/field/east/'+f)
const {stairs4571,record,world}=await import(pathToFileURL(file('house.mjs')))
const {fit}=JSON.parse(read(file('deck-survey.json')))
const pins=JSON.parse(read(file('pins.json')))
const load=name=>read(resolve(process.argv[2]||'.','Unity/Assets/Resources/'+name+'.bytes'))
const c=load('Cherry'),e=load('East')
assert.equal(e.readUInt32LE(),0x31534145)
const [end,deckStart,deckEnd]=[4,8,12].map(i=>e.readUInt32LE(i))
const points=(a,b)=>{
 const ys=new Map()
 for(let k=a*3;k<b*3;k++){
   const [x,y,z]=[76,80,84].map(i=>c.readFloatLE(i+12*k))
   const p=x+','+z
   if(!ys.has(p)||ys.get(p)[1]>y)ys.set(p,[x,y,z])
 }
 return Array.from(ys.values())
}
const shell=points(0,end),deck=points(deckStart,deckEnd)
function soil(x,z){
 let g=height(x,z)
 for(const dx of [6,12,36])for(const dz of [6,12,36]){
   const i=dx*Math.floor(x/dx),j=dz*Math.floor(z/dz)
   const u=(x-i)/dx,v=(z-j)/dz
   const A=height(i,j),B=height(i+dx,j),C=height(i,j+dz),D=height(i+dx,j+dz)
   g=Math.min(g,(u+v<=1?A*(1-u-v)+B*u+C*v:D*(u+v-1)+B*(1-v)+C*(1-u))-.54)
 }
 return g
}
function burial(src,u,v,tolerance=.00012){
 const [x,z]=world(u,v)
 const pts=src.filter(([X,,Z])=>Math.hypot(x-X,z-Z)<tolerance)
 assert(pts.length,'No foot at '+[u,v])
 return Math.max(...pts.map(([X,y,Z])=>soil(X,Z)-y))
}
const box=(src,a,b,t,d)=>Math.min(...[a,b].flatMap(u=>[t,d].map(v=>burial(src,u,v))))
// Station 1 is the deck splice on a continuous rear wall. Interpolate
// every survey station against the real clipped bottom edges. This also
// checks every break in the supported facade beneath its window jambs.
const foundation=shell.filter(([,y])=>Math.abs(y-record.base+2.60)<.00015)
const plinth=foundation.map(([x,y,z])=>soil(x,z)-y)
const edges=[]
for(let i=0;i<end;i++){
  const q=[0,12,24].map(k=>[76,80,84].map(a=>c.readFloatLE(a+36*i+k)))
  const low=q.filter(([,y])=>Math.abs(y-record.base+2.60)<.00015)
  if(low.length===2)edges.push(low)
}
for (const [x,z]of record.worldRing){
 assert(edges.some(([[X,,Z],[U,,V]])=>{
   const du=U-X,dv=V-Z
   const t=Math.max(0,Math.min(1,((x-X)*du+(z-Z)*dv)/(du*du+dv*dv||1)))
   return Math.hypot(x-X-du*t,z-Z-dv*t)<.001
 }), 'Missing footprint station '+[x,z])
}
const steps=stairs4571.map(q=>box(shell,...q))
const {minU:l,maxU:r,backV:b,wallV:t}=fit,u=(l+r)/2
const feet=[[l+.04,b+.046],[u-.743,b+.046],[u+.743,b+.046],[r-.04,b+.046]]
for(const x of [l+.047,r-.047])for(const z of [b+.143,(t+b+.049)/2,t-.094])feet.push([x,z])
const posts=feet.map(([x,z])=>box(deck,x-.076,x+.076,z-.076,z+.076))
const v=b-.312*(pins.floors.length-1)
const toes=[u-.684,u+.684].map(x=>box(deck,x-.057,x+.057,v-.057,v+.057))
const riser=box(deck,u-.733,u+.733,v,v+.312)
const min=Math.min(...plinth,...steps,...posts,...toes,riser)
console.log({plinth:Math.min(...plinth),steps,posts,toes,riser,min})
assert(min>.12,'Floating foot on published terrain')
