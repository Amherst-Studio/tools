// Convert fitted roofs into buildable residences before processing the lots.
// Reject grade or envelope conflicts without moving the building or the street.
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {plot,curbGap} from './house-sites.mjs'
import {houseMesh} from './hillside.mjs'
import {Model} from '../src/models.js'
const dir='.cache/cushman/',src=JSON.parse(read(dir+'fitted.json')),points=JSON.parse(read(dir+'points.json'))
const removed=[],homes=[],reasons={}
function fail(h,why){
 removed.push([h.record,h.road,h.x,h.z,why])
 reasons[why]=(reasons[why]||0)+1
}
function median(values){
 values.sort((a,b)=>a-b)
 const j=values.length>>1
 return (values[j]+values[values.length-1-j])*.5
}
function test(h){
 const lot=plot({...h,northern:true,infill:true,id:h.styleId})
 const mesh=new Model()
 let front
 try{front=houseMesh(mesh,lot,[])}catch(e){
   if(e.message==='Entrance '+h.styleId)return 'insufficient headroom'
   throw e
 }
 const {solid,entry}=front
 for(let i=0;i<(h.joint?2:1);i++){
   const p=solid[i]
   if(Math.abs(p[6]-h.parts[i][6])>.0001)return 'ridge affected by terrain'
   const samples=points[h.record].slice(i?h.joint:0,i?undefined:h.joint)
   const dev=median(samples.map(([x,z,y])=>Math.abs(y-h.base-p[6]+p[7]*Math.abs(lot.local(x,z)[p[4]?0:1]-p[5]))))
   if(dev>.399)return 'slope affected by terrain'
 }
 // Check the outside outline completely, including the parts alongside
 // service roads that are invisible to nearest-named-street selection.
 for(const [l,t,r,b]of solid){
   for(let k=0;k<=Math.ceil(Math.max(r-l,b-t));k++){
     const f=k/Math.ceil(Math.max(r-l,b-t)),u=l+f*(r-l),v=t+f*(b-t)
     for(const q of [[l,v],[r,v],[u,t],[u,b]])if(curbGap(...lot.world(...q))<.61)return 'eaves too near roadway'
   }
 }
 for(let dx of [-1.2,0,1.2])for(const f of [0,.5,1]){
   if(curbGap(...lot.world(entry.u+dx,entry.d+entry.depth*f))<.19)return 'steps too near roadway'
 }
 if(!Number.isFinite(entry.depth)||entry.depth<.55)return 'shallow stoop'
}
for(const [i,h] of src.homes.entries()){
 h.styleId=1000+i
 const issue=test(h)
 if(issue)fail(h,issue)
 else homes.push(h)
}
write('src/cushman-roofs.json',JSON.stringify({...src,homes})+'\n')
write('output/cushman-study/grade-review.json',JSON.stringify({reasons,removed},null,1)+'\n')
console.log({accepted:homes.length,roads:new Set(homes.map(h=>h.road)).size,joints:homes.filter(h=>h.joint).length,sections:homes.reduce((s,h)=>s+h.parts.length,0),reasons})
