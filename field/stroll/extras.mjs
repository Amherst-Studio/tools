// Stroll. Transfer only the five signed RGB castings and private drive
// 1083 into their own exclusive terrain owners. No resampling of the art.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {split,horizon} from './stone.mjs'
const {height}=await import(pathToFileURL(resolve('scripts/graded-height.mjs')))
const spans=[
 // Cherry first, count, LoopPackets owner, first triangle after SplitPorch, tag.
 [163952,158,7,2738,-2],
 [189922,92,9,3164,0], [204386,92,2,4828,0],
 [218866,92,9,11583,0],[233346,92,9,15684,0],[247826,92,9,19832,0]
]
const f=Math.fround
const ints=(...a)=>Buffer.from(Int32Array.from(a).buffer)
const floats=a=>Buffer.from(Float32Array.from(a).buffer)
const pair=(p,c)=>Buffer.concat([floats(p),floats(c)])
function locate(resources){
 const pkt=readFileSync(join(resources,'LoopPackets.bytes'))
 assert.equal(pkt.toString('ascii',0,4),'LCH1')
 const rows=new Map()
 let at=12
 const next=()=>{at+=4;return pkt.readInt32LE(at-4)}
 for(let id=0;id<10;id++){
   let count=next(),j=id===2?-47641:0
   while(count--){
     const start=next(),n=next()
     for(const [i,l,owner,offset,tag]of spans){
       for(let k=Math.max(i,start);k<Math.min(i+l,start+n);k++){
         assert(id===owner&&offset+k-i===j+k-start)
         assert(!rows.has(k));rows.set(k,tag)
       }
     }
     j+=n
   }
 }
 assert.equal(rows.size,618);assert.equal(at,pkt.length)
 return rows
}
function bake(row,w,d,trace){
 const pos=[],rgb=[]
 for(const {i,p}of row.input){
   // 1083 was already cut into 3 m terrain cells. Recutting the
   // rounded diagonal at a coarser square creates subpixel slivers.
   const cuts=w&&!(row.tag===-2&&w===d)?split(split(split([p],1/w,0),0,1/d),1/w,1/d):[p]
   for(const q of cuts)for(let j=2;j<q.length;j++){
     const points=[q[0],q[j-1],q[j]].map(([x,y,z,lift,r,g,b])=>{
       x=f(x);z=f(z)
       return [x,w?f(horizon(x,z,w,d)+lift):y,z,f(r),f(g),f(b)]
     })
     const [a,b,c]=points
     const A=b[0]-a[0],B=b[1]-a[1],C=b[2]-a[2],X=c[0]-a[0],Y=c[1]-a[1],Z=c[2]-a[2]
     if(row.tag===-2)assert(C*X-A*Z>0)
     if(Math.hypot(B*Z-C*Y,C*X-A*Z,A*Y-B*X)<1e-11)continue
     for(const [x,y,z,r,g,k]of points){
       pos.push(x,y,z);rgb.push(r,g,k)
     }
     trace?.(i,w,d,...points)
   }
 }
 assert(pos.length)
 return pair(pos,rgb)
}
// The crossing consists of a single short edge shared by two original
// triangles. Extrude only that joint when exactly one owner is visible.
// Carry drive UVs down at their original scale, with independent winding.
function seam([a,b],west){
 const P=[],R=[],depth=q=>q[1]-Math.min(...[6,12,36].map(d=>horizon(q[0],q[2],6,d)))+.16
 const drop=q=>{const t=depth(q);return [q[0],q[1]-t,q[2],0,-2,q[5]+t/5.56,q[6]]}
 const c=drop(a),d=drop(b)
 for(const q of west?[c,a,b,b,d,c]:[c,b,a,b,c,d]){
   P.push(q[0],q[1],q[2]);R.push(-2,q[5],q[6])
 }
 return pair(P,R)
}
export function extrasBytes(resources='Unity/Assets/Resources',trace){
 const b=readFileSync(join(resources,'Cherry.bytes')),off=4+b.readInt32LE()*8
 const m=new Float32Array(b.buffer,b.byteOffset+off,(b.length-off)/4),k=m.length/2
 const groups=new Map(),edges=[[],[]],rows=locate(resources)
 for(const [i,tag]of [...rows].sort((a,b)=>a[0]-b[0])){
   const p=[0,3,6].map(j=>{
     const n=i*9+j,x=m[n],y=m[n+1],z=m[n+2],r=m[n+k]
     assert(tag?r===tag:r>=0&&r<=1)
     return [x,y,z,y-height(x,z),r,m[n+k+1],m[n+k+2]]
   })
   const cell=j=>Math.floor((p[0][j]+p[1][j]+p[2][j])/216)
   const hx=cell(0),hz=cell(2),id=[tag,hx,hz].join(',')
   for(const q of p)assert(q[0]>=72*hx&&q[0]<=72*(hx+1)&&q[2]>=72*hz&&q[2]<=72*(hz+1))
   const edge=p.filter(q=>q[0]===720).sort((a,b)=>a[2]-b[2])
   if(edge.length===2)edges[hx-9].push(edge)
   if(!groups.has(id))groups.set(id,{hx,hz,tag,input:[]})
   groups.get(id).input.push({i,p})
 }
 assert.equal(groups.size,5);assert.equal(edges[0].length,1);assert.deepEqual(edges[0],edges[1])
 const out=[Buffer.from('SXR1'),ints(groups.size)]
 const add=bytes=>out.push(ints(bytes.length),bytes)
 for(const row of groups.values()){
   const {hx,hz,tag}=row
   out.push(ints(Math.floor(hx/2),Math.floor(hz/2),hx,hz,tag))
   add(bake(row,0,0,trace))
   for(const d of [6,12,36])for(const w of [6,12,36])add(bake(row,w,d,trace))
 }
 for(const west of [true,false])add(seam(edges[0][0],west))
 return Buffer.concat(out)
}
