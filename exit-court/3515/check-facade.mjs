// Offline dimensional checks for Village Park 3515. Uses the source packet
// and generated Float32 geometry, independent of the native renderer.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Model} from '../../../src/models.js'
import {height} from '../../../scripts/graded-height.mjs'
import {property3515} from './roof.mjs'
import {shell,walls,outlets3515,returns3515} from './shell.mjs'
import {openings,openingDesign3515 as plan} from './openings.mjs'
const r=JSON.parse(readFileSync(process.argv[2]??new URL('./packet.json',import.meta.url)))
const roof=property3515(r),strips=walls(roof,r),[X,Y,Z]=r.anchor
const c=Math.cos(r.yaw),s=Math.sin(r.yaw)
const uv=(x,z)=>[(x-X)*c+(z-Z)*s,(z-Z)*c-(x-X)*s]
const xy=(u,v)=>[X+c*u-s*v,Z+s*u+c*v]
const g=(u,v)=>height(...xy(u,v))-Y
const ring=r.localRing
const metrics={}
const note=(key,d)=>metrics[key]=Math.min(metrics[key]??Infinity,d)
function inspect(m,stage){
 assert.equal(m.pos.length,m.col.length)
 assert(m.col.every(Number.isFinite)&&m.pos.every(Number.isFinite))
 const a=Float32Array.from(m.pos)
 for(let k=0;k<a.length;k+=9){
  const x=a[k+3]-a[k],y=a[k+4]-a[k+1],z=a[k+5]-a[k+2]
  const u=a[k+6]-a[k],v=a[k+7]-a[k+1],w=a[k+8]-a[k+2]
  const n=Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)
  note('minimum normal '+stage,n)
  assert(n>1e-5,stage+' degenerate '+k/9+' normal '+n)
 }
}
function segment(i,station){
 const [a,b]=ring[i],[p,q]=ring[(i+1)%24]
 const len=Math.hypot(p-a,q-b),dx=(p-a)/len,dz=(q-b)/len
 const length=Math.abs(dx)>Math.abs(dz)?(station-a)/dx:(station-b)/dz
 return {u:a+length*dx,v:b+length*dz,along:length,len,dx,dz}
}
const groups=[]
for(const [i,t]of plan.bays)groups.push({i,t,id:'bay'})
for(const [i,t]of plan.high)groups.push({i,t,id:'high'})
for(const [j,[id]]of plan.decks.entries()){
 const [u,t]=r.attached.find(a=>a.layer==='STRUCTURES'&&a.id===id).estimatedDeckAccessUV
 groups.push({i:plan.sliderWalls[j],t,id,u})
}
for(const [id,,sign]of plan.entries){
 const line=r.attached.find(a=>a.layer==='SWALK_CL'&&a.id===id)
 const [i,end]=line.wallEdge,[u,t]=line.estimatedEntranceUV
 assert.equal(end,i+1)
 groups.push({i,t,id,u},{i,t:t+1.672*sign,id:'side'})
}
assert.deepEqual(groups.filter(a=>a.u!=null).map(a=>a.id),[3835,3833,3831,3828,3824,3820,3321,3322,3255])
const drains=outlets3515.map(([id,v])=>{
 const i=(id+23)%24
 const {u,dx,dz}=segment(i,v)
 return {i,u,v,dx,dz}
})
for(const {id,a,b} of strips){
 const bottom=Math.min(g(a[0],a[2]),g(b[0],b[2]),g((a[0]+b[0])/2,(a[2]+b[2])/2))-.24
 for(let i=0;i<=128;i++){
   const f=i/128,t=g(a[0]+(b[0]-a[0])*f,a[2]+(b[2]-a[2])*f)
   note('foundation embedment',t-bottom)
   assert(t-bottom>.1&&t<.295,'grade '+id)
 }
}
// The seventh, shorter return runs along v on the western end of D.
const edgeU=r.sections[3].across[0]
const seam=roof.faces.filter(f=>f.tag==='step'&&f.local.every(([u])=>Math.abs(u-edgeU)<.00015))
const edges=seam.flatMap(f=>f.local)
const ys=[r.sections[2],r.sections[3]].map(t=>t.planes[0].slope*edgeU+t.planes[0].intercept)
for(const v of [10.14,r.sections[3].along[0]])for(const y of ys)
 assert(edges.some(p=>Math.abs(p[2]-v)<.00002&&Math.abs(p[1]-y)<.0001),'western C/D corner '+[v,y])
