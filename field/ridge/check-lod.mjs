// Run at project root. Accept an alternate project root for a staged pack.
// --source verifies the emitter only. A real pack is required by default.
import assert from 'node:assert/strict'
import {readFileSync as read,openSync,readSync,closeSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const local=path=>import(pathToFileURL(resolve(path)))
const here='scripts/field/ridge/'
const {Model}=await local('src/models.js')
const {height}=await local('scripts/graded-height.mjs')
const {home4623,record,stairs4623,world,lot}=await local(here+'house.mjs')
const {ridgeRoofBytes}=await local(here+'far.mjs')
const {ridgeLotBytes}=await local(here+'lot-lod.mjs')
const source=process.argv[2]==='--source'
const base=resolve(source?'.':process.argv[2]||'.','Unity/Assets')
const assets=name=>resolve(base,'Resources',name+'.bytes')
function parse(b){
 const half=b.length/2,out=[]
 assert(half&&half%36===0)
 for(let k=0;k<half;k+=36){
   const p=Array.from({length:9},(_,j)=>b.readFloatLE(k+j*4))
   const c=Array.from({length:9},(_,j)=>b.readFloatLE(half+k+j*4))
   const key=b.subarray(k,k+36).toString('hex')+b.subarray(half+k,half+k+36).toString('hex')
   out.push({p,c,key,slot:Math.min(0,c[0])})
 }
 return out
}
function blocks(name,expected,n){
 const b=source?expected:read(assets(name)),rows=[]
 assert(b.equals(expected),name+' stale data')
 assert.equal(b.readInt32LE(),0)
 for(let k=4;k<b.length;){
   assert.equal(b.readInt32LE(k),3);assert.equal(b.readInt32LE(k+4),-10)
   const size=b.readUInt32LE(k+8);k+=12
   assert(k+size<=b.length)
   rows.push(parse(b.subarray(k,k+size)))
   k+=size
 }
 assert.equal(rows.length,n)
 return rows
}
const [shell]=blocks('RidgeRoof',ridgeRoofBytes(),1)
const strips=blocks('RidgeLot',ridgeLotBytes(),9)
const m=new Model()
home4623(m)
const expected=parse(Buffer.concat([m.pos,m.col].map(a=>Buffer.from(Float32Array.from(a).buffer))))
const tagged=a=>a.filter(f=>f.slot<0).map(f=>f.key)
assert.deepEqual(tagged(expected),tagged(shell),'Roof, glazing or stair UV drift')
const tally={}
for(const f of shell)tally[f.slot]=(tally[f.slot]||0)+1
assert(tally[-10]&&tally[-8]&&tally[-30])
function subsequence(all,parts,label){
 let i=0
 for(const f of all)if(i<parts.length&&f.key===parts[i].key)i++
 assert.equal(i,parts.length,label+' position, UV, winding or tint drift at '+i)
}
subsequence(expected,shell,'source')
if(!source){
 const dir=resolve(base,'StreamingAssets/Amherst')
 const [offset,length]=JSON.parse(read(resolve(dir,'index.bin')))['3,-10']
 const fd=openSync(resolve(dir,'world.bin'),'r'),chunk=Buffer.alloc(length)
 assert.equal(readSync(fd,chunk,0,length,offset),length);closeSync(fd)
 const raw=inflateSync(chunk)
 const detail=parse(raw.subarray(4+raw.readUInt32LE()+288*288*4))
 subsequence(detail,expected,'world')
 const far=read(assets('Roofscape'))
 let owners=0,neighbors=0
 const count=far.readInt32LE()
 for(let i=0;i<count;i++)if(Math.hypot(far.readFloatLE(4+i*8)-record.x,far.readFloatLE(8+i*8)-record.z)<.001)owners++
 for(let i=4+8*count;i<far.length;i+=12+far.readUInt32LE(i+8)){
   if(far.readInt32LE(i)!==3||far.readInt32LE(i+4)!==-10)continue
   const other=parse(far.subarray(i+12,i+12+far.readUInt32LE(i+8)))
   assert.deepEqual(other.map(f=>f.p),detail.filter(f=>f.slot===-1).map(f=>f.p))
   neighbors+=other.length
 }
 assert.equal(owners,1);assert.equal(neighbors,112)
}
const [X,Z]=lot.line[0],[X1,Z1]=lot.line[9]
const d=Math.hypot(X1-X,Z1-Z)*(4.93+.21*(989%5)),cs=(X1-X)/d,sn=(Z1-Z)/d
const axes=[6,12,36]
let maxError=0,uvError=0,foundation=10,step=10
const counts=[]
for(const [id,faces] of strips.entries()){
 const dx=axes[id%3],dz=axes[Math.floor(id/3)]
 function soil(x,z){
   const a=Math.floor(x/dx)*dx,b=Math.floor(z/dz)*dz,t=(x-a)/dx,s=(z-b)/dz
   const A=height(a,b),B=height(a+dx,b),C=height(a,b+dz),D=height(a+dx,b+dz)
   return (s+t<=1?A+(B-A)*t+(C-A)*s:D+(B-D)*(1-s)+(C-D)*(1-t))-.54
 }
 function probe(x,y,z,slot){
   const lift=slot===-2?.026:.036
   maxError=Math.max(maxError,Math.abs(y-soil(x,z)-lift))
 }
 const area={'-2':0,'-17':0}
 for(const {p,c,slot} of faces){
   const [x,y,z,a,b,q,u,v,w]=p
   const side=(q-z)*(u-x)-(a-x)*(w-z)
   assert(side>0&&slot in area,'missing pavement or reversed winding')
   area[slot]+=side/2
   for(let i=0;i<9;i+=3){
     const [x,y,z]=p.slice(i,i+3)
     assert(x>432&&x<504&&z>-1368&&z< -1296)
     assert.equal(c[i],slot)
     const [U,V]=slot===-2?[(x-X)*cs+(z-Z)*sn,(z-Z)*cs-(x-X)*sn]:[x/3.4,z/3.4]
     uvError=Math.max(uvError,Math.abs(c[i+1]-U),Math.abs(c[i+2]-V))
     probe(x,y,z,slot)
     const j=(i+3)%9
     probe((x+p[j])/2,(y+p[j+1])/2,(z+p[j+2])/2,slot)
   }
   probe((x+a+u)/3,(y+b+v)/3,(z+q+w)/3,slot)
 }
 assert(Math.abs(area[-2]-185.334)<.001&&Math.abs(area[-17]-43.4152)<.001)
 counts.push(faces.length)
 for(const [i,[u,v]] of record.outline.entries()){
   const [a,b]=record.outline[(i+1)%record.outline.length]
   for(let n=0;n<=100;n++)foundation=Math.min(foundation,soil(...world(u+(a-u)*n/100,v+(b-v)*n/100))-record.base+2)
 }
 for(const [a,b,t,q]of stairs4623)for(const u of [a,b])for(const v of [t,q])
   step=Math.min(step,soil(...world(u,v))-record.base+.75)
}
assert(maxError<.00005&&uvError<.00004&&foundation>.02&&step>.22)
let pairs=0
const index=(i,j,x,z)=>{
 const axis=t=>Math.abs(t)<504?0:Math.abs(t)<1296?1:2
 return axis(x-(144*i+72))+3*axis(z-(144*j+72))
}
for(let i=-6;i<=12;i++)for(let j=-19;j<=-1;j++){
 if(Math.max(Math.abs(i-3),Math.abs(j+10))<=3)continue
 for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
   const grid=index(a,b,473,-1353)
   for(const x of [459,489])for(const z of [-1366,-1337])assert.equal(index(a,b,x,z),grid)
   pairs++
 }
}
const sky=read('Unity/Assets/Amherst/Skyline.cs','utf8')
assert(sky.includes('ReadRooflines("RidgeLot",homes,true)')&&sky.includes('ReadRooflines("RidgeRoof",homes,true)'))
assert(sky.includes('if((uint)variant<9u&&variant!=visibleRidgeLot)continue;')&&sky.includes('active.ContainsKey(block.Key)'))
assert.match(read('Unity/Assets/Amherst/Horizon.cs','utf8'),/ridge\.SetVertexBufferData[^]*?PublishApproachPaint\(\);\s*PublishRidgeLot\(cell\);/)
console.log({mode:source?'source':base,nearShell:expected.length,farShell:shell.length,tally,counts,maxError,uvError,foundation,step,pairs})
