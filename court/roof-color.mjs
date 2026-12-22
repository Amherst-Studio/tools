// Read native LOD pairs, sampling projected points inside the measured roof.
// Contrast or occluding plants are resolved by reviewing the actual frames.
import {readFileSync} from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {height} from '../../scripts/graded-height.mjs'
const dir=process.argv[2]
if(!dir||!/^[A-Za-z0-9-]+$/.test(dir))throw Error('Need output subfolder name')
const [W,H]=[1920,1080]
const views=readFileSync(new URL('extra.csv',import.meta.url),'utf8').trim().split('\n').map(row=>row.split(',')).filter(([name])=>name.startsWith('lod-'))
import {property3531} from './roof.mjs'
const faces=property3531(JSON.parse(readFileSync('src/court/sections.json'))[0]).faces.filter(f=>f.tag==='roof').map(f=>f.world)
const samples=[]
for(const face of faces){
 const [a,b,c]=face
 const area=.5*Math.abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))
 for(let i=0;i<Math.floor(5*area);i++){
  const u=Math.sqrt((i*.61803398875+.15)%1),v=(i*.41421356+.37)%1
  samples.push(a.map((value,axis)=>value*(1-u)+u*(v*b[axis]+(1-v)*c[axis])))
 }
}
const capture={}
for(const [id,...row] of views){
 const [x,z,tx,tz,eye,fov,aim]=row.map(Number)
 const y=height(x,z)+eye,ty=height(tx,tz)+aim
 const d=Math.hypot(tx-x,tz-z),v=Math.hypot(d,y-ty),s=(y-ty)/v,c=d/v
 const dx=(tx-x)/d,dz=(tz-z)/d,F=.5*H/Math.tan(fov*Math.PI/360)
 const img=await loadImage('output/'+dir+'/'+id+'.png')
 const context=createCanvas(W,H).getContext('2d')
 context.drawImage(img,0,0)
 const pixels=context.getImageData(0,0,W,H).data
 capture[id]=samples.map(([i,j,k])=>{
   const u=dx*(i-x)+dz*(k-z),w=(j-y),m=F/(c*u-s*w)
   const a=Math.floor(W*.5+m*(dx*(k-z)-dz*(i-x))),b=Math.floor(H*.5-m*(c*w+s*u))
   let light=0
   for(let l=a-2;l<=a+2;l++)for(let r=b-2;r<=b+2;r++){
    const q=4*(r*W+l)
    light+=(.2126*pixels[q]+.7152*pixels[q+1]+.0722*pixels[q+2])/25
   }
   return light
 })
}
const quantile=(v,p)=>+v.slice().sort((a,b)=>a-b)[Math.floor(p*v.length)].toFixed(2)
const results={}
for(const side of ['east','north','west','south']){
 const a=capture['lod-'+side+'-near'],b=capture['lod-'+side+'-far']
 const delta=a.map((n,i)=>Math.abs(n-b[i]))
 results[side]={nearMedian:quantile(a,.5),farMedian:quantile(b,.5),medianAbsDifference:quantile(delta,.5),p95AbsDifference:quantile(delta,.95)}
}
console.log(JSON.stringify({directory:dir,method:'Weighted screen-space luma (0–255) over 5x5 neighborhoods of nominal roof points. Vegetation can obscure the roof. Includes antialiasing and exposure.',samples:samples.length,results},null,2))
