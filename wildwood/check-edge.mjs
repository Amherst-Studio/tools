// Fixed third-person camera diagnostic at 100 m on Wildwood 2277. Report
// edge roughness on the two sides of the car. Do not infer world position,
// road width, grade or traction from these image measurements.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFileSync as read} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const ctx=createCanvas(1920,1080).getContext('2d')
const percentile=(arr,f)=>arr.slice().sort((a,b)=>a-b)[Math.floor((arr.length-1)*f)]
const round=n=>Math.round(n*100)/100
const hash=data=>createHash('sha256').update(data).digest('hex')
const radii=[16,32,64],spans=[[70,729],[1220,1848]]
async function trace(folder){
 const png=read(folder+'/wild-coupe-2.png'),pic=await loadImage(png)
 assert.deepEqual([pic.width,pic.height],[1920,1080])
 ctx.drawImage(pic,0,0)
 const data=ctx.getImageData(0,0,1920,1080).data
 const csv=read(folder+'/wild-coupe.csv')
 const rows=csv.toString('utf8').trim().split('\n').slice(1).map(r=>r.split(',').map(Number))
 const point=rows.find(r=>r[3]>=100)
 assert(point&&Math.hypot(point[1]-161.38,point[2]-226.50)<.6,'Camera gate changed')
 const edge=[],sharp=[]
 for(let x=4;x<1916;x++){
   const tone=y=>{
     let total=0,k=(1920*y+x-2)*4
     for(let j=0;j<5;j++,k+=4)total+=data[k+1]-data[k+2]
     return total/5
   }
   // A blended rim can occupy more than twenty rows. Test the original
   // turf and asphalt thresholds in bands beyond that blend, while keeping
   // the edge crossing and contrast on the original unsmoothed rows.
   const support=(y,d)=>{
     let total=0
     for(let i=24;i<=32;i++)total+=tone(y+d*i)
     return total/9
   }
   for(let y=389;y<pic.height-32;y++){
     const t=tone(y)
     if(t<12&&tone(y-1)>=12&&support(y,-1)>23&&support(y,1)<7){
       edge[x]=y-(12-t)/(tone(y-1)-t)
       sharp[x]=tone(y-4)-tone(y+4)
       break
     }
   }
 }
 return {folder,source:hash(png),motion:hash(csv),point:point.slice(0,4),edge,sharp}
}
function measure({folder,source,motion,point,edge,sharp},columns){
 const scales=radii.map(radius=>{
  const residual=columns.map(x=>{
    const a=edge[x-radius],b=edge[x],c=edge[x+radius]
    const slope=(c-a)/(2*radius)
    return Math.abs(b-(a+c)/2)/Math.hypot(1,slope)
  })
  assert(residual.length>=1200&&residual.every(Number.isFinite),'Road edge missing or occluded at scale '+radius)
  return {radius,n:residual.length,median:round(percentile(residual,.5)),p95:round(percentile(residual,.95)),
   rms:round(Math.sqrt(residual.reduce((s,x)=>s+x*x,0)/residual.length))}
 })
 return {folder,source,motion,point,columns:hash(JSON.stringify(columns)),
  medianContrast:round(percentile(columns.map(x=>sharp[x]),.5)),scales}
}
assert(process.argv.length>=3,'Pass matching Wildwood drive output folders')
const traces=[]
for(const folder of process.argv.slice(2))traces.push(await trace(folder))
for(const q of traces){
 assert.deepEqual(q.point,traces[0].point,'Compare identical camera gates only')
 assert.equal(q.motion,traces[0].motion,'Compare identical complete drive traces only')
}
// Keep every original column with full support in every image at every
// scale. Never extrapolate missing pixels past the bottom of the frame.
const columns=[]
for(const [start,end] of spans)for(let x=start;x<=end;x++){
 if(traces.every(({edge})=>Number.isFinite(edge[x])&&radii.every(r=>
    Number.isFinite(edge[x-r])&&Number.isFinite(edge[x+r]))))columns.push(x)
}
console.log(JSON.stringify(traces.map(q=>measure(q,columns)),null,2))
