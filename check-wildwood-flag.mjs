// Both signatures and coordinates are compared to the production binaries.
// --source-only allows pre-bake review without reporting a player pass.
import assert from 'node:assert/strict'
import {openSync,readSync,closeSync,readFileSync as read} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {Model} from '../src/models.js'
import {height} from './graded-height.mjs'
import {schoolFrame,wildProps} from './school-sites.mjs'
import packet from '../src/wildwood-parking.json' with {type:'json'}
import {wildwoodFlag,wildwoodFlagSolid} from './wildwood-flag.mjs'
import {wildwoodLink} from './wildwood-island.mjs'
const source=process.argv.includes('--source-only')
const frame=schoolFrame('wild'),m=new Model(),walk=wildwoodLink(new Model())
const dims=wildwoodFlagSolid(packet)
const [u,v,w,d]=dims,[x,z]=frame.world(u,v)
const solid=[x,z,w,d,frame.a,[]],old=frame.world(-46.83,-31.64)
const close=(a,b,e=.00002)=>assert(Math.abs(a-b)<e,'Expected '+b+', saw '+a)
close(u,-43.29599);close(v,-31.37567)
close(x,102.491948);close(z,256.210344)
assert.deepEqual([w,d],[.44,.44])
function verifyCollider(list){
 assert.deepEqual(list.filter(([a,b])=>Math.hypot(a-x,b-z)<.002),[solid])
 assert(!list.some(([a,b])=>Math.hypot(a-old[0],b-old[1])<.01),'obsolete flag collider')
}
verifyCollider(wildProps.get('0,1'))
wildwoodFlag(m,frame,packet,.104)
const f=Float32Array.from(m.pos),t=Float32Array.from(walk.pos)
const base=height(x,z)+.104
assert(f.every(Number.isFinite)&&m.col.every(Number.isFinite)&&f.length===m.col.length&&f.length%9===0)
function floor(x,z){
 for(let k=0;k<t.length;k+=9){
   const a=t[k],b=t[k+2],s=t[k+3]-a,q=t[k+5]-b,r=t[k+6]-a,l=t[k+8]-b
   const det=s*l-q*r
   if(Math.abs(det)<1e-9)continue
   const i=((x-a)*l-(z-b)*r)/det,j=((z-b)*s-(x-a)*q)/det
   if(i>=-1e-6&&j>=-1e-6&&i+j<=1.000001)return t[k+1]*(1-i-j)+t[k+4]*i+t[k+7]*j
 }
 throw Error('No 7386 path beneath flag probe '+[x,z])
}
close(floor(x,z),base)
let under=0,clear=Infinity,buried=Infinity,tip=-Infinity
for(let k=0;k<f.length;k+=3){
 const a=f[k],b=f[k+2],h=f[k+1]
 tip=Math.max(h,tip)
 if(h-base>.126)continue
 close(Math.hypot(x-a,z-b),.22)
 const offset=h-floor(a,b)
 if(h<base){under++;buried=Math.min(buried,-offset)}
 else clear=Math.min(clear,offset)
}
assert(under>0&&buried>.04&&clear>.08)
close(tip-base,9.268)
// The link is slanted. Sample a full walking corridor either side of
// the physical .44 m square, using the .24 m Homecoming.Walk margin.
const [du,dv]=packet.registration.offsetUV
const [A,B,C,D]=packet.link.ring.map(([u,v])=>[u+du,v+dv])
const edge=(a,b,v)=>a[0]+(v-a[1])/(b[1]-a[1])*(b[0]-a[0])
const gaps=[Infinity,Infinity],free=[Infinity,Infinity],margin=.24
for(let i=0;i<=400;i++){
 const level=Math.max(C[1],D[1])+.01+(Math.min(A[1],B[1])-Math.max(C[1],D[1])-.02)*i/400
 const a=edge(B,C,level),b=edge(A,D,level)
 for(let j=0;j<2;j++){
   const room=j?b-u-w/2:u-w/2-a
   const p=j?b-room/2:a+room/2
   floor(...frame.world(p,level))
   assert(Math.abs(p-u)>w/2+margin&&Math.min(p-a,b-p)>margin)
   if(Math.abs(level-v)<=d/2)gaps[j]=Math.min(gaps[j],room)
   if(Math.abs(level-v)<=d/2+margin)free[j]=Math.min(free[j],room-2*margin)
 }
}
assert(Math.min(...gaps)>1.27&&Math.min(...free)>.79)
// Integrated cloth is a single sheet with a single perimeter and no
// duplicated reverse faces. TownSurface supplies double-sided lighting.
const edges=new Map(),colors=new Map()
for(let k=0;k<f.length;k+=9){
 const xyz=[0,3,6].map(i=>[f[k+i],f[k+i+1],f[k+i+2]])
 const [p,q,r]=xyz,sub=p=>p.map((x,i)=>x-xyz[0][i])
 const a=sub(q),b=sub(r),n=a.map((_,j)=>a[(j+1)%3]*b[(j+2)%3]-a[(j+2)%3]*b[(j+1)%3])
 assert(Math.hypot(...n)>1e-7,'Degenerate triangle '+k/9)
 if(!xyz.every(([X,Y,Z])=>Y>base+7&&Y<base+9&&frame.local(X,Z)[0]-u>.08498))continue
 assert(n[2]*frame.c-n[0]*frame.s<0,'Backwards flag triangle')
 const color=m.col.slice(k,k+3).map(c=>Math.round(c*255)).join()
 colors.set(color,(colors.get(color)||0)+1)
 for(let j=0;j<3;j++){
   const key=[xyz[j],xyz[(j+1)%3]].sort().join('|')
   edges.set(key,(edges.get(key)||0)+1)
 }
}
assert.deepEqual([...colors.values()].sort((a,b)=>a-b),[236,616,804])
assert.equal([...edges.values()].filter(n=>n===1).length,74)
assert([...edges.values()].every(n=>n===1||n===2))
if(!source){
 const root='Unity/Assets/StreamingAssets/Amherst/'
 const [offset,n]=JSON.parse(read(root+'index.bin'))['0,1']
 const bytes=Buffer.alloc(n),file=openSync(root+'world.bin','r')
 try{assert.equal(readSync(file,bytes,0,n,offset),n)}finally{closeSync(file)}
 const cell=inflateSync(bytes),size=cell.readUInt32LE()
 const [,houses]=JSON.parse(cell.subarray(4,4+size))
 verifyCollider(houses)
 const raw=read('Unity/Assets/Resources/Places.bytes')
 const count=raw.readUInt32LE()/2
 const positions=raw.subarray(4,4+count),colors=raw.subarray(4+count,4+2*count)
 const at=positions.indexOf(Buffer.from(f.buffer))
 assert(at>=0&&at%36===0&&at===positions.lastIndexOf(Buffer.from(f.buffer)))
 assert(colors.subarray(at,at+f.byteLength).equals(Buffer.from(Float32Array.from(m.col).buffer)))
 for(let i=0;i<count;i+=12){
    if(positions.readFloatLE(i+4)<base+3)continue
    const a=positions.readFloatLE(i),b=positions.readFloatLE(i+8)
    assert(Math.hypot(a-old[0],b-old[1])>.25,'obsolete pole mesh')
 }
}
console.log(JSON.stringify({mode:source?'source only':'packed',solid,triangles:f.length/9,base,tip,buried,clear,gaps,free,probes:802}))
