// Independent game contacts. Terrain may be regenerated after this measurement.
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const {height}=await import(pathToFileURL(resolve('scripts/graded-height.mjs')))
const {frames,features}=JSON.parse(readFileSync(new URL('footprints.json',import.meta.url)))
const sites={
 '10089':{frontWalk:[-.5,0],front:[0,0],frontLanding:[1.49,0],frontWall:[3.245,0],main:[8,1.7],sideWalk:[15.9,-3.8],garageDrive:[21.36,-5.133],garage:[21.36,-3.633],rear:[13.3,7.75]},
 '10114':{porch:[0,0],main:[6.6,-6.7],front:[5.3,0],sideWalk:[11.5,-4.5],garageDrive:[16.3,-2.335],garage:[16.3,-3.835]}}
const measurements={}
for(const [key,frame]of Object.entries(frames)){
 const ground=(u,v)=>height(...frame.origin.map((x,k)=>x+u*frame.u[k]+v*frame.v[k]))
 const uv=sites[key]
 const basis=uv[key==='10089'?'frontWalk':'garageDrive']
 const base=ground(...basis)
 const places={}
 for(const [name,p]of Object.entries(uv)){
   const y=ground(...p)
   places[name]={uv:p,gameY:+y.toFixed(4),delta:+(y-base).toFixed(4)}
 }
 measurements[key]={lasDatum:frame.reference,gameDatum:+base.toFixed(4),places,
   footprintVertexY:features[key].xz.map(p=>+height(...p).toFixed(4))}
}
console.log(JSON.stringify(measurements,null,2))
