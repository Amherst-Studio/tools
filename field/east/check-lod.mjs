// Verify packed EAS1, its exact disjoint ranges in the first Cherry packet,
// one surveyed address and all drape UVs on the published horizon lattices.
// Run at project root, optionally with the root of a staged asset pack.
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const {height}=await import(pathToFileURL(resolve('scripts/graded-height.mjs')))
const resources='Unity/Assets/Resources'
const load=(name,base=process.argv[2]||'.')=>read(join(base,resources,name+'.bytes'))
const ch=load('Cherry'),idx=load('LoopPackets'),east=load('East')
const [magic,shell,deck,after,site]=Array.from({length:5},(_,k)=>east.readUInt32LE(k*4))
assert.equal(magic,0x31534145)
assert(shell>0&&shell<deck&&deck<after&&after<site)
const first=ch.readUInt32LE()*8+4,n=(ch.length-first)/72
assert.equal(first,76)
assert.equal(idx.readUInt32LE(),0x3148434c)
assert.equal(idx.readUInt32LE(4),n)
assert.equal(idx.readUInt32LE(8),10)
assert(idx.readUInt32LE(12)>1)
assert.equal(idx.readUInt32LE(16),0)
assert.equal(idx.readUInt32LE(20),site)
const match=(b,off)=>Math.abs(b.readFloatLE(off)-705.4)<.001&&Math.abs(b.readFloatLE(off+4)+1016.6)<.001
assert(match(ch,4)&&!match(ch,20))
assert(Math.hypot(ch.readFloatLE(20)-662,ch.readFloatLE(24)+1016)<.001)
const kits=load('HomeSites','.'),sky=load('Skyline','.')
const matches=(b,start,stride,off)=>{
 const found=[]
 for(let i=start;i<b.length;i+=stride)if(match(b,i+off))found.push((i-start)/stride)
 return found
}
assert.deepEqual(matches(kits,8,28,4),[417])
assert.equal(kits.readFloatLE(8+28*417),27)
let silhouettes=0
for(let i=0;i<sky.length;i+=32)
 if(Math.hypot(sky.readFloatLE(i)-705.4,sky.readFloatLE(i+8)+1016.6)<.001)silhouettes++
