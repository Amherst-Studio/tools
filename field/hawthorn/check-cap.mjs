// Diagnostic only. Locate the historical atlas wrap on the proposed native
// roof lens, then measure brightness relative to the two adjacent courses.
// No historical control geometry in this script: Gables' old hip occupies
// a different projection. The optional historical UV plate shares geometry.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFileSync as read} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL as url} from 'node:url'
const {height}=await import(url(resolve('scripts/graded-height.mjs')))
const {origin:[x0,z0],yaw,datum,plane,edges}=JSON.parse(read('scripts/field/stroll/next/roof/candidate.json','utf8'))
const row=read(new URL('homes.csv',import.meta.url),'utf8').split('\n').find(p=>p.startsWith('hawthorn-roof,'))
const [x,z,X,Z,lift,fov,target]=row.split(',').slice(1).map(Number).map(Math.fround)
const y=height(x,z)+lift,dx=X-x,dz=Z-z,dy=height(X,Z)+target-y
const s=Math.hypot(dx,dz),D=Math.hypot(s,dy),F=540/Math.tan(fov*Math.PI/360)
const local=(u,v,h)=>{
 const a=x0+u*Math.cos(yaw)-v*Math.sin(yaw)-x,b=h+datum-y,c=z0+u*Math.sin(yaw)+v*Math.cos(yaw)-z
 const q=F*D/(a*dx+b*dy+c*dz)
 return [960+q*(c*dx-a*dz)/s,540-q*(s*b-dy*(a*dx+c*dz)/s)/D]
}
const dest=process.argv[2]||'output/hawthorn-release-homes/hawthorn-roof.png'
const ctx=createCanvas(1920,1080).getContext('2d')
ctx.drawImage(await loadImage(read(dest)),0,0)
const pixels=ctx.getImageData(0,0,1920,1080).data
const sample=([x,y])=>{const j=4*(Math.floor(x)+1920*Math.floor(y));return .21*pixels[j]+.72*pixels[j+1]+.07*pixels[j+2]}
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length
for(const key of ['main.front','frontLow']){
 const [,b,c]=plane[key],fold=edges.find(e=>e.face===key&&e.kind==='ridge')
 const v0=(fold?.start[2]||0)+.9921875*6.42/Math.hypot(1,b)
 const row=d=>mean(Array.from({length:160},(_,j)=>{
   const u=6.94+4.5*j/159,v=v0+d
   return sample(local(u,v,b*v+c))
 }))
 const central=mean([-.025,0,.025].map(row)),upper=mean([-.22,-.2,-.18].map(row)),lower=mean([.18,.2,.22].map(row))
 const report=[central,upper,lower,central-(upper+lower)/2].map(n=>+n.toFixed(2))
 const ends=[6.94,11.44].map(u=>local(u,v0,b*v0+c).map(Math.round))
 console.log(key,ends,'former cap, adjacent uphill/downhill, excess',report)
}
