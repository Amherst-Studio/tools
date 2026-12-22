// node scripts/next-court/3528/check.mjs [--mesh] from the project root.
// Optional --mesh writes no files, just the packed world triangles on stdout.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Model} from '../../../src/models.js'
import {property3528} from './roof.mjs'
const record=JSON.parse(readFileSync(new URL('./packet.json',import.meta.url)))
const {faces,collider,appendRoof}=property3528(record)
assert.deepEqual(collider,record.alignment.proposedCollider)
const model=new Model()
appendRoof(model)
assert.equal(model.pos.length,faces.length*9)
assert.equal(model.col.length,model.pos.length)
assert(model.col.every(Number.isFinite))
const xyz=Float32Array.from(model.pos)
const [x,y,z]=record.anchor,c=Math.cos(record.yaw),s=Math.sin(record.yaw)
const local=([a,h,b])=>[(a-x)*c+(b-z)*s,h-y,(b-z)*c-(a-x)*s]
const world=([u,v])=>[x+u*c-v*s,z+u*s+v*c]
const sectionAt=(u,v)=>{
 const rows=record.sections.filter(row=>row.along[0]<v&&v<row.along[1])
 assert(rows.length===1||rows.length===2)
 return Math.max(...rows.map(row=>Math.min(...row.planes.map(p=>p.slope*u+p.intercept))))
}
const cross=([x,y],[u,v],[p,q])=>(u-x)*(q-y)-(p-x)*(v-y)
const area=poly=>poly.length<3?0:Math.abs(poly.slice(1,-1).reduce((a,p,i)=>a+cross(poly[0],p,poly[i+2]),0))*.5
function clip(poly,west){
 const out=[]
 for(let i=0;i<poly.length;i++){
  const [a,b]=poly[i],[u,v]=poly[(i+1)%poly.length]
  if(west?a<=144:a>=144)out.push([a,b])
  if((a-144)*(u-144)<0)out.push([144,b+(v-b)*(144-a)/(u-a)])
 }
 return out
}
const edges=new Map(),vertices=new Set(),roof=[],counts={},splitArea=[0,0]
let minCross=Infinity,maximum=0,minHeight=Infinity,maxHeight=-Infinity,projected=0,cutFaces=0
for(let i=0;i<faces.length;i++){
 const f=faces[i],pts=[0,3,6].map(o=>Array.from(xyz.subarray(i*9+o,i*9+o+3)))
 const [a,b,d]=pts
 const u=b.map((v,k)=>Math.fround(v-a[k])),v=d.map((v,k)=>Math.fround(v-a[k]))
 const normal=[0,1,2].map(k=>{
   const p=(k+1)%3,q=(k+2)%3
   return Math.fround(Math.fround(u[p]*v[q])-Math.fround(u[q]*v[p]))
 })
 const magnitude=Math.hypot(...normal)
 assert(magnitude>1e-5,'degenerate packed triangle '+i)
 minCross=Math.min(minCross,magnitude)
 counts[f.tag]=(counts[f.tag]||0)+1
 for(let j=0;j<3;j++){
   const a=pts[j].join(),b=pts[(j+1)%3].join(),key=[a,b].sort().join('/')
   assert.notEqual(a,b)
   vertices.add(a)
   if(!edges.has(key))edges.set(key,[])
   edges.get(key).push(a<b?1:-1)
 }
 if(f.tag==='underside')assert(normal[1]<0)
 if(f.tag!=='roof')continue
 assert(normal[1]>0)
 for(const k of [0,3,6])assert.equal(model.col[9*i+k],-10)
 const q=pts.map(([x,y,z])=>[x,z])
 roof.push({xy:q,heights:pts.map(p=>p[1])})
 const sides=[true,false].map(west=>area(clip(q,west)))
 for(let j=0;j<2;j++)splitArea[j]+=sides[j]
 if(sides.every(n=>n>0))cutFaces++
 projected+=area(q)
 for(const point of pts){
   const [u,h]=local(point)
   maximum=Math.max(maximum,Math.abs(h-f.plane.slope*u-f.plane.intercept))
   minHeight=Math.min(minHeight,point[1])
   maxHeight=Math.max(maxHeight,point[1])
 }
 const [U,H,V]=local(a.map((p,j)=>(p+b[j]+d[j])/3))
 assert(Math.abs(sectionAt(U,V)-H)<.0005,'incorrect section at '+[U,V])
}
assert(maximum<.0005)
const bad=[...edges].filter(([k,r])=>r.length!==2||r[0]+r[1]!==0)
assert.deepEqual(bad,[])
assert.equal(vertices.size-edges.size+faces.length,2)
const splitReference=[true,false].map(west=>area(clip(record.worldRing,west)))
assert(cutFaces>0)
for(let i=0;i<2;i++)assert(Math.abs(splitReference[i]-splitArea[i])<.005)
assert(Math.abs(projected-record.area_m2)<.005)
function sample(u,v){
 const p=world([u,v]),hits=[]
 for(const {xy:[a,b,c],heights}of roof){
   const k=cross(a,b,c)
   const w=[cross(p,b,c)/k,cross(a,p,c)/k,cross(a,b,p)/k]
   if(Math.min(...w)<-1e-8)continue
   hits.push(w.reduce((s,t,i)=>s+t*heights[i],0)-y)
 }
 assert(hits.length>0,'missing roof at '+[u,v])
 assert(Math.max(...hits)-Math.min(...hits)<.0001)
 return hits[0]
}
// Probe the entire fitted B/C overlap, including both ends and the valley.
let checked=0
for(let i=0;i<91;i++)for(let j=0;j<12;j++){
 const u=-4.997+i*.05,v=-3.672+j*.017
 assert(Math.abs(sample(u,v)-sectionAt(u,v))<.0005)
 checked++
}
const residuals=record.dimensions.observationsBC.map(({uvh:[u,v,h],predicted})=>{
 const height=sample(u,v)
 assert(Math.abs(height-predicted)<.0015)
 return +(height-h).toFixed(4)
})
const report={counts,triangles:faces.length,bytes:faces.length*72,vertices:vertices.size,edges:edges.size,bad:bad.length,
 projected,measured:record.area_m2,splitArea,splitReference,cutFaces,minCross,minHeight,maxHeight,
 maxFittedErrorM:maximum,overlapChecks:checked,residuals}
if(process.argv.includes('--mesh'))console.log(JSON.stringify(roof.map(t=>t.xy)))
else console.log(JSON.stringify(report,null,2))
