// Run from the repository root. Check the actual Float32 mesh in the town frame.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
const dir='scripts/field/junction/entry/'
const {Model}=await import(pathToFileURL('src/models.js'))
const {height}=await import(pathToFileURL('scripts/graded-height.mjs'))
const {home9460,solids9460}=await import(pathToFileURL(dir+'home9460.mjs'))
const {origin:[X,Z],yaw,features}=JSON.parse(readFileSync(dir+'east9460.json'))
const planes=JSON.parse(readFileSync(dir+'planes9460.json'))
const c=Math.cos(yaw),s=Math.sin(yaw)
const world=(u,v)=>[X+c*u-s*v,Z+s*u+c*v]
const Y=height(...world(1.42,-1))
const ground=(u,v)=>height(...world(u,v))-Y
const m=home9460(new Model()),p=Float32Array.from(m.pos),t=Float32Array.from(m.col)
const sha256=createHash('sha256').update(p).update(t).digest('hex')
const eps=.00012,near=(x,y)=>Math.abs(x-y)<eps
const bounds=(x,a,b)=>x>=a-eps&&x<=b+eps
function inside(x,z,id){
 const q=features[id].uv
 let yes=false
 for(let i=1;i<q.length;i++){
   const [a,b]=q[i-1],[u,v]=q[i]
   if((b>z)!==(v>z)&&x<a+(u-a)*(z-b)/(v-b))yes=!yes
 }
 return yes
}
const solids=solids9460(),[[x,z,w,d,a,ring]]=solids
assert.equal(solids.length,1)
assert.equal(a,yaw)
assert.equal(ring.length,20)
assert.deepEqual(ring,features[9460].xz.slice(0,-1).flat())
for(const [i,[u,v]] of features[9460].uv.slice(0,-1).entries()){
 const [X0,Z0]=world(u,v)
 assert(Math.hypot(X0-ring[2*i],Z0-ring[2*i+1])<.00001)
 assert(Math.abs(c*(X0-x)+s*(Z0-z))<w*.5&&Math.abs(c*(Z0-z)-s*(X0-x))<d*.5)
}

assert(p.length===t.length&&p.every(Number.isFinite)&&t.every(Number.isFinite))
let minDoubleArea=Infinity,maxError=0
const faces=[],roof={},caps=[],panes=[]
for(let i=0;i<p.length;i+=9){
 const q=[i,i+3,i+6].map(j=>[(p[j]-X)*c+(p[j+2]-Z)*s,p[j+1]-Y,(p[j+2]-Z)*c-(p[j]-X)*s])
 const [[u,h,v],[U,H,V],[r,y,z]]=q
 const nx=(H-h)*(z-v)-(V-v)*(y-h),ny=(V-v)*(r-u)-(U-u)*(z-v),nz=(U-u)*(y-h)-(H-h)*(r-u)
 minDoubleArea=Math.min(minDoubleArea,Math.hypot(nx,ny,nz))
 faces.push({q,ny})
 const tag=t[i]
 if(tag>=0)continue
 assert(t[i+3]===tag&&t[i+6]===tag)
 if(tag===-8){assert(Math.abs(ny)<.00001);panes.push(q);continue}
 assert(ny>0)
 if(tag===-6){caps.push(q);continue}
 assert.equal(tag,-10)
 const hit=Object.entries(planes).filter(([key,{abc:[a,b,k]}])=>
   q.every(([u,y,v])=>Math.abs(a*u+b*v+k-66.87-y)<eps))
 assert.equal(hit.length,1)
 const [[key,{abc:[a,b,k]}]]=hit
 for(const [j,[u,y,v]] of q.entries()){
   const h=Math.hypot(a,b)
   maxError=Math.max(maxError,Math.abs(a*u+b*v+k-66.87-y))
   assert(near(t[i+3*j+1],(b*u-a*v)/h/5.68))
   assert(near(t[i+3*j+2],(a*u+b*v)/h*Math.hypot(1,h)/6.42))
 }
 ;(roof[key]??=[]).push({q,ny})
}
assert(minDoubleArea>.0001)
assert.equal(panes.length,104)
assert.equal(caps.length,14)
assert.equal(Object.keys(roof).length,7)
assert(Object.values(planes).every(f=>f.samples>=99&&f.rmse<.059))
// Check the projected rectangles, the two common ridges and the overlap
// with the adjoining volumes. Both ridge vertices must be bit-identical.
const patches=[
 [['highW','highE'],-.251,-.297,7.552,10.058],
 [['lowW','lowE'],1.592,9.84,7.533,16.594],
 [['porch'],-.248,9.851,1.781,16.356],
 [['link'],1.641,16.143,6.893,18.935],
 [['rear'],1.571,18.802,9.795,26.31]]
