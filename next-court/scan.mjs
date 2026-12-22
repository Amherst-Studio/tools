// Lens-space verification for the signed 3528 captures. Run with the primary, then optional detail output folders.
import {readFileSync} from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {height} from '../../scripts/graded-height.mjs'
import {property3528} from '../../scripts/next-court/3528/roof.mjs'
const [primary,detail]=process.argv.slice(2)
const [W,H]=[1920,1080],measurement={},pairs={},capture={}
const survey=JSON.parse(readFileSync('scripts/next-court/3528/packet.json'))
const faces=property3528(survey).faces.filter(f=>f.tag==='roof').map(f=>f.world)
const samples=[]
for(const [a,b,c] of faces){
 const area=.5*Math.abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))
 for(let i=0;i<Math.floor(5*area);i++){
  const u=Math.sqrt((i*.61803398875+.15)%1),v=(i*.41421356+.37)%1
  samples.push(a.map((value,axis)=>value*(1-u)+u*(v*b[axis]+(1-v)*c[axis])))
 }
}
for (const [dir,file] of [[primary,'east-court.csv'],[detail,'east-detail.csv']]){
 if(!dir)continue
 if(!/^[a-z0-9-]+$/i.test(dir))throw Error(dir)
 readFileSync('output/'+dir+'/run.txt','utf8')
 const views=readFileSync(new URL(file,import.meta.url),'utf8').trim().split('\n').map(row=>row.split(',')).filter(([name])=>/-(near|far|return)$/.test(name))
 for(const [id,...row] of views){
  const [x,z,tx,tz,eye,fov,aim]=row.map(Number)
  const y=height(x,z)+eye,ty=height(tx,tz)+aim
  const d=Math.hypot(tx-x,tz-z),v=Math.hypot(d,y-ty),s=(y-ty)/v,c=d/v
  const dx=(tx-x)/d,dz=(tz-z)/d,F=.5*H/Math.tan(fov*Math.PI/360),scale=F/v
  function project([i,j,k]){
    const u=dx*(i-x)+dz*(k-z),w=(j-y),m=F/(c*u-s*w)
    return [W*.5+m*(dx*(k-z)-dz*(i-x)),H*.5-m*(c*w+s*u)]
  }
  const top=new Float64Array(W).fill(H)
  for(const triangle of faces){
    const p=triangle.map(project)
    for(let j=0;j<3;j++){
      let [[a,b],[q,r]]=[p[j],p[(j+1)%3]]
      if(a>q)[a,b,q,r]=[q,r,a,b]
      for(let u=Math.ceil(a-.5);u<q-.5;u++)if(u>=0&&u<W){
        const w=(u+.5-a)/(q-a)
        top[u]=Math.min(top[u],b+w*(r-b))
      }
    }
  }
  const img=await loadImage('output/'+dir+'/'+id+'.png')
  if(img.width!==W||img.height!==H)throw Error(id)
  const context=createCanvas(W,H).getContext('2d')
  context.drawImage(img,0,0)
  const pixels=context.getImageData(0,0,W,H).data
  const contrast=(u,v)=>{
    const i=4*(W*(v-2)+u),j=i+12*W
    return Math.max(...[0,1,2].map(offset=>Math.abs(pixels[i+offset]-pixels[j+offset])))
  }
  const x0=top.findIndex(v=>v<H),x1=top.findLastIndex(v=>v<H)
  const radius=Math.ceil(.20*scale)
  let hits=0,n=0,longest=0,gap=0
  for(let u=x0+4;u<=x1-4;u+=4){
    const cy=Math.round(top[u])
    if(cy>=H-2-radius||cy<radius+2)continue
    n++
    let hit=false
    for(let v=cy-radius;v<=cy+radius&&!hit;v++)hit=contrast(u,v)>=22
    if(hit){hits++;gap=0}
    else longest=Math.max(longest,++gap)
  }
  measurement[id]={x0,x1,y0:Math.round(Math.min(...top)),pixelsPerMetre:+scale.toFixed(2),radiusPx:radius,hits,n,percent:+(100*hits/n).toFixed(1),longestMissPx:4*longest}
  capture[id]=samples.map(p=>{
   const [a,b]=project(p).map(Math.floor)
   if(a<2||a>W-3||b<2||b>H-3)throw Error('Outside '+id)
   let light=0
   for(let l=a-2;l<=a+2;l++)for(let r=b-2;r<=b+2;r++){
     const q=4*(r*W+l)
     light+=(.2126*pixels[q]+.7152*pixels[q+1]+.0722*pixels[q+2])/25
   }
   return light
  })
 }
}
const quantile=(v,p)=>+v.slice().sort((a,b)=>a-b)[Math.floor(p*v.length)].toFixed(2)
for(const id of Object.keys(measurement).filter(id=>!id.endsWith('-near'))){
 const a=capture[id.split('-')[0]+'-near'],b=capture[id]
 const delta=a.map((n,i)=>Math.abs(n-b[i]))
 pairs[id]={nearMedian:quantile(a,.5),otherMedian:quantile(b,.5),medianAbsDifference:quantile(delta,.5),p95AbsDifference:quantile(delta,.95)}
}
console.log(JSON.stringify({primary,detail,samples:samples.length,method:'Native GableTour frames with 3528 roof projected from survey. Top outline sampled every 4 px for a >=22/255 contrast edge in a 0.2 m projected radius. Luma uses 5x5 px against matched 3D roof points. Vegetation, geometry and antialiasing affect both. Inspect actual images.',measurement,pairs},null,2))
