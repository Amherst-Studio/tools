import {readFileSync as read} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const sha=b=>createHash('sha256').update(b).digest('hex')
const baseline={'porch-door':'3adf7dcce3977744147e644b116d2c7ca5e2e78b6cd70a2c8959e9e49558d7e4','porch-path':'c050bb1c759c44bbd5bc285c8668b99fecdf935f6109ef6d1f0dcd224d74e016','porch-eaves':'db12c74683a840fda380a1343e4a4203bd972884f47ff7ea31a36c0104fe27eb'}
const dir=process.argv[2]
assert(dir,'Supply --baseline or a candidate porch views directory')
const median=v=>v.slice().sort((a,b)=>a-b)[v.length>>1]
const mean=v=>v.reduce((a,b)=>a+b,0)/v.length
const failures=[]
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {pathToFileURL} from 'node:url'
const {height}=await import(pathToFileURL('scripts/graded-height.mjs'))
const ctx=createCanvas(1920,1080).getContext('2d')
const decode=async path=>{
 const img=await loadImage(read(path))
 assert(img.width===1920&&img.height===1080)
 ctx.drawImage(img,0,0)
 return ctx.getImageData(0,0,1920,1080).data
}
assert.equal(sha(read('scripts/field/hearth/views.csv')),'f3767e024b514c9541151510c0ea58ae3fd9953f5865875a84894e406247d668')
const views=read('scripts/field/hearth/views.csv','utf8').trim().split('\n').map(s=>s.split(','))
for(const key of ['porch-door','porch-path','porch-eaves']){
 const [,x,z,X,Z,h,f,r]=views.find(a=>a[0]===key).map(Number)
 const y=height(x,z)+h,dx=X-x,dz=Z-z,dy=height(X,Z)+r-y,D=Math.hypot(dx,dy,dz),s=Math.hypot(dx,dz),focus=540/Math.tan(f*Math.PI/360)
 const project=(u,w,v=4.691)=>{
   const c0=Math.cos(-2.851),s0=Math.sin(-2.851),a=662+u*c0-v*s0-x,b=-12.367+w-y,c=-1016+u*s0+v*c0-z,d=focus*D/(a*dx+b*dy+c*dz)
   return [960+d*(-a*dz+c*dx)/s,540-d*(s*b-dy*(a*dx+c*dz)/s)/D]
 }
 const file='output/hearth-before-views/'+key+'.png'
 assert.equal(sha(read(file)),baseline[key])
 const ref=await decode(file)
 const next=dir==='--baseline'?ref:await decode(dir+'/'+key+'.png')
 function pixel(src,u,w){
  const [X,Y]=project(u,w)
  const x=X-.5,y=Y-.5,a=Math.floor(x),b=Math.floor(y)
  assert(a>=0&&b>=0&&a<1919&&b<1079)
  function g(x,y){
   const i=4*(x+1920*y)
   return src[i]*.213+src[i+1]*.715+src[i+2]*.072
  }
  const lo=g(a,b)*(a+1-x)+g(a+1,b)*(x-a),hi=g(a,b+1)*(a+1-x)+g(a+1,b+1)*(x-a)
  return lo*(b+1-y)+hi*(y-b)
 }
 const heights=key==='porch-eaves'?[27,28,29,30,31,32]:[2,3,4,5,6,7,8,9,10,11]
 const sample=src=>{
  const press=[],light=[],variation=[]
  for(const i of heights)for(const side of [-1,1])for(let k=-5;k<=5;k++){
   const u=2.7+side*(1.38+.017*k),w=.225+i*.15
   const row=t=>pixel(src,u,w+t)
   const mid=mean([.041,.059,.071,.084].map(row))
   press.push(mid-mean([.125,.132,.134].map(row)))
   light.push(mid)
   variation.push(Math.abs(row(.028)-row(.097)))
  }
  return {samples:press.length,lap:+median(press).toFixed(3),color:+median(light).toFixed(3),response:+median(variation).toFixed(3)}
 }
 const before=sample(ref),after=sample(next)
 console.log(key,{before,after})
 if(dir!=='--baseline'){
  if(after.lap<before.lap+.9)failures.push(key+' flat upper lip')
  if(Math.abs(after.color-before.color)>14)failures.push(key+' excessive change in clear-field luminance')
 }
}
assert.deepEqual(failures,[])
