// Independent native image witnesses on both walks; from project root.
// Compare 5 x 5 px luma at actual projected paint against adjacent road.
// The central 208 px are reserved for the avatar, never counted as paint.
import {readFileSync as read} from 'node:fs'
import {join} from 'node:path'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {height} from '../../graded-height.mjs'
import assert from 'node:assert/strict'
const folder=process.argv[2]
const [head,...lines]=read(join(folder,'ramp-walk.csv'),'utf8').trim().split(/\r?\n/)
const fields=head.split(','), rows=lines.map(l=>Object.fromEntries(l.split(',').map((v,i)=>[fields[i],v!==''&&Number.isFinite(+v)?+v:v])))
assert.equal(rows.length,530)
const ctx=createCanvas(1920,1080).getContext('2d')
const ax=.9973461023,az=.0728062655,cx=41.040823,cz=307.58743,F=540/Math.tan(29*Math.PI/180)
const summary={}
for(const r of rows.filter(r=>r.shot)){
 const pic=await loadImage(join(folder,r.shot+'.png'))
 assert.equal(pic.width,1920);assert.equal(pic.height,1080)
 ctx.drawImage(pic,0,0)
 const data=ctx.getImageData(0,0,1920,1080).data,dir=r.pass==='east'?1:-1
 const aimY=.61+height(r.east+dir*2.34*ax,r.south+dir*2.34*az)
 const pitch=Math.atan2(aimY-r.eyeY,r.arm+2.34),c=Math.cos(pitch),s=Math.sin(pitch)
 function project(x,z,y){
  const h=x-r.eyeEast,k=z-r.eyeSouth,t=y-r.eyeY
  const along=dir*(h*ax+k*az),right=dir*(k*ax-h*az),d=c*along+s*t
  return [960+F*right/d,540-F*(t*c-along*s)/d,d]
 }
 for(const [lift,v] of [[1.929,r.head],[-.041,r.foot]]){
  const [,y]=project(r.east,r.south,r.floor+lift)
  assert(Math.abs(y-1080*(1-v))<2,`Camera mismatch ${r.shot} ${y-1080*(1-v)}px`)
 }
 function sample(u,v,paint){
  const x=cx+ax*u-az*v,z=cz+az*u+ax*v
  const [a,b,d]=project(x,z,height(x,z)+(paint?.012:0))
  if(d<1||a<6||a>1914||Math.abs(a-960)<104||b<6||b>1074)return null
  const y=[]
  for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
   const n=4*((Math.trunc(b)+j)*1920+Math.trunc(a)+i)
   y.push((.2126*data[n]+.7152*data[n+1]+.0722*data[n+2]))
  }
  return y.sort((a,b)=>a-b)[12]
 }
 const obs={rails:[],bars:[]}
 function compare(group,a,b){
  const lit=sample(...a,true),base=sample(...b,false)
  if(lit!=null&&base!=null)obs[group].push(lit-base)
 }
 for(const sign of [-1,1]){
  for(let i=-20;i<=20;i++)compare('rails',[i*.20,sign*1.0668],[i*.20,sign*1.365])
  for(let i=-3;i<=3;i++)compare('bars',[i*1.2192,sign*.72],[i*1.2192+(i===3?-1:1)*.6096,sign*.72])
 }
 summary[r.shot]=Object.fromEntries(Object.entries(obs).map(([key,values])=>{
  const ranked=values.sort((a,b)=>a-b)
  return [key,values.length?{n:values.length,clear:values.filter(x=>x>20).length,min:+ranked[0].toFixed(1),median:+ranked[Math.floor(ranked.length/2)].toFixed(1)}:null]
 }))
}
console.log(JSON.stringify(summary,null,1))
