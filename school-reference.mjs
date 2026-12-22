// Generate the school spatial checks for Amherst-Roads.html. Draw the
// shipped meshes with their original projection, including the pavement,
// without fitting the overlay to the reference or embedding it in the game.
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
import {height} from './graded-height.mjs'
const dir='output/road-reference/',cache='.cache/road-survey/'
const {stops}=JSON.parse(fs.readFileSync('Unity/Assets/StreamingAssets/Amherst/routes.bin'))
const art=fs.readFileSync('Unity/Assets/Resources/Places.bytes')
const url=JSON.parse(fs.readFileSync('.cache/mass-ortho.json')).url
if(!url.startsWith('https://tiles.arcgis.com/'))throw Error('Review reference URL')
const tile=(e,s)=>{
 const phi=(42.39-s/111090)*Math.PI/180
 return [((e/82350-72.515+180)/360)*524288,(1-Math.asinh(Math.tan(phi))/Math.PI)/2*524288]
}
let at=0
for(const [key,idx] of [['wild',2],['arms',3],['arhs',4]]){
 const length=art.readUInt32LE(at);at+=4
 const values=new Float32Array(art.buffer,art.byteOffset+at,length/4)
 at+=length
 if(process.argv[2]&&process.argv[2]!==key)continue
 const [x,z]=stops[idx]
 const [a,b]=idx===2?tile(142,285):tile(x,z-10)
 const S=1024,r=idx===2?4.6:3,scale=S/r,project=(e,s)=>{
   let [u,v]=tile(e,s)
   return [S*.5+(u-a)*scale,S*.5+(v-b)*scale]
 }
 const base=createCanvas(S,S),mask=createCanvas(S,S),g=base.getContext('2d'),m=mask.getContext('2d')
 for(let i=Math.floor(a-r/2);i<a+r/2;i++)for(let j=Math.floor(b-r/2);j<b+r/2;j++){
   const f=cache+i+'-'+j+'.jpg'
   if(!fs.existsSync(f))execFileSync('curl',['-fsSL','--max-time','25','--retry','2',url+'/tile/19/'+j+'/'+i,'-o',f])
   g.drawImage(await loadImage(f),S*.5+(i-a)*scale,S*.5+(j-b)*scale,scale+.5,scale+.5)
 }
 // The campus geometry stores flat swatches in linear RGB. Isolate
 // upward-facing paving, fire lanes and crosswalks by color and elevation.
 const half=values.length/2
 const geometry=[[],[],[],[]]
 for(let i=0;i<half;i+=9){
   const e=values[i],s=values[i+2],h=values[i+1]
   const r=values[i+half],g=values[i+half+1],b=values[i+half+2]
   const A=values[i+3]-e,B=values[i+5]-s,C=values[i+6]-e,D=values[i+8]-s
   const area=C*B-D*A
   if(area<.000002)continue
   const above=h-height(e,s)
   let kind=-1
   if(above>2.6&&(idx===2?area>.1&&Math.abs(r-.565)<.01:area>14))kind=0
   if(above>.005&&above<.14){
     if(b===1&&g===0&&r===0)kind=1
     if(above<.05&&Math.abs(above-.026)>.0004&&r>.46&&g>.26&&b<.102)kind=2
     if(above<.05&&(idx===2?r>.44&&g>.44&&b>.408:r>.6&&g>.6&&b>.55))kind=3
   }
   if(kind>=0)geometry[kind].push([project(e,s),project(e+A,s+B),project(e+C,s+D)])
 }
 // Include the actual carriageway markings too. Limit to the school
 // viewer so preexisting comparisons retain their original emphasis.
 if(idx===2){
   const rules=JSON.parse(fs.readFileSync('Unity/Assets/Resources/RoadRules.json'))
   const bytes=fs.readFileSync('Unity/Assets/StreamingAssets/Amherst/paint.bin')
   for(const [i,j,start,len] of rules.index){
      if(Math.abs(i*144+72-142)>210||Math.abs(j*144+72-285)>210)continue
      for(let k=start;k<start+len;k+=13){
         if(bytes[k]>1)continue
         const points=[k+1,k+5,k+9].map(q=>project(i*144+bytes.readUInt16LE(q)/400-4,j*144+bytes.readUInt16LE(q+2)/400-4))
         if(points.some(([x,y])=>x>=0&&x<S&&y>=0&&y<S))geometry[3-bytes[k]].push(points)
      }
   }
 }
 for(let j=0;j<geometry.length;j++){
   assert(geometry[j].length>10)
   m.beginPath()
   for(const [p,q,t] of geometry[j]){m.moveTo(...p);m.lineTo(...q);m.lineTo(...t);m.closePath()}
   m.fillStyle=['#b7f89679','#f1dfc292','#ffca32','#34f8ff'][j]
   m.fill()
   if(j>=2){m.strokeStyle=m.fillStyle;m.lineWidth=1.12;m.stroke()}
 }
 const [px,pz]=project(x,z)
 m.beginPath();m.arc(px,pz,9,0,2*Math.PI);m.fillStyle='#f36768';m.fill();m.strokeStyle='#fff';m.lineWidth=3;m.stroke()
 fs.writeFileSync(dir+key+'.png',base.toBuffer('image/png'))
 fs.writeFileSync(dir+key+'-paint.png',mask.toBuffer('image/png'))
 console.log(key,geometry.map(g=>g.length),'roof, concrete, yellow and white triangles')
}
