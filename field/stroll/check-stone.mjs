// Read actual SST1 output back. Test UV coverage and barycentric provenance
// against Cherry, including all vertical walls by using the texture domain.
import {stoneBytes} from './stone.mjs'
import {readFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const {height}=await import(pathToFileURL(resolve('scripts/graded-height.mjs')))
const root=process.argv[2]||'Unity/Assets/Resources'
const file=readFileSync(process.argv[3]||join(root,'StrollStone.bytes'))
const src=readFileSync(join(root,'Cherry.bytes')),f=4+src.readUInt32LE()*8
const m=new Float32Array(src.buffer,src.byteOffset+f,(src.length-f)/4),K=m.length/2
const refs=[]
const generated=stoneBytes(root,(i,dx,dz,...t)=>{
 const c=k=>Math.floor(t.reduce((n,p)=>n+p[k],0)/(3*72))
 refs.push([i*9,dx,dz,c(2)*100+c(0)])
})
refs.sort((a,b)=>a[3]-b[3])
assert(file.equals(generated))
const ids=new Set()
for(let j=0;j<K;j+=9)if(m[K+j]===-14)ids.add(j)
assert.equal(ids.size,3064)
let off=4,it=0
const word=()=>{off+=4;return file.readInt32LE(off-4)}
const read=()=>{
 const size=word(),a=new Float32Array(file.buffer,file.byteOffset+off,size/4)
 assert(size>0&&size%72===0)
 off+=size
 return Array.from({length:size/72},(_,j)=>[0,3,6].map(v=>{
  const i=j*9+v,t=i+a.length/2
  assert.equal(a[t],-14)
  return [a[i],a[i+1],a[i+2],a[t+1],a[t+2]]
 }))
}
const span=[0,6,12,36]
function grade(x,z,w,d){
 const a=Math.floor(x/w)*w,b=Math.floor(z/d)*d,u=(x-a)/w,v=(z-b)/d
 const mix=u+v<=1?[a,b,u,v,w,d]:[a+w,b+d,1-u,1-v,-w,-d]
 const [X,Z,p,q,W,D]=mix
 return height(X,Z)*(1-p-q)+p*height(X+W,Z)+q*height(X,Z+D)-.54
}
const coverage=Array.from({length:10},()=>new Map()),seen=new Set()
let dxz=0,dy=0,worst=0,maxInterior=0,bad=0,seam=0
const cross=(x,y,u,v)=>x*v-y*u
assert.equal(file.toString('ascii',0,4),'SST1');assert.equal(word(),6)
for(let r=0;r<6;r++){
 const [cx,cz,hx,hz]=[word(),word(),word(),word()]
 assert.equal(cx,Math.floor(hx/2));assert.equal(cz,Math.floor(hz/2))
 assert((cx===4||cx===5)&&cz===-8)
 for(let s=0;s<10;s++){
  const w=s?span[1+(s-1)%3]:0,d=s?span[1+Math.floor((s-1)/3)]:0
  for(const tri of read()){
   const [j,W,D]=refs[it++]
   assert(ids.has(j)&&w===W&&d===D)
   const tag=s+'|'+tri.map(q=>q.slice(0,3).join()).sort().join(';')
   assert(!seen.has(tag),'duplicate XYZ '+tag);seen.add(tag)
   const p=[j,j+3,j+6].map(k=>[m[k],m[k+1],m[k+2],m[k+K+1],m[k+K+2],m[k+1]-height(m[k],m[k+2])])
   const [a,b,c]=p,B=b[3]-a[3],C=c[3]-a[3],F=b[4]-a[4],G=c[4]-a[4],det=cross(B,F,C,G)
   const q=tri.map(([x,y,z,u,v])=>{
    assert(x>=72*hx&&x<=72*(hx+1)&&z>=72*hz&&z<=72*(hz+1))
    const t=cross(u-a[3],v-a[4],C,G)/det,k=cross(B,F,u-a[3],v-a[4])/det
    const mix=i=>a[i]*(1-t-k)+b[i]*t+c[i]*k
    dxz=Math.max(dxz,Math.abs(x-mix(0)),Math.abs(z-mix(2)))
    dy=Math.max(dy,Math.abs(y-(s?grade(x,z,w,d)+mix(5):mix(1))))
    return [t,k,x,y,z,mix(5)]
   })
   const [l,h,g]=q
   const area=cross(h[0]-l[0],h[1]-l[1],g[0]-l[0],g[1]-l[1])
   if(!(area>0))bad++
   const dict=coverage[s]
   dict.set(j,(dict.get(j)??0)+area)
   if(s)for(const rows of [q,[l,h],[h,g],[l,g]]){
    const mid=i=>rows.reduce((s,r)=>s+r[i],0)/rows.length
    maxInterior=Math.max(maxInterior,Math.abs(mid(3)-grade(mid(2),mid(4),w,d)-mid(5)))
   }
  }
 }
}
for(const c of coverage){assert.equal(c.size,3064);for(const v of c.values())worst=Math.max(worst,Math.abs(v-1))}
let burial=100
for(let dir of [1,-1]){
 const clips=read()
 assert.equal(clips.length,210)
 for(const [a,b,c]of clips){
  assert(a[0]===720&&b[0]===720&&c[0]===720)
  assert(dir*cross(b[1]-a[1],b[2]-a[2],c[1]-a[1],c[2]-a[2])>0)
 }
 for(let i=8;i<clips.length;i+=10){
  const low=[clips[i][0],clips[i+1][1]]
  for(const d of [6,12,36])for(const p of low)burial=Math.min(burial,grade(p[0],p[2],6,d)-p[1])
 }
}
assert.equal(off,file.length)
console.log({it,dxz,dy,worst,bad,maxInterior,burial})
assert(dxz<.0001&&dy<.00001&&bad===0&&maxInterior<.0001&&burial>.12&&worst<.00004)
