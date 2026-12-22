// Read-only. Node from repo root, optional signed capture directory.
// Replay each actual emitted driveway and path and verify its packed streams.
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const sha=b=>createHash('sha256').update(b).digest('hex')
import {createCanvas,loadImage} from '@napi-rs/canvas'
const src=p=>import(pathToFileURL(resolve(p)))
const {Model}=await src('src/models.js'),{loopSites}=await src('scripts/loop-sites.mjs')
const {height}=await src('scripts/graded-height.mjs')
const {loopApron,terrainPatch}=await src('scripts/hillside.mjs')
const {approach}=await src('scripts/field/hearth/approach.mjs')
const packed=name=>read('Unity/Assets/Resources/'+name+'.bytes')
const ch=packed('Cherry'),pk=packed('LoopPackets'),head=4+8*ch.readUInt32LE()
const mid=head+(ch.length-head)/2
assert.equal(pk.toString('ascii',0,4),'LCH1')
assert.equal(pk.readUInt32LE(4)*72,ch.length-head)
const approachRecord=JSON.parse(read('scripts/field/hearth/approach.json'))
const approachWorld=([u,v])=>{
 const [x,z,yaw]=approachRecord.datum,c=Math.cos(yaw),s=Math.sin(yaw)
 return [x+u*c-v*s,z+u*s+v*c]
}
const gallery=[],stats=[]
const d3=q=>q.map(n=>Number(n.toFixed(5)))
const grade=(x,z,dx,dz)=>{
 const a=Math.floor(x/dx)*dx,b=Math.floor(z/dz)*dz,u=(x-a)/dx,v=(z-b)/dz
 const A=height(a,b),B=height(a+dx,b),C=height(a,b+dz),D=height(a+dx,b+dz)
 return (u+v<=1?A*(1-u-v)+B*u+C*v:D*(u+v-1)+B*(1-v)+C*(1-u))-.54
}
const road=JSON.parse(read('Unity/Assets/StreamingAssets/Amherst/routes.bin')).roads.filter(q=>q[0]==='Cherry Lane')[0][2]
function lane(x,z){
 let best=[Infinity]
 for(let i=2;i<road.length;i+=2){
  const a=road[i-2],b=road[i-1],u=road[i]-a,v=road[i+1]-b
  const t=Math.min(1,Math.max(0,((x-a)*u+(z-b)*v)/(u*u+v*v)))
  const X=a+t*u,Z=b+t*v,d=Math.hypot(X-x,Z-z)
  if(d<best[0])best=[d,X,Z]
 }
 return best
}
function surface(m,pts){
 for(const [x,y,z] of pts){m.pos.push(x,y,z);m.col.push(-17,x/3.4,z/3.4)}
}
let offset=12
for(let packet=0;packet<10;packet++){
 const start=pk.readUInt32LE(offset+4),n=pk.readUInt32LE(offset+8),runs=pk.readUInt32LE(offset)
 const ids=[]
 for(let j=0;j<runs;j++){
  const a=pk.readUInt32LE(offset+4+j*8),b=pk.readUInt32LE(offset+8+j*8)
  for(let i=a;i<a+b;i++)ids.push(i)
 }
 offset+=4+8*runs
 if(packet===9){assert(ids.every(i=>![-2,-17].includes(ch.readFloatLE(mid+36*i))));continue}
 const [x,z]=[4,8].map(d=>Number(ch.readFloatLE(d+8*packet).toFixed(1)))
 const h=loopSites.get([x,z].join(',')),d=h.drive.surface
 for(const slot of [-2,-17]){
  const isDrive=slot===-2,model=new Model()
  if(isDrive)loopApron(model,h.drive)
  else if(d.id===1077)approach(model,h.world,()=>{},surface)
  else for(const t of d.walk.triangles)terrainPatch(model,t,.036,surface)
  const indices=ids.filter(i=>ch.readFloatLE(mid+36*i)===slot)
  const a=indices[0],b=a+indices.length
  assert(a>=start&&b<=start+n&&indices.every((i,j)=>i===a+j))
  for(const [field,base] of [['pos',head],['col',mid]]){
   const src=Buffer.from(Float32Array.from(model[field]).buffer)
   assert(ch.subarray(base+a*36,base+b*36).equals(src),'replay '+[packet,slot,field])
  }
  let area=0,liftErr=0
  const partitions={},inside=[],nine=[],nearLip=[],roadBelow=[]
  for(let i=a;i<b;i++){
   const P=[0,12,24].map(k=>[0,4,8].map(t=>ch.readFloatLE(head+36*i+k+t)))
   const [A,B,C]=P
   area+=((B[2]-A[2])*(C[0]-A[0])-(B[0]-A[0])*(C[2]-A[2]))*.5
   gallery.push({packet,i,f:i-start,slot,drive:d.id,P})
   const key=[0,2].map(k=>Math.floor((A[k]+B[k]+C[k])/216))
   partitions[key]=(partitions[key]||0)+1
   for(const [X,Y,Z] of P){
    assert(X>=key[0]*72&&X<=(key[0]+1)*72&&Z>=key[1]*72&&Z<=(key[1]+1)*72)
    const normal=height(X,Z)
    liftErr=Math.max(liftErr,Math.abs(Y-normal-(isDrive?.026:.036)))
    const gap=normal-grade(X,Z,6,12)
    inside.push(gap)
    for(const dx of [6,12,36])for(const dz of [6,12,36])nine.push(normal-grade(X,Z,dx,dz))
    if(isDrive){
     const [dist,R,S]=lane(X,Z)
     if(dist<3.82){
      nearLip.push(gap)
      roadBelow.push(height(R,S)-grade(R,S,6,12))
     }
    }
   }
  }
  assert(liftErr<.0001)
  const range=v=>v.length?d3([Math.min(...v),Math.max(...v)]):null
  const ring=isDrive?d.ring:d.walk?.ring??approachRecord.survey[2428].uv.map(approachWorld)
  const owner=packet===0?'East':packet===2?'Porch':packet===7&&isDrive?'StrollExtras':'Cherry'
  let cheeks
  if(!isDrive&&d.walk){
   const edge=new Model(),at=([X,Z],offset)=>[X,height(X,Z)+offset,Z]
   ring.forEach((A,j)=>{
    const B=ring[(j+1)%ring.length]
    edge.quad(at(A,-.039),at(A,.036),at(B,.036),at(B,-.039),'#857f77')
   })
   for(const [field,base] of [['pos',head],['col',mid]]){
    const src=Buffer.from(Float32Array.from(edge[field]).buffer)
    assert(ch.subarray(base+b*36,base+b*36+src.length).equals(src),'cheeks '+packet)
   }
   cheeks=[b-start,b-start+edge.pos.length/9]
  }
  stats.push({packet,owner,parcel:h.record,anchor:[x,z],drive:d.id,slot,walk:isDrive?null:d.walk?.source||[2428],
   ring,cheeks,xyzUVsha256:sha(Buffer.concat([ch.subarray(head+a*36,head+b*36),ch.subarray(mid+a*36,mid+b*36)])),
   packetFaces:[a-start,b-start],globalFaces:[a,b],faces:b-a,area:+area.toFixed(6),partitions,
   gradeDelta6x12:range(inside),lipDelta6x12:range(nearLip),adjacentRoad6x12:range(roadBelow),worstNine:range(nine)})
 }
}
assert.equal(offset,pk.length)
const shots=[],dir=process.argv[2]||'output/stroll-fix-throat'
const log=read(resolve(dir,'game.log'),'utf8'),run=read(resolve(dir,'run.txt'),'utf8')
const app=log.match(/^Mono path\[0\] = '.*\/([^/]+\.app)\/Contents\/Resources\/Data\/Managed'/m)?.[1]
assert(app&&/^AMHERST device .* Metal 1920x1080 offscreen=True/m.test(run))
assert(!/Shader error:|^ERROR: Shader|Exception:|AMHERST failed|Unhandled Exception|AMHERST FilteredPaint fallback/m.test(log))
if(!process.argv[2])assert.equal(app,'Amherst Streetside.app')
for(const row of read('scripts/field/stroll/throat.csv','utf8').trim().split('\n').slice(0,3)){
 const [name,...q]=row.split(','),[x,z,X,Z,H,F,h]=q.map(Number).map(Math.fround)
 assert(x===X&&Z>z)
 const eye=height(x,z)+H,t=Math.atan2(height(X,Z)+h-eye,Z-z),C=Math.cos(t),S=Math.sin(t)
 const focal=540/Math.tan(F*Math.PI/360)
 const png=read(resolve(dir,name+'.png')),im=await loadImage(png)
 assert.equal(im.width,1920);assert.equal(im.height,1080)
 const ctx=createCanvas(1920,1080).getContext('2d')
 ctx.drawImage(im,0,0)
 const samples=[]
 for(const [px,py] of [[990,794],[1750,995],[960,280]]){
  const u=(px+.5-960)/focal,v=(540-py-.5)/focal,dir=[-u,S+v*C,C-v*S]
  const ray=f=>{
   let d=(h+height(X,Z)-eye)/dir[1]
   for(let k=0;k<10;k++)d=(f(x+dir[0]*d,z+dir[2]*d)-eye)/dir[1]
   return [x+dir[0]*d,eye+dir[1]*d,z+dir[2]*d]
  }
  const hits=[]
  for(const {i,f,P,drive,slot,packet} of gallery){
   const [U,Y,V]=ray((a,b)=>height(a,b)+(slot===-2?.026:.036))
   if(P.every(([a,,b],j)=>{
    const [c,,d]=P[(j+1)%3]
    return (U-a)*(d-b)-(V-b)*(c-a)>=0
   }))hits.push({packet,drive,slot,absoluteFace:i,relativeFace:f,point:d3([U,Y,V]),distanceM:+Math.hypot(x-U,eye-Y,z-V).toFixed(4),targetY:+(grade(U,V,6,12)+(slot===-2?.026:.036)).toFixed(5)})
  }
  const far=ray((a,b)=>grade(a,b,6,12))
  const rgba=ctx.getImageData(px-10,py-10,21,21).data
  const median=[0,1,2].map(j=>rgba.filter((_,i)=>i%4===j).sort()[220])
  samples.push({px,py,hits,far:d3(far),median,primaryRGB:Array.from(rgba.slice(880,883))})
 }
 assert.deepEqual(samples.map(r=>r.hits.map(o=>o.drive)),[[1094],[1092],[]])
 shots.push({name,sha256:sha(png),radius:Math.hypot(x-674,z+1075),samples})
}
assert.deepEqual([-2,-17].map(slot=>stats.filter(s=>s.owner==='Cherry'&&s.slot===slot).reduce((a,b)=>a+b.faces,0)),[1262,629])
console.log(JSON.stringify({app,dir,cherry:sha(ch),packets:sha(pk),stats,shots}))
