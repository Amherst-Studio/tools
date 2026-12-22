// Read the original 2025 source samples, not a resampled comparison image.
import {join} from 'node:path'
import {readFileSync as read} from 'node:fs'
import {createHash} from 'node:crypto'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
import fit from './stops.json' with {type:'json'}
const folder=process.argv[2]??'.cache/strong-town'
const g=createCanvas(256,256).getContext('2d')
const mean=a=>a.reduce((a,b)=>a+b,0)/a.length
const tiles=[
 [156546,'1f212d25456bae04ffb746ede5e6e496e861acdce184465df5ed477df4d03ecd',195,148,157],
 [156547,'7aed54160564a8a818103349362be24569b2b673ad9be8aa3f96ae0b87df97a1',46,151,162]
]
for(let [column,hash,u,j0,j1] of tiles){
 const src=read(join(folder,column+'-193876.jpg'))
 assert.equal(createHash('sha256').update(src).digest('hex'),hash)
 const image=await loadImage(src);g.drawImage(image,0,0)
 const frame=g.getImageData(0,0,256,256).data
 const light=(x,y)=>{
   const k=(y*256+x)*4
   return .2126*frame[k]+.7152*frame[k+1]+.0722*frame[k+2]
 }
 const X=x=>((column+(x+.5)/256)/524288*360-180+72.515)*82350
 const Z=y=>(42.39-Math.atan(Math.sinh(Math.PI*(1-2*(193876+(y+.5)/256)/524288)))*180/Math.PI)*111090
 const step=X(1)-X(0)
 const samples=[]
 for(let y=j0-5;y<=j1+5;y++){
   const base=mean([-6,-5,-4,4,5,6].map(dx=>light(u+dx,y)))
   const values=Array.from({length:9},(_,i)=>light(u+i-4,y)-base)
   const peak=Math.max(...values),best=values.indexOf(peak)
   const weight=values.map(v=>Math.max(0,v-3)),sum=weight.reduce((s,t)=>s+t,0)
   const x=weight.reduce((s,t,i)=>s+(u+i-4)*t,0)/sum
   let lo=best,hi=best
   while(lo>0&&values[lo]>peak/2)lo--
   while(hi<8&&values[hi]>peak/2)hi++
   const edge=i=>i<0||i>=8?NaN:i+(peak/2-values[i])/(values[i+1]-values[i])
   const w=(edge(hi-1)-edge(lo))*step
   samples.push({row:y,x:X(x),z:Z(y),peak,w})
 }
 const hits=samples.filter(t=>t.row>=j0&&t.row<=j1)
 const x=mean(hits.map(t=>t.x)),z=mean(hits.map(t=>t.z))
 const slope=mean(hits.map(t=>(t.x-x)*(t.z-z)))/mean(hits.map(t=>(t.z-z)**2))
 const widths=hits.map(t=>t.w/Math.hypot(1,slope)).sort((a,b)=>a-b)
 const {orthoCenter,dxDz}=fit.approaches[column-156546]
 const median=(widths[widths.length/2-1]+widths[widths.length/2])/2
 assert(Math.hypot(x-orthoCenter[0],z-orthoCenter[1])<.0007)
 assert(Math.abs(slope-dxDz)<.0005)
 assert(Math.abs(median-fit.stroke)<.06)
 console.log(column,{x,z,slope,median})
}
