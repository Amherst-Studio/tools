// Exact FrontView camera poses. Keep the daylight seam proof separate from
// the byte-level checks in check-lod.mjs. The historical captures are an
// expected failure for the untextured, unpaved outer model.
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {createHash} from 'node:crypto'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const local=path=>import(pathToFileURL(resolve(path)))
const here='scripts/field/ridge/'
const {height}=await local('scripts/graded-height.mjs')
const {ridgeLotBytes}=await local(here+'lot-lod.mjs')
const {ridgeRoofBytes}=await local(here+'far.mjs')
const digest=b=>createHash('sha256').update(b).digest('hex')
const csv=read(here+'distance.csv','utf8')
assert.equal(digest(csv),'2a3c3c9dfbf6d21880430ad9872b4b3ac09b03070366cbf9eebc34b28a800bf2')
const [argument]=process.argv.slice(2)
const control=argument==='--historical'
const dir=control?'output/ridge-before-distance':argument
assert(dir,'Pass signed output directory or --historical')
const log=read(dir+'/game.log','utf8')
assert(/^AMHERST device .* Metal 1920x1080 offscreen=True/m.test(log))
assert(!/Shader error:|^ERROR: Shader|Exception:|AMHERST failed|Unhandled Exception/m.test(log))
const poses=new Map(csv.trim().split('\n').map(line=>{
 const [name,...v]=line.split(',')
 return [name,v.map(Number)]
}))
const w=1920,h=1080,N=w*h
const ctx=createCanvas(w,h).getContext('2d')
function projection([x,z,X,Z,h,f,t]){
 const y=height(x,z)+h,dy=height(X,Z)+t-y,dx=X-x,dz=Z-z
 const D=Math.hypot(dx,dy,dz),s=Math.hypot(dx,dz),focus=540/Math.tan(f*Math.PI/360)
 return ([a,b,c])=>{
  a-=x;b-=y;c-=z
  const r=(a*dx+b*dy+c*dz)/D,d=focus/r
  return [960+d*(-a*dz+c*dx)/s,540-d*(s*b-dy*(a*dx+c*dz)/s)/D,r]
 }
}
function mesh(b,grid){
 let off=4
 for(let i=0;i<grid;i++)off+=12+b.readUInt32LE(off+8)
 const count=b.readUInt32LE(off+8)/72
 return Array.from({length:count},(_,i)=>{
   const k=off+12+i*36,key=Math.min(0,b.readFloatLE(k+count*36))
   return [key,...[0,12,24].map(d=>[0,4,8].map(a=>b.readFloatLE(k+a+d)))]
 })
}
const shell=mesh(ridgeRoofBytes(),0)
const pavement=ridgeLotBytes()
const layer={0:'opaque','-10':'slate','-8':'glass','-30':'steps','-2':'drive','-17':'walk'}
async function view(name){
 const eye=poses.get(name),proj=projection(eye)
 const tile=name.endsWith('west')?1:3
 const order=Array(N).fill(null),depth=new Float32Array(N).fill(Infinity)
 // The two inner images have near elevations. The 6x6 lot represents
 // the same plan, with heights reset to the exact near grade here.
 const lot=mesh(pavement,tile)
 if(name.includes('inner'))for(const [key,...v]of lot)
   for(const p of v)p[1]=height(p[0],p[2])+(key===-2?.026:.036)
 for(const [id,...v]of [...lot,...shell]){
   const p=v.map(proj),X=p.map(t=>t[0]),Y=p.map(t=>t[1])
   const [a,b,c]=p
   const det=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
   if(Math.abs(det)<1e-4)continue
   for(let y=Math.floor(Math.min(...Y));y<=Math.max(...Y);y++)
   for(let x=Math.floor(Math.min(...X));x<=Math.max(...X);x++){
     const r=x+.5-c[0],s=y+.5-c[1]
     const u=((b[1]-c[1])*r+(c[0]-b[0])*s)/det,v=((c[1]-a[1])*r+(a[0]-c[0])*s)/det
     if(u<0||v<0||u+v>1||x<0||x>=w||y<0||y>=h)continue
     const i=x+y*w,z=1/(u/a[2]+v/b[2]+(1-u-v)/c[2])
     if(z<depth[i]){depth[i]=z;order[i]=layer[id]}
   }
 }
 const img=await loadImage(read(dir+'/'+name+'.png'))
 assert(img.width===w&&img.height===h)
 ctx.drawImage(img,0,0)
 const rgba=ctx.getImageData(0,0,w,h).data
 return {rgba,order}
}
const median=a=>a.sort((a,b)=>a-b)[a.length>>1]
const table=[]
for(const angle of ['west','north']){
 const views=await Promise.all(['inner','outer'].map(k=>view('ridge-'+k+'-'+angle)))
 const [A,B]=views
 for(const face of ['slate','glass','opaque','drive','walk']){
   const ids=[]
   for(let j=0;j<N;j++){
     if(B.order[j]!==face||A.order[j]!==face)continue
     if([-2,2,2*w,-2*w].every(k=>A.order[j+k]===face&&B.order[j+k]===face))ids.push(j)
   }
   if(!ids.length)continue
   const [a,b]=views.map(({rgba:d})=>{
     const luma=i=>(d[i*4]+d[i*4+1]*2+d[i*4+2])/4
     const y=ids.map(luma),avg=median(y)
     const chroma=median(ids.map(j=>d[j*4+2]-d[j*4]))
     return [avg,chroma,median(ids.map(i=>Math.abs(luma(i)-luma(i+2))))]
   })
   const mad=median(ids.map(j=>Math.max(...[0,1,2].map(i=>Math.abs(A.rgba[j*4+i]-B.rgba[j*4+i])))))
   table.push({angle,face,n:ids.length,a,b,mad})
 }
}
console.log(JSON.stringify({dir,table}))
// Albedo variation on the slate, blue/grey pavement relative to the warm
// terrain, and agreement of corresponding glass/opaque pixels between poses.
// Differences in surrounding trees and cast shadows remain a visual review.
const problems=[]
for(const angle of ['west','north']){
 const group=table.filter(row=>row.angle===angle)
 assert.equal(group.length,5)
 for(const {face,n,a,b,mad} of group){
   const guard=(ok,reason)=>{if(!ok)problems.push([angle,face,reason])}
   if(face==='slate'){
     guard(n>42000&&a[2]>=1&&b[2]>=1,'flat roof texture')
     guard(mad<=12&&Math.abs(a[1]-b[1])<=5,'slate color or orientation changed')
   }
   if(face==='glass'||face==='opaque')guard(n>200&&Math.abs(a[0]-b[0])<25,'facade difference')
   if(face==='drive'){
     guard(n>17000&&a[1]>6&&b[1]>6,'ground instead of asphalt')
     guard(Math.abs(a[1]-b[1])<6&&mad<14,'asphalt difference')
   }
   if(face==='walk')guard(n>2100&&Math.abs(a[0]-b[0])<23&&mad<25,'walk lost')
 }
}
if(control){
 assert(problems.some(p=>p[1]==='slate')&&problems.some(p=>p[1]==='drive')&&problems.some(p=>p[1]==='walk'))
 console.log('Historical negative control only',problems)
}else assert.deepEqual(problems,[])
