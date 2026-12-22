// Supplement the independent packed-geometry check with source attribution
// and coverage per individual face. Run from the repository root.
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {bendFrontsBytes,bendSpans} from './fronts.mjs'
const res=process.argv[2]||'Unity/Assets/Resources',path=process.argv[3]||join(res,'BendFronts.bytes')
const signed=read(join(res,'Cherry.bytes')),off=4+8*signed.readInt32LE(),base=(signed.length-off)/2
const source=i=>[0,12,24].map(k=>[0,4,8,base,base+4,base+8].map(j=>signed.readFloatLE(off+i*36+j+k)))
const seen=new Map(),near=new Set(),old=new Set(),winding=(a,b,c)=>{
 const [x,y,z]=b.map((q,j)=>q-a[j]),[u,v,w]=c.map((q,j)=>q-a[j])
 return [y*w-z*v,z*u-x*w,x*v-y*u]
}
let texture=0,small=Infinity,minCos=1,total=0
const bytes=bendFrontsBytes(res,(i,w,d,...p)=>{
 const key=i+','+w+','+d
 const [a,b,c]=source(i)
 const m=winding(a,b,c),n=winding(...p)
 const dot=m.reduce((v,q,j)=>v+n[j]*q,0)/(Math.hypot(...n)*Math.hypot(...m))
 small=Math.min(small,Math.hypot(...n)); minCos=Math.min(minCos,dot)
 if(!w){
  for(const q of [a,b,c])old.add(i+':'+q.join(','))
  for(const q of p)near.add(i+':'+q.join(','))
 }
 if(a[3]<0){
  for(const [x,y,z,slot,u,v] of p){
   assert(slot===a[3])
   const t=((z-a[2])*(c[0]-a[0])-(x-a[0])*(c[2]-a[2]))/m[1]
   const s=((b[2]-a[2])*(x-a[0])-(b[0]-a[0])*(z-a[2]))/m[1]
   const mix=j=>a[j]+t*(b[j]-a[j])+s*(c[j]-a[j])
   texture=Math.max(texture,Math.abs(mix(4)-u),Math.abs(mix(5)-v))
  }
 }else for(const q of p)assert.deepEqual(q.slice(3),a.slice(3))
 const ratio=a[3]<0?n[1]/m[1]:Math.hypot(n[0],n[2])/Math.hypot(m[0],m[2])
 assert(ratio>0)
 seen.set(key,(seen.get(key)||0)+ratio);total++
})
assert(bytes.equals(read(path)))
const sourceCount=bendSpans(res).reduce((s,q)=>s+q.count,0)
assert.equal(sourceCount,2467)
assert.equal(seen.size,sourceCount*10)
const missing=[...old].filter(q=>!near.has(q))
// A raw fractional error is misleading for very thin pieces. Report all
// changes over 1% by face. Bound the actual plan-area error from the signed
// precision: x is [512,1024), |z| <=2048 and the corner can move at most
// half a Float32 spacing on either axis. The shoelace sum then changes
// by <= perimeter * drift + 0.5 * N * drift^2 (N <=7 clipped vertices).
const unit=Math.hypot(2**-15,2**-14)
let worst=0,maxFraction=0,edgeRatio=0
const thin=[]
for(const [key,ratio]of seen){
 const i=Number(key.split(',')[0]),p=source(i)
 const delta=Math.abs(ratio-1)
 if(p[0][3]>0){edgeRatio=Math.max(edgeRatio,delta);continue}
 const [a,b,c]=p,area=winding(a,b,c)[1]/2
 const perimeter=p.reduce((q,[x,y,z],j)=>{
  assert(x>=512&&x<1024&&z> -2048&&z<0)
  const next=p[(j+1)%3]
  return q+Math.hypot(x-next[0],z-next[2])
 },0)
 const change=delta*area
 if(delta>.01)thin.push({key,relative:delta,area,change})
 worst=Math.max(worst,change)
 maxFraction=Math.max(maxFraction,change/(perimeter*unit+3.5*unit*unit))
}
console.log({sourceCount,total,sourceCorners:old.size,missing:missing.length,minCos,small,
 texture,worst,maxFraction,edgeRatio,thin,sha:createHash('sha256').update(bytes).digest('hex')})
assert.equal(missing.length,0)
assert(minCos>.95&&small>1e-8&&texture<.00005&&maxFraction<=1&&edgeRatio<.01)
