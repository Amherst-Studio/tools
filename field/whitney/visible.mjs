// Project all registered bars and both rails into the on-foot camera.
// node scripts/field/whitney/visible.mjs output/WALK
// node scripts/field/whitney/visible.mjs output/FILM --all
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFileSync as read} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const load=p=>import(pathToFileURL(resolve(p)))
const {height}=await load('scripts/graded-height.mjs')
const {harvardEdges}=await load('scripts/field/whitney/paint.mjs')
const dir=process.argv[2],film=process.argv.includes('--all')
const [cols,...body]=read(join(dir,'whitney-walk.csv'),'utf8').trim().split(/\r?\n/)
const fields=cols.split(','),rows=body.map(line=>Object.fromEntries(line.split(',').map((x,i)=>[fields[i],x&&isFinite(+x)?+x:x])))
assert.equal(rows.length,626)
const F=540/Math.tan(29*Math.PI/180),canvas=createCanvas(1920,1080).getContext('2d')
const station=([x,z])=>z-.125*(x-593.4)
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t)
const edge=(i,s)=>{
 const [a,b]=harvardEdges[i]
 return mix(a,b,(s-station(a))/(station(b)-station(a)))
}
// On these narrow bars the central part is often under the walker.
// Pair near-edge paint with an asphalt sample in the adjacent gap.
const probes=[]
for(let j=0;j<9;j++){
 const s=1043.90+j*1.24
 for(const t of [.12,.88]){
  const bar=u=>mix(edge(1,u),edge(2,u),t)
  probes.push(['bars',j,bar(s),bar(s+(j===8?-.41:.41))])
 }
}
for(let j=0;j<2;j++)for(let i=0;i<=36;i++){
 const s=1043.9+9.92*i/36,a=edge(2*j,s),b=edge(2*j+1,s)
 probes.push(['rails',j,mix(a,b,.5),mix(a,b,j===0?-1:2)])
}
let frames=0,projectionError=0
const checks={}
for(const r of rows){
 const name=film?r.pass==='south'?'frames/'+String(r.frame).padStart(4,'0')+'.jpg':null:r.shot?r.shot+'.png':null
 if(!name)continue
 frames++
 const image=await loadImage(join(dir,name))
 assert(image.width===1920&&image.height===1080)
 canvas.drawImage(image,0,0)
 const pixels=canvas.getImageData(0,0,1920,1080).data
 const a=(r.east-r.eyeEast)/r.arm,b=(r.south-r.eyeSouth)/r.arm
 const aim=.61+height(r.east+2.34*a,r.south+2.34*b)
 const angle=Math.atan2(aim-r.eyeY,r.arm+2.34),sn=Math.sin(angle),cs=Math.cos(angle)
 function project(x,z,y){
  const f=(x-r.eyeEast)*a+(z-r.eyeSouth)*b,v=y-r.eyeY
  const d=cs*f+sn*v,h=(z-r.eyeSouth)*a-(x-r.eyeEast)*b
  return [960+F*h/d,540-F*(cs*v-sn*f)/d,d]
 }
 for(const [offset,expected] of [[-.041,r.foot],[1.929,r.head]]){
  const [,y]=project(r.east,r.south,r.floor+offset)
  const error=Math.abs(y-1080*(1-expected))
  assert(error<.20,'Camera projection '+name+' '+error)
  projectionError=Math.max(projectionError,error)
 }
 function luma([x,z],lift){
  const [u,v,d]=project(x,z,height(x,z)+lift)
  // Exclude the foreground torso, shoes and horizon. Allow the narrower
  // shoe silhouette near the bottom where close stripes are visible.
  if(d<1||d>9||u<12||u>1908||v<280||v>1068||Math.abs(u-960)<(v>812?76:114))return null
  const values=[]
  for(let k=-2;k<=2;k++)for(let l=-2;l<=2;l++){
   const j=4*((Math.floor(v)+k)*1920+Math.floor(u)+l)
   values.push(.2126*pixels[j]+.7152*pixels[j+1]+.0722*pixels[j+2])
  }
  return values.sort((a,b)=>a-b)[12]
 }
 const pass=checks[r.pass]??={bars:[],rails:[]}
 for(const [key,id,p,q] of probes){
  const white=luma(p,.012),road=luma(q,0)
  if(white!=null&&road!=null)pass[key].push([white-road,id,r.frame])
 }
}
assert.equal(frames,film?313:14)
for(const pass of Object.values(checks))for(const [k,v] of Object.entries(pass)){
 v.sort((a,b)=>a[0]-b[0])
 const good=v.filter(([delta])=>delta>20)
 const seen=new Set(good.map(([,id])=>id))
 assert(v.length&&good.length>.95*v.length,'Low '+k+' contrast '+good.length+'/'+v.length+' minimum '+v[0])
 if(k==='rails')assert.equal(seen.size,2)
 if(k==='bars'&&film)assert.equal(seen.size,9)
 pass[k]={samples:v.length,clear:good.length,seen:[...seen].sort(),median:v[v.length>>1][0],worst:v[0]}
}
console.log(JSON.stringify({frames,projectionError,checks},null,2))
