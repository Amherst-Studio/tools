// Stroll. The signed loop already owns the weathered joint atlas, curved
// returns, gutter, driveway reveals and lowered noses. Preserve their UVs,
// including the vertical sides whose projected plan area is exactly zero.
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const {height}=await import(pathToFileURL(resolve('scripts/graded-height.mjs')))
const f=Math.fround
const xyz=(p,i)=>[p[i],p[i+1],p[i+2]]
const lerp=(a,b,t)=>a.map((x,i)=>x+t*(b[i]-x))
const scalar=(a,b,p)=>a*p[0]+b*p[2]
function split(polys,a,b){
 const rows=[]
 for(const p of polys){
   let r=p
   const ts=p.map(q=>scalar(a,b,q)),lo=Math.min(...ts),hi=Math.max(...ts)
   for(let j=Math.floor(lo)+1;j<hi;j++){
     let first=[],last=[]
     for(let k=0;k<r.length;k++){
       const A=r[k],B=r[(k+1)%r.length],s=scalar(a,b,A)-j,t=scalar(a,b,B)-j
       if(s<=0)first.push(A)
       if(s>=0)last.push(A)
       if(s*t<0){
         const q=lerp(A,B,s/(s-t))
         if(a===0)q[2]=j/b
         if(b===0)q[0]=j/a
         first.push(q);last.push(q)
       }
     }
     if(first.length>=3)rows.push(first)
     r=last
   }
   if(r.length>=3)rows.push(r)
 }
 return rows
}
function horizon(x,z,dx,dz){
 const a=dx*Math.floor(x/dx),b=dz*Math.floor(z/dz),s=(x-a)/dx,t=(z-b)/dz
 const A=height(a,b),B=height(a+dx,b),C=height(a,b+dz),D=height(a+dx,b+dz)
 return (s+t<=1?A*(1-s-t)+B*s+C*t:D*(s+t-1)+C*(1-s)+B*(1-t))-.54
}
const raw=a=>Buffer.from(Float32Array.from(a).buffer)
function section(input,dx,dz,trace){
 const pos=[],uv=[]
 for(const {face,p}of input){
   const pieces=dx?split(split(split([p],1/dx,0),0,1/dz),1/dx,1/dz):[p]
   for(const piece of pieces){
     const out=piece.map(([X,Y,Z,h,u,v])=>{
       const x=f(X),z=f(Z),y=f(dx?horizon(x,z,dx,dz)+h:Y)
       return [x,y,z,-14,f(u),f(v),h]
     })
     for(let j=2;j<out.length;j++){
       const a=out[0],b=out[j-1],c=out[j]
       const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],X=c[0]-a[0],Y=c[1]-a[1],Z=c[2]-a[2]
       const area=Math.hypot(x*Y-y*X,z*X-x*Z,y*Z-z*Y)
       if(area<1e-11)continue
       for(const q of [a,b,c]){
         pos.push(q[0],q[1],q[2])
         uv.push(-14,q[4],q[5])
       }
       trace?.(face,dx,dz,a,b,c)
     }
   }
 }
 assert(pos.length>0)
 return Buffer.concat([raw(pos),raw(uv)])
}
export function stoneBuckets(resources='Unity/Assets/Resources',trace){
 const ch=readFileSync(join(resources,'Cherry.bytes')),off=4+8*ch.readInt32LE()
 const words=(ch.length-off)/8,M=new Float32Array(ch.buffer,ch.byteOffset+off,2*words)
 const groups=new Map(),list=[]
 let n=0
 for(let i=0;i<words;i+=9){
   if(M[i+words]!==-14)continue
   const tri=[i,i+3,i+6].map(k=>{
     const [x,y,z]=xyz(M,k),[id,u,v]=xyz(M,k+words)
     assert.equal(id,-14);return [x,y,z,y-height(x,z),u,v]
   })
   n++
   for(const p of split(split([tri],1/72,0),0,1/72)){
     const cell=i=>Math.floor(p.reduce((s,q)=>s+q[i],0)/p.length/72)
     const hx=cell(0),hz=cell(2),K=hx+','+hz
     if(!groups.has(K))groups.set(K,{cx:Math.floor(hx/2),cz:Math.floor(hz/2),hx,hz,input:[]})
     groups.get(K).input.push({face:i/9,p})
   }
 }
 assert.equal(n,3064);assert.equal(groups.size,6)
 for(const {hx,hz,cx,cz,input}of groups.values()){
   const live=section(input,0,0,trace)
   const parts=[6,12,36].flatMap(dz=>[6,12,36].map(dx=>section(input,dx,dz,trace)))
   list.push({hx,hz,cx,cz,live,parts})
 }
 return list.sort((a,b)=>a.hz-b.hz||a.hx-b.hx)
}
const words=(...a)=>Buffer.from(Int32Array.from(a).buffer)
// At x=720 the loop is almost tangent to a residency edge. Close only
// exposed cut segments, never the open joints. These end faces have zero
// plan area. Tile the stone side texture at the original ~170 mm reveal.
// The first buffer faces +X (cell 4 active), the second faces −X (5 active).
function returns(seams,west){
 const pos=[],tags=[]
 for(const [a,b]of seams){
   const floor=p=>Math.min(...[6,12,36].map(d=>horizon(720,p[2],6,d)))-.16
   const y=floor(a),z=floor(b),span=Math.max(a[1]-y,b[1]-z)
   const n=Math.ceil(span/.17),row=Math.floor(a[5]*4)
   const corner=(p,Y,t,v)=>[720,p[1]+(Y-p[1])*t,p[2],-14,p[4],(row+.008+.984*v)/4]
   for(let j=0;j<n;j++){
     const A=corner(a,y,j/n,.52),B=corner(b,z,j/n,.52)
     const C=corner(a,y,(j+1)/n,.24),D=corner(b,z,(j+1)/n,.24)
     for(const v of (west?[C,A,B,B,D,C]:[C,B,A,B,C,D])){
       pos.push(...v.slice(0,3));tags.push(...v.slice(3))
     }
   }
 }
 return Buffer.concat([raw(pos),raw(tags)])
}
export function stoneBytes(resources='Unity/Assets/Resources',trace){
 const seams=[]
 const buckets=stoneBuckets(resources,(i,dx,dz,...p)=>{
   trace?.(i,dx,dz,...p)
   if(dx||p.some(q=>q[0]>720))return
   const edge=p.filter(q=>q[0]===720).sort((a,b)=>a[2]-b[2])
   if(edge.length===2&&edge[0][2]<edge[1][2])seams.push(edge)
 })
 assert.equal(seams.length,21)
 const output=[Buffer.from('SST1'),words(buckets.length)]
 for(const {cx,cz,hx,hz,live,parts}of buckets){
   output.push(words(cx,cz,hx,hz))
   for(const section of [live,...parts])output.push(words(section.length),section)
 }
 for(const west of [true,false]){
   const cap=returns(seams,west)
   output.push(words(cap.length),cap)
 }
 return Buffer.concat(output)
}

// Reuse these exact terrain cuts in the matching inlet and apron sidecar.
export {split,horizon}
