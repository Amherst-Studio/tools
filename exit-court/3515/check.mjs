// From project root: node path/to/3515/check.mjs [path/to/packet.json] [--mesh]
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {property3515} from './roof.mjs'
const {Model}=await import(pathToFileURL(resolve('src/models.js')))
const file=process.argv.slice(2).find(s=>s!=='--mesh')??new URL('./packet.json',import.meta.url)
const p=JSON.parse(readFileSync(file)),m=new Model()
const {faces,collider,appendRoof}=property3515(p)
assert.deepEqual(collider,p.alignment.proposedCollider)
assert.deepEqual(collider[5],p.worldRing.flat())
assert.equal(collider[5].length,48)
assert.deepEqual([Math.floor(collider[0]/144),Math.floor(collider[1]/144)],[0,-3])
assert.throws(()=>property3515({...p,structure:3528}),/registration/)
m.frame(1,2,3,4)
appendRoof(m)
assert.deepEqual(m.point(1,2,3),[1,2,3])
assert.equal(m.pos.length,faces.length*9)
assert.equal(m.col.length,m.pos.length)
assert(m.pos.every(Number.isFinite)&&m.col.every(Number.isFinite))
const xyz=Float32Array.from(m.pos)
const [X,Y,Z]=p.anchor,c=Math.cos(p.yaw),s=Math.sin(p.yaw)
const local=([x,y,z])=>[c*(x-X)+s*(z-Z),y-Y,c*(z-Z)-s*(x-X)]
const world=([u,v])=>[X+c*u-s*v,Z+s*u+c*v]
const cross=([x,y],[a,b],[i,j])=>(a-x)*(j-y)-(b-y)*(i-x)
const area=q=>Math.abs(q.reduce((a,b,k)=>a+cross([0,0],b,q[(k+1)%q.length]),0))*.5
function clip(ring,west){
 const out=[]
 for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length]
  if((a[0]<=144)===west)out.push(a)
  if((a[0]<144)!==(b[0]<144))
    out.push([144,a[1]+(144-a[0])*(b[1]-a[1])/(b[0]-a[0])])
 }
 return out
}
function target(u,v){
 const active=p.sections.filter(sec=>v>sec.along[0]&&v<sec.along[1])
 assert(active.length===1||active.length===2)
 if(v>10.14&&v<p.sections[3].along[0]&&u>p.sections[3].across[0]&&u<1.1137775)
   active.push(p.sections[3])
 return Math.max(...active.map(k=>Math.min(...k.planes.map(t=>t.slope*u+t.intercept))))
}
const mesh=[],vertices=new Set(),edges=new Map(),count={},split=[0,0],joints=new Set()
let cut=0,total=0,minCross=Infinity,error=0,hmin=Infinity,hmax=-Infinity
for(const [i,f] of faces.entries()){
 const pts=[0,3,6].map(j=>Array.from(xyz.slice(i*9+j,i*9+j+3)))
 const [a,b,d]=pts
 const u=b.map((x,j)=>Math.fround(x-a[j])),v=d.map((x,j)=>Math.fround(x-a[j]))
 const n=[0,1,2].map(j=>{
   const k=(j+1)%3,l=(j+2)%3
   return Math.fround(Math.fround(u[k]*v[l])-Math.fround(v[k]*u[l]))
 })
 minCross=Math.min(minCross,Math.hypot(...n))
 assert(minCross>1e-5,'3515 small or degenerate normal at triangle '+i)
 count[f.tag]=(count[f.tag]??0)+1
 for(let j=0;j<3;j++){
  const a=pts[j].join(),b=pts[(j+1)%3].join(),k=[a,b].sort().join('/')
  vertices.add(a)
  if(!edges.has(k))edges.set(k,[])
  edges.get(k).push(a<b?1:-1)
 }
 if(f.tag==='underside')assert(n[1]<0)
 if(f.tag==='step')joints.add(f.local[0][2])
 if(f.tag!=='roof')continue
 assert(n[1]>0)
 const xy=pts.map(([x,,z])=>[x,z])
 const side=[true,false].map(w=>area(clip(xy,w)))
 split[0]+=side[0];split[1]+=side[1]
 if(side.every(x=>x>0))cut++
 total+=area(xy)
 for(let j=0;j<3;j++){
  const k=9*i+3*j,[u,h]=local(pts[j])
  assert.equal(m.col[k],-10)
  assert(m.col[k+2]>=.0299&&m.col[k+2]<.90)
  const next=9*i+3*((j+1)%3)
  const run=Math.hypot(...f.local[j].map((x,k)=>x-f.local[(j+1)%3][k]))
  const uv=Math.hypot(m.col[k+1]-m.col[next+1],m.col[k+2]-m.col[next+2])
  assert(Math.abs(run-uv*6.88)<.00001,'3515 distorted slate course '+i)
  hmin=Math.min(hmin,pts[j][1]);hmax=Math.max(hmax,pts[j][1])
  error=Math.max(error,Math.abs(f.plane.slope*u+f.plane.intercept-h))
 }
 const [U,H,V]=local(a.map((t,j)=>(t+b[j]+d[j])/3))
 assert(Math.abs(target(U,V)-H)<.0001,'3515 wrong face plane '+i)
 mesh.push({xy,h:pts.map(t=>t[1]-Y)})
}
for(const [k,dir] of edges){
 assert.equal(dir.length,2,'3515 non-manifold packed edge '+k)
 assert.equal(dir[0]+dir[1],0,'3515 mixed winding at '+k)
}
assert.equal(vertices.size-edges.size+faces.length,2)
assert.deepEqual(Array.from(joints).sort((a,b)=>a-b).map(v=>+v.toFixed(4)),[-9.3256,5.2257,5.4474,10.14,10.3795])
assert(cut>0&&error<.00010)
const reference=[true,false].map(w=>area(clip(p.worldRing,w)))
for(let j=0;j<2;j++)assert(Math.abs(reference[j]-split[j])<.004)
assert(Math.abs(total-p.area_m2)<.004)
const rimPoints=mesh.flatMap(t=>t.xy)
const ringOffset=Math.max(...p.worldRing.map(([x,z])=>Math.min(...rimPoints.map(([a,b])=>Math.hypot(a-x,b-z)))))
assert(ringOffset<.0002)
function sample(u,v){
 const point=world([u,v]),hits=[]
 for(const {xy:[a,b,d],h} of mesh){
  const den=cross(a,b,d)
  const w=[cross(point,b,d)/den,cross(a,point,d)/den,cross(a,b,point)/den]
  if(Math.min(...w)>=-1e-8)hits.push(w.reduce((a,b,i)=>a+b*h[i],0))
 }
 assert(hits.length,'missing sample at '+[u,v])
 assert(Math.max(...hits)-Math.min(...hits)<.0001)
 return hits[0]
}
let overlapChecks=0,overlapError=0
for(let i=0;i<107;i++)for(let j=0;j<19;j++){
 const u=-3.13+i*.0405,v=5.231+j*.0117
 overlapError=Math.max(overlapError,Math.abs(sample(u,v)-target(u,v)))
 overlapChecks++
}
assert(overlapError<.0001)
const residuals=p.dimensions.observationsBC.map(({uvh:[u,v,h],predicted})=>{
 const actual=sample(u,v)
 assert(Math.abs(actual-predicted)<.0001)
 return +(actual-h).toFixed(4)
})
assert.equal(residuals.length,3)
const report={count,triangles:faces.length,bytes:faces.length*72,vertices:vertices.size,edges:edges.size,minCross,
 joints:Array.from(joints).sort((a,b)=>a-b),maxCornerDisplacementM:ringOffset,projected:total,measured:p.area_m2,
 split,reference,cut,hmin,hmax,maxFittedErrorM:error,overlapChecks,overlapError,residuals}
console.log(process.argv.includes('--mesh')?JSON.stringify(mesh.map(t=>t.xy)):JSON.stringify(report,null,2))
