// BFR1. Six private drives and seven walks. Retain both dedicated parcel
// transfers and the 1083 crossing. Use the signed triangle stream for all
// positions, material coordinates, normals' winding and edge colours.
import {readFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const src=p=>import(pathToFileURL(resolve('scripts',p)))
const {height}=await src('graded-height.mjs')
const {split,horizon}=await src('field/stroll/stone.mjs')
const survey=JSON.parse(readFileSync('scripts/field/stroll/private-streetside.json'))
const sha=b=>createHash('sha256').update(b).digest('hex')
const axes=[6,12,36],f=Math.fround
const words=(...a)=>Buffer.from(Int32Array.from(a).buffer)
const pair=(p,t)=>Buffer.concat([p,t].map(a=>Buffer.from(Float32Array.from(a).buffer)))

// All spans are inside the first contiguous run for their parcel. Reject
// a shifted source pack, a stale material tag or any overlapping selection.
export function bendSpans(resources='Unity/Assets/Resources'){
 const b=readFileSync(join(resources,'Cherry.bytes')),p=readFileSync(join(resources,'LoopPackets.bytes'))
 assert.equal(sha(b),survey.cherry)
 assert.equal(sha(p),survey.packets)
 const base=4+b.readInt32LE()*8,half=(b.length-base)/2
 let at=12
 const spans=[],indices=new Set()
 for(let packet=0;packet<10;packet++){
   const first=p.readInt32LE(at+4),n=p.readInt32LE(at+8)
   at+=4+p.readInt32LE(at)*8
   for(const s of survey.stats){
     if(s.owner!=='Cherry'||s.packet!==packet)continue
     assert(packet!==0&&packet!==2&&!(packet===7&&s.slot===-2))
     const add=(tag,[a,end])=>{
       assert(0<=a&&a<end&&end<=n)
       const start=first+a
       for(let i=start;i<first+end;i++){assert(!indices.has(i));indices.add(i)}
       const slice=j=>b.subarray(j+36*start,j+36*(first+end))
       const xyz=slice(base),uv=slice(base+half)
       if(tag){
         assert.deepEqual([start,first+end],s.globalFaces)
         assert.equal(sha(Buffer.concat([xyz,uv])),s.xyzUVsha256)
       }
       spans.push({packet,start,offset:a,count:end-a,tag,xyz,uv})
     }
     add(s.slot,s.packetFaces)
     if(s.cheeks)add(0,s.cheeks)
   }
 }
 assert.equal(at,p.length)
 assert.deepEqual([-2,-17,0].map(t=>spans.filter(s=>s.tag===t).reduce((a,b)=>a+b.count,0)),[1262,629,576])
 return spans
}

function groups(resources){
 const rows=new Map(),sides=[[],[]]
 for(const {start,xyz,uv,tag,count} of bendSpans(resources)){
   for(let j=0;j<count;j++){
     const tri=[0,12,24].map(t=>{
       const k=j*36+t,point=buf=>[0,4,8].map(i=>buf.readFloatLE(k+i))
       const [x,y,z]=point(xyz),[r,g,b]=point(uv),lift=y-height(x,z)
       if(tag)assert(r===tag&&Math.abs(lift-(tag===-2?.026:.036))<.0001)
       else assert(r>=0&&r<=1&&Math.min(Math.abs(lift-.036),Math.abs(lift+.039))<.0001)
       return [x,y,z,lift,r,g,b]
     })
     // Walk tops already respect every 3 m and 72 m edge. A few side
     // panels cross a 72 m edge. Cut their original planes without lifting.
     const pieces=tag?[tri]:split(split([tri],1/72,0),0,1/72)
     for(const poly of pieces){
       const axis=k=>Math.floor(poly.reduce((sum,q)=>sum+q[k],0)/poly.length/72)
       const hx=axis(0),hz=axis(2),id=[tag,hx,hz].join(',')
       for(const q of poly)assert(q[0]>=72*hx&&q[0]<=72*(hx+1)&&q[2]>=72*hz&&q[2]<=72*(hz+1))
       if(tag===-17){
         const edge=poly.filter(p=>p[0]===720).sort((a,b)=>a[2]-b[2])
         if(edge.length===2)sides[hx-9].push(edge)
       }
       if(!rows.has(id))rows.set(id,{tag,hx,hz,input:[]})
       rows.get(id).input.push({i:start+j,poly})
     }
   }
 }
 assert.equal(rows.size,13)
 assert.equal(sides[0].length,2)
 assert.deepEqual(sides[0],sides[1])
 return {rows,seams:sides[0]}
}

function emit(row,dx,dz,trace){
 const pos=[],uv=[]
 for(const {i,poly}of row.input){
   // Square grids inherit all diagonals from the 3 m walk tops. Side
   // panels instead span long edges. Cut them on every actual grid line
   // before applying the 75 mm reveal, including the SW–NE diagonals.
   // For the active tile use its 3 m grid. Original endpoints keep their
   // signed heights while long spans follow the walk instead of cutting
   // through dips and rises between the two ends.
   const w=dx||3,d=dz||3
   const pieces=!row.tag||w!==d?split(split(split([poly],1/w,0),0,1/d),1/w,1/d):[poly]
   for(const ring of pieces)for(let j=2;j<ring.length;j++){
     const points=[ring[0],ring[j-1],ring[j]].map(([x,y,z,lift,r,g,b])=>{
       x=f(x);z=f(z)
       return [x,dx?f(horizon(x,z,dx,dz)+lift):row.tag?f(y):f(height(x,z)+lift),z,f(r),f(g),f(b)]
     })
     const [a,b,c]=points
     const A=b[0]-a[0],B=b[1]-a[1],C=b[2]-a[2],X=c[0]-a[0],Y=c[1]-a[1],Z=c[2]-a[2]
     const up=C*X-A*Z
     if(row.tag)assert(up>=0,'Winding '+[i,dx,dz,up])
     if(row.tag?!up:Math.hypot(B*Z-C*Y,up,A*Y-B*X)<1e-11)continue
     for(const [x,y,z,r,g,k]of points){
       pos.push(x,y,z);uv.push(r,g,k)
     }
     trace?.(i,dx,dz,...points)
   }
 }
 assert(pos.length)
 return pair(pos,uv)
}

// At x=720 only the 2454 path straddles two different terrain owners.
// The two segments meet at z=-1116, a node on all three horizon grids.
// Keep the exact live UV on the top, turn the U axis down at 3.4 m/repeat.
function cap(edges,west){
 const pos=[],uv=[]
 const lower=([x,y,z,h,t,u,v])=>{
   const bottom=Math.min(...axes.map(d=>horizon(x,z,6,d)))-.16
   return [x,bottom,z,0,t,u+(y-bottom)/3.4,v]
 }
 for(const [a,b] of edges){
   const c=lower(a),d=lower(b)
   for(const [x,y,z,h,t,u,v] of (west?[c,a,b,b,d,c]:[c,b,a,b,c,d])){
     pos.push(x,y,z);uv.push(t,u,v)
   }
 }
 return pair(pos,uv)
}

export function bendFrontsBytes(resources='Unity/Assets/Resources',trace){
 const {rows,seams}=groups(resources)
 const out=[Buffer.from('BFR1'),words(rows.size)]
 const add=b=>out.push(words(b.length),b)
 for(const row of rows.values()){
   const {hx,hz,tag}=row
   out.push(words(Math.floor(hx/2),Math.floor(hz/2),hx,hz,tag))
   add(emit(row,0,0,trace))
   for(const dz of axes)for(const dx of axes)add(emit(row,dx,dz,trace))
 }
 for(const west of [true,false])add(cap(seams,west))
 return Buffer.concat(out)
}