assert.equal(returns3515(r).length,6)
for(const [v,a,b,upper,lower]of returns3515(r)){
 const boundary=roof.faces.filter(f=>f.tag==='step'&&f.local.every(p=>Math.abs(p[2]-v)<.00003))
 for(let i=1;i<20;i++){
   const u=a+(b-a)*(i/20)
   const y=[lower,upper].map(p=>p.slope*u+p.intercept)
   const values=[]
   for(const f of boundary)for(let k=0;k<3;k++){
     const p=f.local[k],q=f.local[(k+1)%3]
     const t=(u-p[0])/(q[0]-p[0])
     if(t>=0&&t<=1)values.push(p[1]+t*(q[1]-p[1]))
   }
   assert(y[1]-y[0]>0&&Math.abs(Math.min(...values)-y[0])<.0001&&Math.abs(Math.max(...values)-y[1])<.0001,'roof join '+[u,v])
 }
}
let nearGlass
for(const detail of [true,false]){
 const m=new Model(),p=new Model()
 shell(m,r,detail)
 inspect(m,'shell')
 const starts=[]
 p.frame=function(...args){
   if(args.length)starts.push([this.pos.length,...args])
   return Model.prototype.frame.call(this,...args)
 }
 openings(p,r,detail)
 inspect(p,'openings')
 assert.equal(starts.length,groups.length)
 const panes=new Set(),glazing=[]
 for(let k=0;k<p.pos.length;k+=3)if(p.col[k]===-8){
   panes.add(Math.floor(p.col[k+1]))
   glazing.push(...p.pos.slice(k,k+3),...p.col.slice(k,k+3))
 }
 const previous=new Set(Array.from({length:60},(_,i)=>256+(53*i+89)%251))
 assert.equal(panes.size,58)
 assert.equal(glazing.length,58*6*6)
 assert([...panes].every(key=>256<=key&&key<507&&!previous.has(key)))
 if(detail)nearGlass=Float32Array.from(glazing)
 else assert.deepEqual(Float32Array.from(glazing),nearGlass,'Distant window UVs or placement changed')
 const ranges=[]
 for(const [idx,[offset,x,y,z,yaw]] of starts.entries()){
   const {i,t,id,u:contact}=groups[idx],{u,v,dx,dz,len,along}=segment(i,t)
   const [U,V]=uv(x,z)
   assert(Math.hypot(U-u,V-v)<.00001&&Math.abs(y-Y)<.00001)
   assert(Math.cos(yaw-r.yaw)*-dx+Math.sin(yaw-r.yaw)*-dz>.999999,'inward opening '+id)
   if(contact!=null){
     // The surveyed deck and wall edges each have independent bearings.
     // Keep the contact station exactly along v. The wall owns the u axis.
     const err=Math.abs(contact-u)
     note('worst transverse registration (negative)',-err)
     assert(Math.abs(V-t)<1e-9&&err<.00015,'contact '+id)
   }
   let low=Infinity,high=-Infinity,l=Infinity,h=-Infinity
   const candidates=strips.filter(q=>q.id===(i+1)%24)
   const end=starts[idx+1]?.[0]??p.pos.length
   for(let k=offset;k<end;k+=3){
     const [a,b]=uv(p.pos[k],p.pos[k+2]),level=p.pos[k+1]-Y
     const delta=dx*(a-u)+dz*(b-v),out=dz*(a-u)-dx*(b-v)
     const at=along+delta
     l=Math.min(l,at);h=Math.max(h,at)
     low=Math.min(low,level);high=Math.max(high,level)
     const du=u+dx*delta,dv=v+dz*delta
     const edge=candidates.find(({a,b})=>Math.abs((du-a[0])+(dv-a[2]))<=Math.abs((b[0]-a[0])+(b[2]-a[2]))+.0005&&
        Math.abs(du-b[0]+dv-b[2])<=Math.abs(b[0]-a[0]+b[2]-a[2])+.0005)
     assert(edge,'missing top '+id)
     const ceiling=edge.plane.slope*du+edge.plane.intercept-.14
     note('trim to fascia',ceiling-level)
     if(id==='high')note('clerestory to fascia',ceiling-level)
     if(p.col[k]===-8)note('glass above siding',out-.024)
     assert(ceiling-level>.12&&out>.01,'cut into roof or wall '+[i,id,level,out])
   }
   note('frame to corner',Math.min(l,len-h))
   if(contact!=null)assert(Math.abs(low-.44)<=.01,'door datum '+id)
   for(const d of drains)if(d.i===i){
     const centre=along+(d.v-v)*dz+(d.u-u)*dx
     const space=Math.max(l-centre,centre-h)-.046
     note('trim to drain',space)
     assert(space>.045,'pipe '+[i,t,id,space])
   }
   for(const q of ranges)if(q.i===i&&Math.min(high,q.high)>Math.max(low,q.low)){
      const space=Math.max(l-q.h,q.l-h)
      note('opening separation',space)
      assert(space>.035,'overlap '+[i,t,id,space])
   }
   ranges.push({i,l,h,low,high})
 }
 console.log({detail,shell:m.pos.length/9,openings:p.pos.length/9,panes:panes.size})
}
console.log(metrics)