const evalRoof=(key,u,v)=>{const {abc:[a,b,k]}=planes[key];return a*u+b*v+k-66.87}
for(const [keys,l,n,r,b] of patches){
 const parts=keys.flatMap(k=>roof[k]),verts=parts.flatMap(f=>f.q)
 assert.equal(parts.length,keys.length*2)
 assert(Math.abs(parts.reduce((a,f)=>a+f.ny/2,0)-(r-l)*(b-n))<.0015)
 for(const [u,y,v] of verts)assert(bounds(u,l,r)&&bounds(v,n,b)&&near(y,Math.min(...keys.map(k=>evalRoof(k,u,v)))))
 for(const x of [l,r])for(const z of [n,b])assert(verts.some(([u,y,v])=>near(u,x)&&near(v,z)))
 if(keys.length===2){
   const corners=k=>new Set(roof[k].flatMap(f=>f.q).map(v=>JSON.stringify(v)))
   const right=corners(keys[1]),joint=[...corners(keys[0])].filter(v=>right.has(v)).map(v=>JSON.parse(v))
   assert.equal(joint.length,2)
   for(const t of [n,b])assert(joint.some(([u,y,v])=>near(v,t)&&near(y,evalRoof(keys[0],u,t))&&near(y,evalRoof(keys[1],u,t))))
 }
}
// A sloping link and the rear roof overlap over their full common span.
// The vertical offset must fit inside the 155 mm fascia, without crossing.
for(const u of [1.641,6.893])for(const v of [18.802,18.935]){
 const dh=evalRoof('rear',u,v)-evalRoof('link',u,v)
 assert(dh>.005&&dh<.155)
}
// The low gable extends 231 mm farther south than the porch. Horizontal
// rays must hit the near siding, even above the top of the connector.
for(const z of [16.21,16.25,16.33])for(const h of [1.2,2,3.08,4.45,4.75,5.2]){
 assert(faces.some(({q:[a,b,c]})=>{
   if([a,b,c].some(p=>Math.abs(p[0]-1.754)>.06))return false
   const ax=b[1]-a[1],az=b[2]-a[2],bx=c[1]-a[1],bz=c[2]-a[2]
   const det=ax*bz-az*bx
   if(Math.abs(det)<1e-9)return false
   const k=((h-a[1])*bz-(z-a[2])*bx)/det,l=((z-a[2])*ax-(h-a[1])*az)/det
   return k>=0&&l>=0&&k+l<=1
 }),'missing west wall at v='+z+', height='+h)
}
// Check the entire slope of each up-facing garage threshold in plan and
// height, not just the four ends. A single diagonal sank into this camber.
const garage=[]
for(const v of [20.297,23.227]){
 const lip=faces.filter(({q,ny})=>ny>0&&q.every(([x,y,z])=>
   (near(x,1.168)||near(x,1.584))&&Math.abs(z-v)<1.3&&y<0))
 assert.equal(lip.length,24)
 let lo=Infinity,hi=-Infinity,samples=0,area=0
 for(const {q:[a,b,c],ny} of lip){
   area+=ny/2
   for(const [x,y,z] of [a,b,c]){
     assert(inside(x,z,2471))
     if(near(x,1.168))assert(near(y,ground(x,z)+.025))
     else assert(near(y,Math.max(ground(1.754,v)+.102,ground(x,z)+.030)))
   }
   for(let i=0;i<=16;i++)for(let j=0;j<=16-i;j++){
     const [x,y,z]=a.map((f,k)=>f+i*(b[k]-f)/16+j*(c[k]-f)/16)
     const dy=y-ground(x,z)
     lo=Math.min(dy,lo);hi=Math.max(dy,hi);samples++
   }
 }
 assert(Math.abs(area-2.598*.416)<.0003)
 assert(lo>.024&&hi<.197)
 // Four windows on the outward face of each bay, below the lower soffit.
 const glass=panes.filter(q=>q.every(([x,y,z])=>near(x,1.591)&&Math.abs(z-v)<1.29))
 assert.equal(glass.length,8)
 assert(glass.every(q=>q.every(([u,y,z])=>y<evalRoof('rear',u,z)-.155)))
 garage.push({v,samples,lo,hi})
}
// Tread contact triangles use material -6, read as steps by WalkLift.
// Test the centre plus a 240 mm walking radius to both sides of each
// recorded private walk and a level junction with each door cut.
const flights=[]
for(const [id,center,width,run,count,finish,sill] of [
 [5116,1.418,1.478,.887,3,.524,.577],
 [5060,10.711,1.308,.476,4,.384,.441]]){
 const front=id===5116,d=run+.292*(count-1)
 const at=(x,r)=>front?[x,-r]:[-r,x]
 const local=([u,y,v])=>front?[u,y,-v]:[v,y,-u]
 const flight=caps.filter(q=>q.every(point=>Math.abs(local(point)[0]-center)<width/2+eps))
 assert.equal(flight.length,2*count)
 const mouth=features[id].uv.slice(front?1:0,front?3:2).map(pt=>pt[front?0:1])
 assert(Math.abs((mouth[0]+mouth[1])/2-center)<.001)
 assert(mouth.every(v=>Math.abs(v-center)<width/2-.16))
 for(let j=0;j<16;j++)for(const offset of [-.24,0,.24]){
   const [x,z]=at(center+offset,(d+.08)*(j+1)/16)
   assert(inside(x,z,id)&&!inside(x,z,9460))
 }
 let last=ground(...at(center,d))+.03
 const rises=[]
 for(let j=count-1;j>=0;j--){
   const a=j?run+(j-1)*.292:0,b=run+j*.292
   const band=flight.filter(q=>q.every(pt=>bounds(local(pt)[2],a,b)))
   assert.equal(band.length,2)
   const q=band.flat().map(local),level=q[0][1]
   assert(q.every(([x,y,r])=>near(y,level)&&near(Math.abs(x-center),width/2)))
   for(const x of [center-width/2,center+width/2])for(const r of [a,b]){
     assert(q.some(([u,y,v])=>near(x,u)&&near(v,r)))
     assert(level-ground(...at(x,r))>.1)
   }
   assert(level-last>.15&&level-last<.17)
   rises.push(level-last)
   last=level
 }
 assert(near(last,finish)&&sill-last<.06)
 const threshold=faces.filter(({q,ny})=>ny>0&&q.every(pt=>{
   const [x,y,z]=local(pt)
   return near(y,sill)&&Math.abs(x-center)<.6&&bounds(z,0,.24)
 }))
 assert.equal(threshold.length,2)
 for(const offset of [-.24,0,.24]){
   const span=threshold.flatMap(f=>f.q.map(pt=>local(pt)[0]))
   assert(Math.min(...span)<center+offset&&Math.max(...span)>center+offset)
 }
 flights.push({id,rises,top:last})
}
assert.equal(sha256,'69245f247a34aba6bf67e3f2359d7d524f762184722d3a40f29313a04a0a1582')
console.log(JSON.stringify({sha256,triangles:p.length/9,minDoubleArea,planes:Object.keys(roof).length,maxError,flights,garage}))
