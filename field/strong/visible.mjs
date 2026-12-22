// Read-only screen check. Solve the camera from logged eye and avatar foot
// instead of looking up the gameplay aim. Validate against each head mark.
// node scripts/field/strong/visible.mjs output/TEST [--all]
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFileSync as read} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const dir=process.argv[2],all=process.argv.includes('--all')
const {height}=await import(pathToFileURL(resolve('scripts/graded-height.mjs')))
const {rungs,rails}=JSON.parse(read('scripts/field/strong/evidence.json')).ortho
const [header,...lines]=read(join(dir,'strong-walk.csv'),'utf8').trim().split(/\r?\n/)
const fields=header.split(',')
const rows=lines.map(l=>Object.fromEntries(l.split(',').map((v,i)=>[fields[i],v!==''&&Number.isFinite(+v)?+v:v])))
assert.equal(rows.length,834)
const F=540/Math.tan(29*Math.PI/180),ctx=createCanvas(1920,1080).getContext('2d')
const mix=([x,z],[a,b],t)=>[x+t*(a-x),z+t*(b-z)]
const offset=([x,z],v)=>[x+.40201941*v,z+.91563115*v]
const probes=[]
rungs.forEach((p,j)=>{
 const q=mix(p,rungs[j===11?10:j+1],.5)
 for(const sign of [-1,1])probes.push(['bar',j,offset(p,sign*.68),offset(q,sign*.68)])
})
for(const [j,[a,b]] of rails.entries())for(let i=1;i<30;i++){
 const p=mix(a,b,i/30)
 probes.push(['rail',j,p,offset(p,j===0?-.36:.36)])
}
const records={},maxPitchResidual=[]
for(const r of rows){
 const f=all?r.pass==='east'&&r.frame>=49&&r.frame<=367?'frames/'+String(r.frame-49).padStart(4,'0')+'.jpg':null:r.shot?r.shot+'.png':null
 if(!f)continue
 const x=(r.east-r.eyeEast)/r.arm,z=(r.south-r.eyeSouth)/r.arm
 assert(Math.abs(Math.hypot(x,z)-1)<.0001)
 const pitch=Math.atan2(r.floor-.041-r.eyeY,r.arm)-Math.atan2(1080*r.foot-540,F)
 const c=Math.cos(pitch),s=Math.sin(pitch)
 function project([ex,sz],y){
  const dx=ex-r.eyeEast,dz=sz-r.eyeSouth,dy=y-r.eyeY
  const l=x*dx+z*dz,right=x*dz-z*dx,d=l*c+dy*s
  return [960+F*right/d,540-F*(dy*c-l*s)/d,d]
 }
 const residual=Math.abs(project([r.east,r.south],r.floor+1.929)[1]-1080*(1-r.head))
 assert(residual<.2,'Camera mismatch '+f+' '+residual)
 maxPitchResidual.push(residual)
 const pic=await loadImage(join(dir,f))
 assert.equal(pic.width,1920);assert.equal(pic.height,1080)
 ctx.drawImage(pic,0,0)
 const data=ctx.getImageData(0,0,1920,1080).data
 function light(p,lift){
  const [u,v,d]=project(p,height(...p)+lift)
  // Exclude foreground actor and HUD. Ignore projected paint at distance.
  if(d<1||d>12||Math.abs(u-960)<114||u<300||u>1620||v<212||v>1040)return null
  const y=[]
  for(let q=-2;q<=2;q++)for(let k=-2;k<=2;k++){
   const b=4*((Math.floor(v)+q)*1920+Math.floor(u)+k)
   y.push(.2126*data[b]+.7152*data[b+1]+.0722*data[b+2])
  }
  return y.sort((a,b)=>a-b)[12]
 }
 const rec=records[r.pass]??={bar:[],rail:[]}
 for(const [label,j,p,q] of probes){
  const hi=light(p,.012),lo=light(q,0)
  if(hi!==null&&lo!==null)rec[label].push([hi-lo,j,r.frame])
 }
}
assert.equal(maxPitchResidual.length,all?319:14)
for(const group of Object.values(records))for(const [k,v] of Object.entries(group)){
 v.sort((a,b)=>a[0]-b[0])
 assert(v.length)
 const good=v.filter(([delta])=>delta>20)
 // A few samples may fall under traffic, a moving shadow or a foot.
 // Both rails and the individual bars must still read clearly.
 assert(good.length/v.length>.95,'Poor paint contrast at '+k)
 group[k]={probes:v.length,clear:good.length,seen:[...new Set(good.map(r=>r[1]))].sort((a,b)=>a-b),worst:v[0],median:v[v.length>>1][0]}
}
if(!all){
 const covered=k=>new Set(Object.values(records).flatMap(r=>r[k].seen)).size
 assert.equal(covered('bar'),12)
 assert.equal(covered('rail'),2)
}
console.log(JSON.stringify({maxHeadErrorPixels:Math.max(...maxPitchResidual),records},null,1))
