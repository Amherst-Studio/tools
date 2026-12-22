// Project all registered bars and both rails into the on-foot camera.
// node scripts/field/junction/visible.mjs output/WALK
// node scripts/field/junction/visible.mjs output/FILM --all
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFileSync as read} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const load=p=>import(pathToFileURL(resolve(p)))
const {height}=await load('scripts/graded-height.mjs')
const {north}=JSON.parse(read('scripts/field/junction/crossings.json'))
const dir=process.argv[2],film=process.argv.includes('--all')
const [cols,...body]=read(join(dir,'junction-walk.csv'),'utf8').trim().split(/\r?\n/)
const fields=cols.split(','),rows=body.map(line=>Object.fromEntries(line.split(',').map((x,i)=>[fields[i],x&&isFinite(+x)?+x:x])))
assert.equal(rows.length,678)
const F=540/Math.tan(29*Math.PI/180),canvas=createCanvas(1920,1080).getContext('2d')
// Recover the straight rail and rung station intersections separately
// from their game mesh. Curb cuts trim both ends of the northern rail.
const {rails,bars,lean,width,axis:[x0,z0,m]}=north
assert.deepEqual(north.ids,[13035,13036])
assert.equal(bars.length,8)
const mix=(a,b,t)=>a.map((x,i)=>x+t*(b[i]-x))
function edge(k,station,side=0){
 const [[x1,z1],[x2,z2]]=rails[k]
 const a=(z2-z1)/(x2-x1)
 const b=z1-a*x1+side*width/2*Math.hypot(1,a)
 const x=(station+lean*(b-z0+m*x0))/(1-lean*(a-m))
 return [x,a*x+b]
}
const probes=[]
for(const [j,s] of bars.entries()){
 // The first and last strokes terminate against sloped cut lines.
 // The northern witness there would land outside painted pavement.
 for(const t of j===0||j===7?[.91]:[.09,.91]){
  const bar=u=>mix(edge(0,u,1),edge(1,u,-1),t)
  probes.push(['bars',j,bar(s),bar(s+(j===7?-.62:.62))])
 }
}
for(let j=0;j<2;j++)for(let i=0;i<=36;i++){
 // Stay inside the uncut part of each rail and compare the white
 // surface with the adjacent asphalt beyond its outside edge.
 const s=532.2+10.6*i/36
 probes.push(['rails',j,edge(j,s),edge(j,s,j===0?-2:2)])
}
let frames=0,projectionError=0
const checks={}
for(const r of rows){
 const name=film?r.pass==='east'?'frames/'+String(r.frame).padStart(4,'0')+'.jpg':null:r.shot?r.shot+'.png':null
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
assert.equal(frames,film?339:14)
for(const pass of Object.values(checks))for(const [k,v] of Object.entries(pass)){
 v.sort((a,b)=>a[0]-b[0])
 const good=v.filter(([delta])=>delta>20)
 const seen=new Set(good.map(([,id])=>id))
 assert(v.length&&good.length>.95*v.length,'Low '+k+' contrast '+good.length+'/'+v.length+' minimum '+v[0])
 if(k==='rails')assert.equal(seen.size,2)
 if(k==='bars'&&film)assert.equal(seen.size,8)
 pass[k]={samples:v.length,clear:good.length,seen:[...seen].sort(),median:v[v.length>>1][0],worst:v[0]}
}
console.log(JSON.stringify({frames,projectionError,checks},null,2))
