// Independent orthographic-style diagnostic on a registered, perspective
// GableTour plan. Use a matching grade file with AMHERST_GRADE_INPUT.
// node scripts/exit-court/line-check.mjs output/exit-before output/exit-trial
import {readFileSync} from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {height} from '../../scripts/graded-height.mjs'
import assert from 'node:assert/strict'
const id='exit-plan',W=1920,H=1080
const row=readFileSync(new URL('exit.csv',import.meta.url),'utf8').split(/\r?\n/).find(s=>s.startsWith(id+','))
const [x,z,tx,tz,lift,fov,aim]=row.split(',').slice(1).map(Number)
const y=height(x,z)+lift,ty=height(tx,tz)+aim
const d=Math.hypot(tx-x,tz-z),v=Math.hypot(d,y-ty),s=(y-ty)/v,c=d/v
const dx=(tx-x)/d,dz=(tz-z)/d,F=.5*H/Math.tan(fov*Math.PI/360)
function project(i,k){
 const u=dx*(i-x)+dz*(k-z),w=height(i,k)-y,m=F/(c*u-s*w)
 return [Math.floor(W*.5+m*(dx*(k-z)-dz*(i-x))),Math.floor(H*.5-m*(c*w+s*u))]
}
const stats=vals=>{
 const a=vals.sort((a,b)=>a-b)
 return {samples:a.length,median:+a[a.length>>1].toFixed(2),p90:+a[Math.floor(a.length*.9)].toFixed(2),mean:+(a.reduce((s,v)=>s+v,0)/a.length).toFixed(2)}
}
const out={}
for(const root of process.argv.slice(2)){
 const image=await loadImage(root+'/'+id+'.png')
 assert(image.width===W&&image.height===H)
 const ctx=createCanvas(W,H).getContext('2d')
 ctx.drawImage(image,0,0)
 const px=ctx.getImageData(0,0,W,H).data
 function luma(x,z){
  const [a,b]=project(x,z)
  let L=0
  for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){
   const r=(i+j*W)*4
   L+=(.2126*px[r]+.7152*px[r+1]+.0722*px[r+2])/9
  }
  return L
 }
 function across(a,b){
  const changes=[]
  for(let x=a;x<=b;x+=.10)changes.push(Math.abs(luma(x,-432.325)-luma(x,-431.925)))
  return stats(changes)
 }
 const cap=[]
 const base=Math.atan2(-17.9,3.5)
 for(let degrees=-89;degrees<=89;degrees+=2){
   const a=base+degrees*Math.PI/180
   const sample=r=>luma(161.7+Math.cos(a)*r,-406.1+Math.sin(a)*r)
   cap.push(Math.max(...[2.68,2.72,2.76,2.80,2.84].map(sample))-.5*(sample(2.44)+sample(3.15)))
 }
 out[root]={whole:across(161.5,184.5),aisle:across(162.75,167.7),endcap:stats(cap)}
}
console.log(JSON.stringify({row,method:'3x3 screened luma difference at ±0.20 m across z=-432.125 over full shared span and central aisle, x spacing 0.10 m. Cap is positive excess of brightest inner 3418 edge over the mean of two adjacent strips every 2 degrees. Values in levels of 255. Inspect cameras for shadows, vehicles and visible materials.',out},null,2))
