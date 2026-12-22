// Inspect only the encoded packets and survey records. Do not load the
// procedural builders or compute expected triangles with their helpers.
import {strict as assert} from 'node:assert'
import {readFileSync as read} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {height} from './graded-height.mjs'
import {inside} from '../src/geo.js'
import survey from '../src/market-roofs.json' with {type:'json'}
import rules from '../Unity/Assets/Resources/RoadRules.json' with {type:'json'}
import map from '../src/map.json' with {type:'json'}
const dir='Unity/Assets/StreamingAssets/Amherst/'
const world=read(dir+'world.bin'),index=JSON.parse(read(dir+'index.bin')),paint=read(dir+'paint.bin')
const tags=[-6,-7,-10,-11,-17,-18,-19,-20,-23,-24,-25,-26]
const mesh=new Map(tags.map(k=>[k,[]]))
const buildings=[],cars=[],trees=[],white=[],lines=[],equipment=[],posts=[]
const shape=([a,b,c])=>[a[0],a[1],b[0],b[1],c[0],c[1]]
const cover=(items,x,z)=>items.some(t=>inside(x,z,shape(t)))
const cells=new Set(survey.sites.map(r=>[Math.floor(r.x/144),Math.floor(r.z/144)].join()))
for(const key of cells){
 const [o,n]=index[key],chunk=inflateSync(world.subarray(o,o+n)),end=chunk.readUInt32LE()+4
 const [instances,b]=JSON.parse(chunk.subarray(4,end))
 buildings.push(...b.filter(v=>v[5]?.length))
 cars.push(...instances.filter(v=>v[0]>=44&&v[0]<=49))
 trees.push(...instances.filter(v=>v[9]===1))
 const data=chunk.subarray(end+4*288*288),L=data.length/2
 for(let k=0;k<L;k+=36){
   const t=data.readFloatLE(k+L)
   if(!mesh.has(t)&&t<0)continue
   const pt=d=>[data.readFloatLE(d),data.readFloatLE(d+8),data.readFloatLE(d+4)]
   const a=pt(k)
   if(t>=0){
     if(a[2]>-22)equipment.push(a,pt(k+12),pt(k+24))
     if(a[0]>-422&&a[0]<-382&&a[1]>1554&&a[1]<1612)posts.push(a,pt(k+12),pt(k+24))
     continue
   }
   const tri=[a,pt(k+12),pt(k+24)]
   assert(tri.flat().every(Number.isFinite))
   mesh.get(t).push(tri)
 }
}
for(const [i,j,k,len]of rules.index)if(cells.has([i,j].join())){
 for(let a=k;a<k+len;a+=13){
   if(paint[a]>1)continue
   const t=[]
   for(let v=a+1;v<a+13;v+=4)t.push([144*i-4+paint.readUInt16LE(v)/400,144*j-4+paint.readUInt16LE(v+2)/400])
   if(t[0][0]< -441||t[0][0]> -350||t[0][1]<1531||t[0][1]>1632)continue
   lines.push(t)
   if(!paint[a])white.push(t)
 }
}
const walks=[-6,-17,-18,-19].flatMap(k=>mesh.get(k))
// The underlying asphalt extends below the raised curb returns here.
// Check each pedestrian station against the actual walkable surface.
const grid=JSON.parse(read('Unity/Assets/Resources/WalkGrid.json'))
const heads=grid.crossings.filter(c=>c.group===34).flatMap(c=>c.stations)
assert.equal(heads.length,8)
for(const {pos:[x,z],share} of heads){
 assert(cover(walks,x,z),'crossing station off sidewalk '+[x,z])
 if(!share)for(const [u,v] of [[.24,0],[-.24,0],[0,.24],[0,-.24]])
    assert(cover(walks,x+u,z+v),'unsupported signal base '+[x,z])
}
const bands=mesh.get(-26)
let parked=0
for(const [id,x,,z,theta,w,,d]of cars){
  if(x< -401||x> -329||z<1536||z>1587)continue
  parked++
  const cs=Math.cos(theta),sn=Math.sin(theta)
  for(const u of [-w,0,w])for(const v of [-2.56*d,0,2.56*d])
     assert(!cover(walks,x+u*cs-v*sn,z+u*sn+v*cs),'curb overlaps parked car '+[id,x,z])
}
assert.equal(parked,7)
for(const [x,z]of rules.signs)if(x>-430&&x< -358&&z>=1555&&z<=1618)
  assert(cover(walks,x,z),'sign in street '+[x,z])
