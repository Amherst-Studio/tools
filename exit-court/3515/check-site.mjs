// Run from project root. Optional --mesh produces staged native probe inputs.
import {Model} from '../../../src/models.js'
import {height} from '../../../scripts/graded-height.mjs'
import {southExit} from '../../next-court/exit.mjs'
import {walk1703} from '../../next-court/walk-1703.mjs'
import record from './packet.json' with {type:'json'}
import {layout3515,site3515,siteSolids3515} from './site.mjs'
import assert from 'node:assert/strict'
const site=layout3515(record),{decks,fronts,xy,local,pad,y}=site
const main=new Model(),outer=new Model(),far=new Model(),common=walk1703(southExit())
site3515(main,record,true,outer);site3515(far,record,false)
const solids=siteSolids3515(record),triangles=[]
const f=Math.fround,accurate=q=>q.map(f)
const mix=(a,b,t)=>a.map((v,i)=>v+t*(b[i]-v))
const add=(a,b,t=1)=>a.map((v,i)=>v+t*b[i]),sub=(a,b)=>add(a,b,-1)
const length=a=>Math.hypot(...a)
const vLength=(a,b)=>length(sub(a,b))
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]
const nearWall=record.worldRing
function inspect(m,tile){
 assert.equal(m.pos.length,m.col.length)
 assert(m.pos.every(Number.isFinite)&&m.col.every(Number.isFinite))
 let min=1,count=0
 for(let i=0;i<m.pos.length;i+=9){
   const [a,b,c]=[0,3,6].map(j=>accurate([m.pos[i+j],m.pos[i+j+2],m.pos[i+j+1]]))
   const u=sub(b,a),v=sub(c,a),det=u[0]*v[1]-v[0]*u[1]
   const area=Math.hypot(det,u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2])/2
   assert(area>1e-9,'Degenerate tri '+tile+' '+i+' '+area)
   min=Math.min(min,area)
   const key=m.col[i]
   if(key>=0)continue
   assert([-19,-30,-32].includes(key)&&det< -1e-7,'Slot or winding '+[tile,i,key,det])
   if(tile!==null)triangles.push({tile,key,a,b,c,det,u,v})
   count++
 }
 return {triangles:m.pos.length/9,contacts:count,minArea:min}
}
const result={main:inspect(main,0),outer:inspect(outer,1),far:inspect(far,null)}
inspect(common,1)
const all=triangles.filter(q=>q.key!==-32)
const tris=all.map(({key,a,b,c})=>[key,a,b,c])
const traces=[
 ...fronts.map(d=>[d.route,d.approach,d.bend,d.door,d.n]),
 ...decks.map(d=>[d.id,xy(d.end-.18,d.v),xy(d.u,d.v),xy(d.r,d.v),d.n])
]
if(process.argv.includes('--mesh')){
 console.log(JSON.stringify({tris,solids,traces,owners:all.map(q=>q.tile),landing:y+.42,pad}));process.exit()
}
console.log(result)
assert.equal(solids.length,36)
const blocked=(p,margin=.24)=>{
 const [u,v]=local(p)
 for(const [x,z,w,d]of solids){
   const [a,b]=local([x,z])
   if(Math.abs(u-a)<=w/2+margin&&Math.abs(v-b)<=d/2+margin)return true
 }
 let inside=false
 for(let i=0,j=nearWall.length-1;i<nearWall.length;j=i++){
   const A=nearWall[i],B=nearWall[j],q=sub(p,A),l=sub(B,A)
   if(vLength(q,l.map(t=>t*Math.min(1,Math.max(0,dot(q,l)/dot(l,l)))))<margin)return true
   if((p[1]>A[1])!==(p[1]>B[1])&&p[0]<A[0]+l[0]*q[1]/l[1])inside=!inside
 }
 return inside
}
function floor([x,z],scope=triangles){
 const ground=height(x,z)
 let top=ground,material=0
 for(const {a,b,c,det,u,v,tile,key}of scope){
   if(x<144*tile-7||x>=144*(tile+1)+7||z< -439||z>= -281)continue
   const X=x-a[0],Z=z-a[1]
   if(Math.abs(X)>7||Math.abs(Z)>7)continue
   const t=(X*v[1]-Z*v[0])/det,s=(u[0]*Z-X*u[1])/det
   if(t<-.0001||s<-.0001||t+s>1.0001)continue
   const h=a[2]+(b[2]-a[2])*t+(c[2]-a[2])*s
   if(h>top){top=h;material=key}
 }
 return {top,material,lift:top-ground}
}
const dir=[Math.cos(site.a),Math.sin(site.a)],perp=[-dir[1],dir[0]]
let tests=0,climbPeak=0
for(const [id,A,B,C,n] of traces){
 const rear=decks.some(d=>d.id===id)
 const w=sub(B,C),gap=d=>add(C,w,d*(rear?-1:1)/dot(w,dir))
 assert(!blocked(gap(.245))&&blocked(gap(.235)),'Wall radius '+id)
 let max=0,center
 for(const offset of [0,-.27,.27]){
   let prev,rises=0,t=0
   for(const [q,r] of [[A,B],[B,gap(.245)]]){
     const count=Math.ceil(vLength(q,r)/.005)
     for(let i=t?1:0;i<=count;i++){
       const p=accurate(add(mix(q,r,i/count),perp,offset))
       assert(!blocked(p),'Blocked '+[id,t,p])
       const {top,lift}=floor(p)
       if(!rear)assert(lift>.010,'Gap '+[id,p,lift])
       if(prev!==undefined){
         max=Math.max(max,Math.abs(top-prev))
         if(top-prev>.05)rises++
       }
       prev=top;t++;tests++
     }
   }
   if(offset===0)center=prev
   assert.equal(rises,n,'rises '+id+' offset '+offset)
   assert(Math.abs(prev-y-.42)<.002,'Door contact '+id+' '+prev)
 }
 assert(max<.179,'Riser '+id+' '+max)
 climbPeak=Math.max(max,climbPeak)
 console.log(id,n,'max step',max.toFixed(6),'center y',center.toFixed(5))
}
let seam=0,err=0,corner=0
for(const d of fronts){
 const [u,v]=d.edge(d.length)
 const pc=all.filter(q=>q.key===-19),ac=triangles.filter(q=>q.key===-32)
 for(let i=0;i<=500;i++){
   const p=mix(u,v,i/500)
   const a=floor(accurate(add(p,dir,-.001)),pc),b=floor(accurate(add(p,dir,.001)),ac)
   assert(a.material===-19&&b.material===-32,'Seam '+[d.id,i,p,a.material,b.material])
   err=Math.max(err,Math.abs(a.lift-.014),Math.abs(b.lift-.014),Math.abs(a.top-b.top));seam++
   if(p[0]>=151)corner++
 }
}
assert(err<.0002&&corner>0)
const padCenter=mix(pad[0],pad[2],.5)
assert(Math.abs(floor(padCenter).lift-.024)<.0001&&!blocked(padCenter),'CONC_PAD')
console.log({tests,climbPeak,seam,corner,err,padCenter,guards:solids.length})
// A valid contact top can coexist with an invisible inward-facing riser.
// Check the actual renderer winding on every concrete vertical face.
const reference=new Model()
reference.tri([0,0,0],[0,0,1],[0,1,1],'#958d81')
function verticalFaces(m){
 let sides=0,noses=0
 for(let i=0;i<m.pos.length;i+=9){
   if(reference.col.slice(0,3).some((x,k)=>m.col[i+k]!==x))continue
   const [a,b,c]=[0,3,6].map(k=>[...local([m.pos[i+k],m.pos[i+k+2]]),m.pos[i+k+1]])
   const u=sub(b,a),v=sub(c,a)
   const normal=[u[2]*v[1]-u[1]*v[2],u[0]*v[2]-u[2]*v[0]].map(x=>x/length([u[2]*v[1]-u[1]*v[2],u[0]*v[2]-u[2]*v[0]]))
   const center=a.slice(0,2).map((x,j)=>(x+b[j]+c[j])/3)
   const south=center[1]>15
   const [forward,side]=south?[normal[1],normal[0]]:[normal[0],normal[1]]
   if(Math.abs(forward)>.9){
     assert(forward>.99,'Reversed riser '+[i/9,center]);noses++
   }else{
     const t=south?center[0]+.29:center[1]-[-9.854,1.133,10.757].sort((a,b)=>Math.abs(a-center[1])-Math.abs(b-center[1]))[0]
     assert(side*Math.sign(t)>.99,'Reversed slab side '+[i/9,center]);sides++
   }
 }
 return {sides,noses}
}
const ma=verticalFaces(main),oa=verticalFaces(outer),fa=verticalFaces(far)
assert.deepEqual(fa,{sides:64,noses:18})
assert.deepEqual({sides:ma.sides+oa.sides,noses:ma.noses+oa.noses},fa)
console.log('Concrete normals near and distant',fa)
