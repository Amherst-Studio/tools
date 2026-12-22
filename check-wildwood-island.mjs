// Read the actual school and ground buffers. The campus layer supplies the
// curb, while -32 in the 0,1 world tile supplies the walkable asphalt.
import {readFileSync as read,openSync,readSync,closeSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {Model} from '../src/models.js'
import {schoolFrame} from './school-sites.mjs'
import {buildWildwoodIsland,wildwoodLink} from './wildwood-island.mjs'
import {height} from './graded-height.mjs'
import q from '../src/wildwood-parking.json' with {type:'json'}
const home='Unity/Assets/',data=home+'StreamingAssets/Amherst/'
const frame=schoolFrame('wild')
const [du,dv]=q.registration.offsetUV
const project=([u,v])=>frame.world(u+du,v+dv)
const walk=q.link.ring.slice(0,-1).map(project)
assert.deepEqual([du,dv],[.7124,-.5714])
assert.equal(q.median.ring.length,247)
function packed(){
 const campus=read(home+'Resources/Places.bytes')
 const [at,n,size]=JSON.parse(read(data+'index.bin'))['0,1']
 const file=openSync(data+'world.bin','r'),buf=Buffer.alloc(n)
 try{assert.equal(readSync(file,buf,0,n,at),n)}finally{closeSync(file)}
 const page=inflateSync(buf)
 assert.equal(page.length,size)
 return [campus.subarray(4,4+campus.readUInt32LE()),page.subarray(4+page.readUInt32LE()+288*288*4)]
}
function locate(raw,model,label){
 assert(raw.length&&raw.length%72===0)
 const f=values=>Buffer.from(Float32Array.from(values).buffer)
 const xyz=f(model.pos),col=f(model.col),half=raw.length/2
 const p=raw.subarray(0,half),at=p.indexOf(xyz)
 assert(at>=0&&at%36===0&&p.indexOf(xyz,at+1)===-1,'Expected one registered '+label)
 assert(raw.subarray(half+at,half+at+xyz.length).equals(col),'Material mismatch '+label)
 // Do not depend on an aligned JArray header in the packed tile.
 return new Float32Array(Uint8Array.from(p.subarray(at,at+xyz.length)).buffer)
}
const det=([x,z],[u,v],[a,b])=>(u-x)*(b-z)-(v-z)*(a-x)
const mix=(a,b,t)=>a.map((x,k)=>x+(b[k]-x)*t)
function overlap(p){
 // 7386 runs counter-clockwise in the east/south plane.
 for(let i=0;i<4&&p.length;i++){
  const a=walk[i],b=walk[(i+1)%4],out=[]
  for(let j=0;j<p.length;j++){
   const c=p[j],d=p[(j+1)%p.length],s=det(a,b,c),t=det(a,b,d)
   if(s>=0)out.push(c)
   if(s*t<0)out.push(mix(c,d,s/(s-t)))
  }
  p=out
 }
 let area=0
 for(let i=2;i<p.length;i++)area+=Math.abs(det(p[0],p[i-1],p[i]))*.5
 return area
}
function inspect(mesh,link){
 let area=0,touch=0,min=Infinity,max=-Infinity,maxSlope=0
 const vertices=new Set(),samples=[]
 for(let i=0;i<mesh.length;i+=9){
  const [x,y,z,u,h,v,a,k,b]=mesh.slice(i,i+9)
  const p=[[x,z],[u,v],[a,b]],D=det(...p)
  for(const pair of p)vertices.add(pair.join())
  if(!link&&D===0)continue
  assert(D<0,'Inverted curb top or walk')
  area-=D/2;touch+=overlap(p)
  const sx=((h-y)*(b-z)-(k-y)*(v-z))/D,sz=((u-x)*(k-y)-(a-x)*(h-y))/D
  if(link)samples.push({p,x,y,z,sx,sz})
  maxSlope=Math.max(maxSlope,Math.hypot(sx,sz))
  for(let j=0;j<=4;j++)for(let r=0;r<=4-j;r++){
   const sample=(a,b,c)=>a+((b-a)*j+(c-a)*r)/4
   const lift=sample(y,h,k)-height(sample(x,u,a),sample(z,v,b))
   min=Math.min(min,lift);max=Math.max(max,lift)
  }
 }
 for(const t of (link?q.link:q.median).ring)assert(vertices.has(project(t).map(Math.fround).join()),'Missing survey vertex '+t)
 assert(Math.abs(area-(link?18.909259:35.77213))<.001)
 assert((link?Math.abs(touch-area):touch)<.0002,'Curb intrudes into 7386')
 assert(Math.abs(min-(link?.016:.106))<.00001&&Math.abs(max-(link?.104:.115))<.00001)
 if(link){
  assert(maxSlope<.113,'Review Wildwood ramp grade')
  const lift=pt=>{
   const s=samples.find(({p})=>p.every((a,i)=>det(a,p[(i+1)%3],pt)<.000003))
   assert(s,'Uncovered opening at '+pt)
   return s.y+s.sx*(pt[0]-s.x)+s.sz*(pt[1]-s.z)-height(...pt)
  }
  for(let t=1;t<100;t++)for(const lateral of [.02,.18,.82,.98]){
   const p=mix(mix(walk[2],walk[3],lateral),mix(walk[1],walk[0],lateral),t/100)
   assert(lift(p)>.015&&lift(p)<.105)
  }
  const base=project(q.context.find(item=>item.id===7785).point)
  for(let j=0;j<24;j++){
   const a=j*Math.PI/12
   assert(Math.abs(lift([base[0]+.22*Math.cos(a),base[1]+.22*Math.sin(a)])-.104)<.00001,'Flag shoe off landing')
  }
 }
 console.log({surface:link?'SWALK 7386':'PARKING 999 curb',triangles:mesh.length/9,area,touch,min,max,maxSlope})
}
const [campus,tile]=packed()
inspect(locate(campus,buildWildwoodIsland(new Model()),'PARKING 999'),false)
inspect(locate(tile,wildwoodLink(new Model()),'SWALK 7386'),true)

// The entrance is graded locally on the same terrain. Exercise the central
// cut, the previous transverse curb and four paths to the recessed doors.
import {wildwoodCut} from './wildwood-cut.mjs'
const approach=wildwoodCut(new Model())
const cut=locate(tile,approach,'Wildwood entrance ramp')
let cutArea=0,steepest=0
const deck=[]
for(let i=0;i<cut.length;i+=9){
 if(approach.col[i]!==-6)continue
 const [x,y,z,u,h,v,a,k,b]=cut.slice(i,i+9)
 const p=[[x,z],[u,v],[a,b]],D=det(...p)
 assert(D<0)
 const sx=((h-y)*(b-z)-(k-y)*(v-z))/D,sz=((u-x)*(k-y)-(a-x)*(h-y))/D
 steepest=Math.max(steepest,Math.hypot(sx,sz))
 cutArea-=D/2;deck.push({x,y,z,sx,sz,p})
}
assert(Math.abs(cutArea-76.06938)<.0005&&steepest<.076)
function level(u,v){
 const pt=frame.world(u,v)
 const s=deck.find(({p})=>p.every((a,i)=>det(a,p[(i+1)%3],pt)<.000001))
 assert(s,'Entrance gap at '+[u,v])
 return s.y+s.sx*(pt[0]-s.x)+s.sz*(pt[1]-s.z)
}
let maxStep=0
for(const door of [-44.1645,-43.1215,-42.0785,-41.0355]){
 let prev
 for(let j=0;j<=220;j++){
  const v=-9.429+10.75*j/220
  const u=-43.256+(door+43.256)*Math.min(1,j/185)
  const y=level(u,v)
  if(prev!==undefined)maxStep=Math.max(maxStep,Math.abs(y-prev))
  const dh=y-height(...frame.world(u,v))
  assert(dh>.015&&dh<.122)
  if(v>-.3)assert(Math.abs(3.8595-y-.0065)<.00001)
  prev=y
 }
}
assert(maxStep<.0045)
for(let u=-44.85;u<-41.64;u+=.05){
 const v=-9.429
 assert(Math.abs(level(u,v)-height(...frame.world(u,v))-.016)<.0001)
}
// The old raised sidewalk and both curb spans must have left Places.bytes.
// Exclude the flanking panels and the high portico from the test volume.
for(let i=0;i<campus.length/2;i+=36){
 let x=0,y=0,z=0
 for(let j=0;j<36;j+=12){
  x+=campus.readFloatLE(i+j)/3
  y+=campus.readFloatLE(i+j+4)/3
  z+=campus.readFloatLE(i+j+8)/3
 }
 const [u,v]=frame.local(x,z)
 if(u> -46.23&&u< -39.09&&v> -9.53&&v< -1&&y>3.45&&y<4.22)
  assert.fail('Old campus slab or curb remains at '+[u,v,y])
}
console.log({surface:'Wildwood entrance',walkTriangles:deck.length,cutArea,steepest,maxStep})