const place=(q)=>[q[0]-q[3]*q[12]+q[2]*q[10],q[1]+q[2]*q[12]+q[3]*q[10]]
const bars=rules.bars.filter(q=>q[9]===66613374||q[9]===66618152)
const mast=bars.flatMap(b=>[place(b),b.slice(13)])
if(process.argv.includes('--overlay')){
 const {reference}=await import('./common-reference.mjs')
 await reference({materials:mesh,white,trees,cars},{market:{mast,bands},dir:'output/market-study/',scale:11,
  extent:84,left:-436,north:1543,title:'Main and Amity at Pleasant',section:'06',buildings})
}
assert.equal(bars.length,4)
assert.deepEqual(new Set(bars.map(q=>q[8])),new Set([923,600,637,4879]))
assert.equal(new Set(bars.map(q=>q[6])).size,1)
assert.equal(new Set(mast.map(([x,z])=>[x.toFixed(2),z.toFixed(2)].join())).size,6)
for(const [x,z]of mast){
 assert(cover(walks,x,z),'pole outside sidewalk '+[x,z])
 // Read the actual fluted foot, collar and shaft, including the height
 // at which the signal bracket meets the post.
 const ground=height(x,z)
 for(const [h,r]of [[.214,.307],[1.162,.155],[6.627,.073]]){
    const points=posts.filter(([a,b,y])=>Math.abs(y-ground-h)<.003&&Math.abs(Math.hypot(a-x,b-z)-r)<.005)
    assert(points.length>=12,'lamp geometry misaligned '+[x,z,h])
 }
}
for(const q of bars){
 const [x,z,u,v,w,kind,,phase,id]=q
 assert(kind===3&&phase===Number(id===637||id===4879))
 assert(q[12]>0&&(q[13]-x)*(-v)+(q[14]-z)*u<0,'heads on same side of approach '+id)
 assert(cover(white,x-v*1.9,z+u*1.9),'missing stop line '+id)
 assert(cover(bands,x+u*3.023,z+v*3.023),'crossing '+id)
}
let error=0,area=0
const det=([a,b,c])=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
for(const t of bands){
 const [x,z,y]=t[0].map((v,i)=>(v+t[1][i]+t[2][i])/3)
 error=Math.max(error,Math.abs(y-height(x,z)-.019))
 assert(det(t)<0)
 area-=det(t)/2
}
assert(error<.0003&&area>138&&area<175,'crossing grade or area')
assert(!lines.some(t=>t.some(([x,z])=>x>-406&&x< -392&&z>1564&&z<1604)),'paint across box')
console.log('Main at Pleasant and Amity. Four approach bars, eight heads on six sidewalk posts. Four crossings,',area.toFixed(2),'m² of center stone. Maximum grade residual',(1000*error).toFixed(3),'mm.')
const roofTags={chalk:-23,zinc:-24,slate:-25}
let levels=0,forms=0,roofArea=0,gambrels=0
const pending=new Set(Object.values(roofTags).flatMap(id=>mesh.get(id)))
const point=t=>[(t[0][0]+t[1][0]+t[2][0])/3,(t[0][1]+t[1][1]+t[2][1])/3]
for(const tag of Object.values(roofTags)){
 for(const t of mesh.get(tag)){
   assert(det(t)<.000001,'roof winding')
   roofArea-=det(t)*.5
 }
}
for(const {x,z,planes,yaw}of survey.sites){
 const p=map.buildings.find(b=>b[0]===x&&b[1]===z)[7]
 if(x===-486.1&&z===1529.1){
   // The floor plan still comes from the town map. The low-consensus
   // flat zinc estimate has been superseded by eight pitched roof spans.
   assert(planes.length===1&&planes[0].inliers<.1&&!planes[0].features.length)
   assert.deepEqual(buildings.find(b=>b[0]===x&&b[1]===z)[5],p)
   assert(!Array.from(pending).some(t=>inside(...point(t),p)),'obsolete flat roof on Jones Library')
   const pitched=mesh.get(-10).filter(t=>inside(...point(t),p)&&Math.abs(det(t))>5)
   assert(pitched.length>=60&&pitched.every(t=>det(t)<0),'Jones roof panels')
   // Cross-check the ridge and both breaks of the south roof in the pack.
   for(const [v,h] of [[.28,13.19],[-2.81,16.99],[-6.98,18.43],[-11.15,16.99],[-14.24,13.19]]){
     for(const u of [-9.78,9.78]){
       const east=-484.35+Math.cos(.038)*u+Math.sin(.038)*v
       const south=1550.35-Math.sin(.038)*u+Math.cos(.038)*v
       assert(pitched.some(t=>t.some(([a,b,c])=>Math.hypot(a-east,b-south,c-h)<.001)),'Jones gambrel '+[u,v])
     }
   }
   gambrels++
   continue
 }
 const signedArea=p.reduce((s,v,i)=>i&1?s:s+(v*p[(i+3)%p.length]-p[i+1]*p[(i+2)%p.length]),0)*.5
 roofArea-=Math.abs(signedArea)
 let subtotal=0
 for(const t of pending){
   if(!inside(...point(t),p))continue
   pending.delete(t)
   subtotal-=det(t)*.5
 }
 assert(Math.abs(subtotal-Math.abs(signedArea))<.035,'building area mismatch '+[x,z,subtotal,signedArea])
 for(const {tone,features,inliers}of planes){
   levels++
   const roofs=mesh.get(roofTags[tone])
   for(const [X,Z,w,d,rise,returns]of features){
     assert(returns>=4&&inliers>=.51&&inside(X,Z,p))
     const t=roofs.find(t=>inside(X,Z,shape(t)))
     assert(t,'absent roof '+[x,z,X,Z])
     const top=t[0][2]+rise
     assert(equipment.some(([u,v,h])=>Math.abs(h-top)<.065&&Math.abs((u-X)*Math.cos(yaw)+(v-Z)*Math.sin(yaw))<w/2+.105&&Math.abs((v-Z)*Math.cos(yaw)-(u-X)*Math.sin(yaw))<d/2+.105),'raised element '+[X,Z])
     forms++
   }
 }
}
assert.equal(pending.size,0,'roof triangle outside mapped outlines')
assert(Math.abs(roofArea)<.2,'aggregate footprint area mismatch '+roofArea)
assert.equal(survey.sites.length,99);assert.equal(forms,107);assert.equal(levels,110);assert.equal(gambrels,1)
console.log(survey.sites.length,'buildings, Jones Library and',levels,'flat roof planes,',forms,'raised structures. Flat roof area discrepancy',Math.abs(roofArea).toFixed(4),'m².')