assert.equal(silhouettes,1)
const area=p=>((p[1][2]-p[0][2])*(p[2][0]-p[0][0])-(p[1][0]-p[0][0])*(p[2][2]-p[0][2]))/2
const face=(b,pos,n)=>{
 const id=Math.min(0,b.readFloatLE(pos+36*n))
 const vertices=[0,12,24].map(d=>[0,4,8,n*36+4,n*36+8].map(k=>b.readFloatLE(pos+d+k)))
 for(const d of [12,24])if(id)assert.equal(b.readFloatLE(pos+36*n+d),id)
 return {id,vertices}
}
const counts={shell:{},deck:{},near:{}},near=[]
for(let j=0;j<site;j++){
 const {id,vertices}=face(ch,first+j*36,n)
 const category=j<shell?'shell':j>=deck&&j<after?'deck':'near'
 const bucket=counts[category]
 bucket[id]=(bucket[id]||0)+1
 if(id===-2||id===-17){
   assert.equal(category,'near')
   assert(area(vertices)>0);near.push({id,vertices})
 }
}
assert.equal(counts.shell[-10],8)
assert.equal(counts.shell[-30],8)
assert(counts.shell[-8]>36&&counts.deck[-8]>0&&counts.near[-2]>80&&counts.near[-17]>15)
const frames=[6,12,36],surfaces=[]
let maxGrade=0,maxTex=0
const sum=(a,id)=>a.filter(q=>q.id===id).reduce((s,q)=>s+area(q.vertices),0)
const nearArea=[-2,-17].map(id=>sum(near,id))
const grade=(x,z,dx,dz)=>{
 const a=dx*Math.floor(x/dx),b=dz*Math.floor(z/dz)
 const t=(x-a)/dx,s=(z-b)/dz
 const A=height(a,b),B=height(a+dx,b),C=height(a,b+dz),D=height(a+dx,b+dz)
 return (t+s<=1?A+(B-A)*t+(C-A)*s:D+(B-D)*(1-s)+(C-D)*(1-t))-.54
}
let at=20
for(const dz of frames)for(const dx of frames){
 const size=east.readUInt32LE(at),ts=[]
 at+=4
 assert(size>0&&size%72===0)
 for(let t=0;t<size;t+=72){
   const rec=face(east,at+t/2,size/72),{id,vertices:p}=rec
   assert((id===-2||id===-17)&&area(p)>0)
   ts.push(rec)
   const center=p[0].map((q,j)=>(q+p[1][j]+p[2][j])/3)
   const [x,,z]=center
   // UV in source pavement is affine. Use the triangle containing
   // this new fragment's centroid, and verify all three original axes.
   const seed=near.find(q=>q.id===id&&q.vertices.every((a,j)=>{
     const b=q.vertices[(j+1)%3]
     return (b[2]-a[2])*(x-a[0])-(b[0]-a[0])*(z-a[2])>=-.00015
   }))
   assert(seed,'Drape outside the original 1078 / 2427 footprint')
   const [A,B,C]=seed.vertices
   for(const P of p){
     const u=area([P,B,C])/area(seed.vertices),v=area([A,P,C])/area(seed.vertices)
     for(const k of [3,4])maxTex=Math.max(maxTex,Math.abs(P[k]-u*A[k]-v*B[k]-(1-u-v)*C[k]))
   }
   for(const [x,y,z] of [center,...p,...p.map((a,j)=>a.map((s,k)=>(s+p[(j+1)%3][k])/2))]){
     assert(x>648&&x<720&&z>-1080&&z< -1008)
     maxGrade=Math.max(maxGrade,Math.abs(y-grade(x,z,dx,dz)-(id===-2?.026:.036)))
   }
 }
 for(const [i,id] of [-2,-17].entries())assert(Math.abs(sum(ts,id)-nearArea[i])<.001)
 surfaces.push(ts.length)
 at+=size
}
assert.equal(at,east.length)
assert(maxGrade<.00005&&maxTex<.0002,JSON.stringify({maxGrade,maxTex}))
const code=k=>read('Unity/Assets/Amherst/'+k+'.cs','utf8')
const d=code('EastDistant'),s=code('Skyline'),h=code('Horizon')
assert.match(code('Neighborhood'),/ReadEastApproach\(buffers\);\s+DressSiding\(i,buffers\);\s+if\(i==0\)buffers=SplitEast\(faces\)/)
assert.match(code('Rooflines'),/occupied.Add\(key\)[^]*if\(key==EastAddress\)[^]*?continue;[^]*?group.sites.Add/)
for(const x of ['Select(0,end,deck,after)','Select(end,deck,after,site)','Select(site,count,0,0)','j==14?hearthGlass:fronts[j]','active.ContainsKey(EastOwner)','!eastShell.activeSelf||eastNear.activeSelf'])assert(d.includes(x),x)
assert.match(s,/eastGrid=Axis\(701-\(cell.x\*144\+72\)\)\+3\*Axis\(-1024-\(cell.y\*144\+72\)\);/)
assert.match(h,/ridge.SetVertexBufferData[^]*PublishRidgeLot\(cell\);/)
const Axis=d=>Math.abs(d)<504?0:Math.abs(d)<1296?1:2
const grid=(i,j,x,z)=>Axis(x-144*i-72)+3*Axis(z-144*j-72)
let poses=0
for(let i=-5;i<=13;i++)for(let j=-17;j<=1;j++)
 for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
   for(const x of [691,711])for(const z of [-1039,-1018])assert.equal(grid(a,b,x,z),grid(a,b,701,-1024))
   poses++
 }
console.log({shell,deck,after,site,counts,nearArea,surfaces,maxGrade,maxTex,poses})
