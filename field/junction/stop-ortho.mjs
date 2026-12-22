// Read original JPEGs only, sample each pixel once. Coordinates in the
// local game projection. The partial southern hit is lower confidence.
import {join} from 'node:path'
import {readFileSync as read} from 'node:fs'
import {createHash} from 'node:crypto'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
import fit from './stops.json' with {type:'json'}
const folder=process.argv[2]??'.cache/road-survey'
const g=createCanvas(256,256).getContext('2d')
const tiles=[
 [193885,'adf8ff54a1b3607d869a8b5d901814df621720c777ea2f75c601e5636bd65cee',210,225,215,218,165,16],
 [193886,'8d05d9ca211e4d7f4c8d83a71b6183f729df9ce513405f237100180a8c2a3f3b',208,220,50,52,116,11]
]
for(const [row,hash,left,right,top,bottom,cut,n] of tiles){
 const src=read(join(folder,'156545-'+row+'.jpg'))
 assert.equal(createHash('sha256').update(src).digest('hex'),hash)
 const image=await loadImage(src)
 assert(image.width===256&&image.height===256)
 g.drawImage(image,0,0)
 const frame=g.getImageData(0,0,256,256).data
 const light=(x,y)=>{
   const k=(y*256+x)*4
   return .2126*frame[k]+.7152*frame[k+1]+.0722*frame[k+2]
 }
 const X=x=>((156545+(x+.5)/256)/524288*360-180+72.515)*82350
 const Z=y=>(42.39-Math.atan(Math.sinh(Math.PI*(1-2*(row+(y+.5)/256)/524288)))*180/Math.PI)*111090
 const samples=[]
 for(let i=left;i<=right;i++){
   let s=0,t=0
   for(let j=top;j<=bottom;j++){
     const w=Math.max(0,light(i,j)-cut)
     t+=w
     s+=w*Z(j)
   }
   if(t>5)samples.push([X(i),s/t])
 }
 const mean=f=>samples.reduce((a,q)=>a+f(...q),0)/samples.length
 const x=mean(u=>u),z=mean((u,v)=>v)
 const slope=mean((u,v)=>(u-x)*(v-z))/mean(u=>(u-x)**2)
 const error=Math.sqrt(mean((u,v)=>(v-z-slope*(u-x))**2))
 const {orthoCenter,dzDx}=fit.approaches[row-193885]
 assert.equal(samples.length,n)
 assert(Math.hypot(x-orthoCenter[0],z-orthoCenter[1])<.0007)
 assert(Math.abs(slope-dzDx)<.0005)
 console.log(row,{x,z,slope,n,error})
}
