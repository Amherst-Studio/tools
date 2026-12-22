// Run from project root once garage.mjs is installed. Does not write any files.
// Compare the exact float32 door overlay with the actual packed 1077 apron.
import {Model} from '../../../src/models.js'
import {garageDetail} from './garage.mjs'
import {readFileSync as read} from 'node:fs'
import assert from 'node:assert/strict'
import {planFor} from '../../home-plan.mjs'
const plan=planFor(662,-1016,-2.851)
assert.equal(plan.bay,-9.92)
assert.equal(plan.garage,.39)
const m=garageDetail(new Model())
assert.deepEqual(m.point(1,2,3),[1,2,3])
assert.equal(m.pos.length,m.col.length)
assert(m.pos.every(Number.isFinite)&&m.col.every(Number.isFinite))
const f32=new Float32Array(m.pos)
const c=Math.cos(-2.851),s=Math.sin(-2.851)
const project=(x,y,z)=>[(x-662)*c+(z+1016)*s+9.92,y+12.367,(z+1016)*c-(x-662)*s-.39]
const tri=(a,i)=>[0,3,6].map(j=>project(...a.subarray(i+j,i+j+3)))
const buf=read('Unity/Assets/Resources/Cherry.bytes'),head=4+8*buf.readUInt32LE(0)
const raw=new Float32Array(buf.buffer,buf.byteOffset+head,(buf.length-head)/4)
const drive=[]
for(let i=0;i<raw.length/2;i+=9){
 if(raw[raw.length/2+i]!==-2||raw[i]<657||raw[i]>695||raw[i+2]<-1032||raw[i+2]>-1000)continue
 const t=tri(raw,i)
 if(!t.every(a=>a[0]<-3)&&!t.every(a=>a[0]>3)&&!t.every(a=>a[2]<0)&&!t.every(a=>a[2]>1))drive.push(t)
}
const det=(a,b,d)=>(b[0]-a[0])*(d[2]-a[2])-(b[2]-a[2])*(d[0]-a[0])
const elev=([a,b,c],p)=>(a[1]*det(b,c,p)+b[1]*det(c,a,p)+c[1]*det(a,b,p))/det(a,b,c)
const ct=([a,b,c])=>{
 let [x,y,z]=b.map((v,i)=>v-a[i]),[X,Y,Z]=c.map((v,i)=>v-a[i])
 return [y*Z-Y*z,z*X-Z*x,x*Y-X*y]
}
// Clip along all three apron edges in plan, carrying original heights.
 // This works for the vertical shoe too. The difference of two planar
 // heights has its extrema at these clipped vertices.
function clip(src,t){
 let points=src.slice()
 for(let k=0;k<3;k++){
  let a=t[k],b=t[(k+1)%3],d=Math.sign(det(...t)),next=[]
  for(let i=0;i<points.length;i++){
   const p=points[i],q=points[(i+1)%points.length],u=d*det(a,b,p),v=d*det(a,b,q)
   if(u>=0)next.push(p)
   if((u<0)!==(v<0))next.push(p.map((r,j)=>r+(q[j]-r)*u/(u-v)))
  }
  points=next
 }
 return points
}
let low=Infinity,loc=0,n=0,mincross=Infinity,maxDust=-3,maxV=0,minimumGlass=1,glass=0
let widths=[],jambGap=Infinity
for(let i=0;i<f32.length;i+=9){
 const t=tri(f32,i),v=ct(t)
 const area2=Math.hypot(...v)
 mincross=Math.min(mincross,area2)
 maxV=Math.max(maxV,...t.map(p=>p[2]))
 if(i/9>=504&&i/9<549)maxDust=Math.max(maxDust,...t.map(p=>p[1]))
 if(m.col[i]===1&&m.col[i+1]===1&&m.col[i+2]===0){minimumGlass=Math.min(minimumGlass,v[2]/area2);glass++}
 if(t.every(p=>p[1]>-.245))continue
 for(let p of t)if(p[1]<=-.245)assert(drive.some(d=>clip([p],d).length),'Drive missing below '+p)
 let found=0
 for(let d of drive)for(let p of clip(t,d)){
  found++;n++
  const gap=p[1]-elev(d,p)
  if(i/9>1200)jambGap=Math.min(jambGap,gap)
  if(gap<low){low=gap;loc={p,i:i/9}}
 }
 if(!found)widths.push(i/9)
}
console.log({drive:drive.length,n,low,loc,mincross,maxDust,maxV,minimumGlass,glass,jambGap,unroofed:widths.length})
for(let x of [-2.493,0,2.493]){
 const p=[x,0,.2615]
 for(const d of drive)if(clip([p],d).length)console.log({x,y:elev(d,p),priorFace:-.4515-elev(d,p),priorSeal:-.6685-elev(d,p)})
}
assert(low>.002&&low<.006)
assert(jambGap>.009)
assert(!widths.length)
assert(maxV<.40)
assert(mincross>1e-5)
assert.equal(glass,12)
assert(minimumGlass>.9999)
assert(maxDust<-.301)
