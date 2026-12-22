// Decode the actual sidecar and independently compare all cover and asphalt
// faces to signed Cherry positions, owners, swatches and height offsets.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {extrasBytes} from './extras.mjs'
const {height}=await import(pathToFileURL(resolve('scripts/graded-height.mjs')))
const dir=process.argv[2]||'Unity/Assets/Resources'
const bb=readFileSync(join(dir,'Cherry.bytes')),off=bb.readInt32LE()*8+4
const ch=new Float32Array(bb.buffer,bb.byteOffset+off,(bb.length-off)/4)
const bin=readFileSync(process.argv[3]||join(dir,'StrollExtras.bytes'))
const refs=[]
assert(bin.equals(extrasBytes(dir,(i,w,d)=>refs.push([i,w,d]))))
const p=i=>[0,3,6].map(t=>{
 const n=9*i+t,k=n+ch.length/2,x=ch[n],y=ch[n+1],z=ch[n+2]
 return[x,y,z,ch[k],ch[k+1],ch[k+2],y-height(x,z)]
})
const axes=[6,12,36]
function terrain(x,z,w,d){
 if(!w)return height(x,z)
 const u=x/w,v=z/d
 const s=u-Math.floor(u),t=v-Math.floor(v),low=s+t<=1
 const X=w*(low?Math.floor(u):Math.ceil(u)),Z=d*(low?Math.floor(v):Math.ceil(v))
 const a=low?s:1-s,b=low?t:1-t
 return height(X,Z)*(1-a-b)+a*height(X+(low?w:-w),Z)+b*height(X,Z+(low?d:-d))-.54
}
function normal([a,b,c]){
 const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],X=c[0]-a[0],Y=c[1]-a[1],Z=c[2]-a[2]
 return [y*Z-z*Y,z*X-x*Z,x*Y-y*X]
}
let offBin=4,n=0
const word=()=>{offBin+=4;return bin.readInt32LE(offBin-4)}
function section(){
 const size=word();assert(size>0&&size%72===0)
 const m=new Float32Array(bin.buffer,bin.byteOffset+offBin,size/4)
 offBin+=size
 return Array.from({length:size/72},(_,i)=>[0,3,6].map(t=>{
  const j=9*i+t,k=j+m.length/2
  return [m[j],m[j+1],m[j+2],m[k],m[k+1],m[k+2]]
 }))
}
assert.equal(bin.toString('ascii',0,4),'SXR1');assert.equal(word(),5)
const ids=new Map(),visible=new Set(),cover=Array.from({length:10},()=>new Map())
for(const i of [163952,189922,204386,218866,233346,247826]){
 for(let k=0;k<(i===163952?158:92);k++)ids.set(i+k,i===163952?-2:0)
}
let peak=0,worst=0,minDot=1,coverageError=0,liftError=0
for(let r=0;r<5;r++){
 const [cx,cz,hx,hz,tag]=[word(),word(),word(),word(),word()]
 assert(cx===Math.floor(hx/2)&&cz===Math.floor(hz/2))
 for(let s=0;s<10;s++)for(const tri of section()){
   const [i,w,d]=refs[n++]
   assert(ids.get(i)===tag)
   assert(w===(s?axes[(s-1)%3]:0)&&d===(s?axes[Math.floor((s-1)/3)]:0))
   const src=p(i),N=normal(src),R=normal(tri)
   const cos=N.reduce((v,a,j)=>v+a*R[j],0)/Math.hypot(...N)/Math.hypot(...R)
   minDot=Math.min(minDot,cos)
   if(!s){
     assert(!visible.has(i));visible.add(i)
     assert.deepEqual(tri,src.map(a=>a.slice(0,6)))
   }
   const y=src.map(q=>q[6]),floor=Math.min(...y),ceil=Math.max(...y)
   const lifts=tri.map(([x,h,z,r,u,v])=>{
     assert(x>=72*hx&&x<=72*(hx+1)&&z>=72*hz&&z<=72*(hz+1))
     if(tag===0)assert.deepEqual([r,u,v],src[0].slice(3,6))
     else{
        assert.equal(r,-2)
        const [a,b,c]=src
        const det=-N[1],t=((x-a[0])*(c[2]-a[2])-(z-a[2])*(c[0]-a[0]))/det
        const k=((z-a[2])*(b[0]-a[0])-(x-a[0])*(b[2]-a[2]))/det
        const mix=j=>a[j]*(1-t-k)+b[j]*t+c[j]*k
        peak=Math.max(peak,Math.abs(mix(4)-u),Math.abs(mix(5)-v))
     }
     const l=h-terrain(x,z,w,d)
     liftError=Math.max(liftError,l-ceil,floor-l)
     return [x,h,z,l]
   })
   const A=N[1]!==0?R[1]/N[1]:Math.hypot(...R)/Math.hypot(...N)
   const v=cover[s];v.set(i,(v.get(i)??0)+A)
   if(s)for(const points of [lifts,[lifts[0],lifts[1]],[lifts[1],lifts[2]],[lifts[0],lifts[2]]]){
      const mean=j=>points.reduce((t,p)=>t+p[j],0)/points.length
      worst=Math.max(worst,Math.abs(mean(1)-mean(3)-terrain(mean(0),mean(2),w,d)))
   }
 }
}
assert.equal(n,refs.length);assert.equal(visible.size,618)
for(const group of cover){
 assert.equal(group.size,618)
 for(const [i,A]of group)coverageError=Math.max(coverageError,Math.abs(1-A))
}
let burial=Infinity
for(const side of [1,-1]){
 const seam=section();assert.equal(seam.length,2)
 for(const tri of seam){
  assert(normal(tri)[0]*side>0)
  for(const [x,y,z,r]of tri){
   assert(x===720&&r===-2&&z>=-1078.95057&&z<=-1077.4049)
   if(y<height(x,z)-.1)for(const d of axes)for(const w of axes)burial=Math.min(burial,terrain(x,z,w,d)-y)
  }
 }
}
assert.equal(offBin,bin.length)
console.log({n,minDot,peak,worst,liftError,coverageError,burial})
let maxGain=0,maxLoss=0,maxAreaError=0,sym=0
for(const [s,group]of cover.entries()){
 let loss=0,gain=0,net=0
 for(const [i,A]of group){
   const N=normal(p(i))
   const diff=(A-1)*(N[1]?Math.abs(N[1]):Math.hypot(...N))/2
   maxAreaError=Math.max(maxAreaError,Math.abs(diff))
   loss+=Math.max(0,-diff);gain+=Math.max(diff,0);net+=diff
 }
 maxGain=Math.max(maxGain,gain);maxLoss=Math.max(maxLoss,loss);sym=Math.max(sym,Math.abs(net))
}
console.log({maxAreaError,maxGain,maxLoss,sym})
// X and Z near this lot have Float32 ulps 61 and 122 micrometres.
// Compare absolute displaced area against one rounded edge at the full
// perimeter (rather than a flat percent tolerance on 6 mm strips).
for(const group of cover)for(const [i,A]of group){
 const tri=p(i),N=normal(tri)
 const perimeter=tri.reduce((sum,a,j)=>{const b=tri[(j+1)%3]
   return sum+Math.hypot(a[0]-b[0],a[2]-b[2],N[1]?0:a[6]-b[6])},0)
 const diff=Math.abs(A-1)*(N[1]?Math.abs(N[1]):Math.hypot(...N))/2
 assert(diff<.000070*perimeter,'excess face drift '+i+' – '+(diff/perimeter))
}
assert(minDot>.95&&peak<.00002&&worst<.00002&&liftError<.000002&&sym<.00012&&Number.isFinite(burial)&&burial>.15)
