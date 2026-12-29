import assert from 'node:assert/strict'
import {inflateSync} from 'node:zlib'
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {inside,clamp} from '../src/geo.js'
import {cell,corners,islands,hub,apronRadius,paved,solid,entries,ladders} from './triangle-plan.mjs'
import rules from '../Unity/Assets/Resources/RoadRules.json' with {type:'json'}

const root=process.argv[2]?'Amherst.app/Contents/Resources/Data/StreamingAssets/Amherst/':'Unity/Assets/StreamingAssets/Amherst/'
const index=JSON.parse(read(root+'index.bin')),pack=read(root+'world.bin'),cache=new Map()
function tile(key){
 if(!cache.has(key)){
   const [offset,n]=index[key],raw=inflateSync(pack.subarray(offset,offset+n)),k=4+raw.readUInt32LE()
   cache.set(key,{meta:JSON.parse(raw.subarray(4,k)),mask:raw.subarray(k,k+288*288*4),mesh:raw.subarray(k+288*288*4)})
 }
 return cache.get(key)
}
const {meta,mask}=tile(cell)
assert(meta[1].some(row=>JSON.stringify(row)===JSON.stringify(solid)),'island collision missing')
assert(!meta[0].some(([id,x,,z])=>id===34&&x===-318.7&&z===923.1||id===43&&x===-313.5&&z===992.8))
const {mesh}=tile(cell),vertices=mesh.length/2
let glass=0,bank=0,fascia=0
for(let k=0;k<vertices;k+=12){
 const x=mesh.readFloatLE(k),y=mesh.readFloatLE(k+4),z=mesh.readFloatLE(k+8),mat=mesh.readFloatLE(vertices+k)
 if(x>=-342&&x< -290&&z>971&&z<1015){
   if(mat===-8&&y> -4)glass++
   if(mat===-15)fascia++
 }
 if(Math.hypot(x+318.7,z-923.1)<5.6&&y> -7.1&&mat===-15)bank++
}
assert(glass===1056&&fascia===96&&bank===12,'Missing storefronts '+[glass,fascia,bank])
let area=0
for(let k=0;k<288*288;k++){
 const x=-432+(k%288+.5)/2,z=864+(Math.floor(k/288)+.5)/2
 if(paved(x,z)){
   assert.deepEqual([...mask.subarray(k*4,k*4+3)],[89,86,101],x+','+z)
   area+=.25
 }
}
assert(area>3000&&area<5500)
for(const [id,a,b,post] of entries){
 const [x,z,u,v,w,kind,,,road,,span,,reach]=rules.bars.find(row=>row[8]===id)
 assert(kind===2&&road===id&&reach>w)
 assert(Math.hypot(x+u*span-v*reach-post[0],z+v*span+u*reach-post[1])<.006)
 assert(Math.hypot((a[0]+b[0])/2-x,(a[1]+b[1])/2-z)<.002)
}
const dual=rules.bars.filter(b=>b[5]===2&&b.length===15)
assert.deepEqual(dual.map(row=>row[8]),[2798,696])
for(const row of dual)assert(islands.some(p=>inside(row[13],row[14],p.flat())))
const paint=read(root+'paint.bin'),white=[]
const [, ,from,size]=rules.index.find(([i,j])=>i===-3&&j===6)
for(let i=from;i<from+size;i+=13)if(!paint[i]){
 const tri=Array.from({length:6},(_,j)=>paint.readUInt16LE(i+1+2*j)/400-(j%2?-860:436))
 white.push(tri)
}
for(const [id,a,b,w,n] of ladders){
 const d=Math.hypot(b[0]-a[0],b[1]-a[1]),u=(b[0]-a[0])/d,v=(b[1]-a[1])/d
 if(id===6744493020){
    // Probe inside the refuge where the old rail and last bar ran on to it.
    for(const q of [-w/2,-1.2]){
       const t=d-.26
       assert(!white.some(p=>inside(a[0]+u*t-v*q,a[1]+v*t+u*q,p)),'paint on refuge '+id)
    }
 }
 for(let k=0;k<n;k++){
    const t=id===6744493020?[.40,(d-.47)/2,d-.87][k]:.34+k*(d-.68)/(n-1)
    for(let q=-w*.45;q<w*.46;q+=.22)assert(white.some(p=>inside(a[0]+u*t-v*q,a[1]+v*t+u*q,p)),'missing bar '+id)
 }
}
console.log('Triangle paved footprint',area,'m², central collision, four entries plus a bypass yield, nine ladder sections verified')
if(!process.argv[2])process.exit()
const dir='output/'+process.argv[2]+'/'
const clearances=new Map(),groups={}
const probes=[[0,0],[.975,1.4857],[-.975,1.4857],[.975,-1.313],[-.975,-1.313]]
const boundaries=[...corners,...islands.map(p=>[...p,p[0]])]
const flats=islands.map(p=>p.flat())
function gap(x,z,path){
 let result=1e6
 for(let i=1;i<path.length;i++){
   const [a,b]=path[i-1],u=path[i][0]-a,v=path[i][1]-b
   const t=clamp(((x-a)*u+(z-b)*v)/(u*u+v*v))
   result=Math.min(result,(x-a-t*u)**2+(z-b-t*v)**2)
 }
 return Math.sqrt(result)
}
const px=(x,z)=>[Math.round((x+354.35)*11+560),Math.round((z-937.5)*11+560)]
const gate=corners.map((p,i)=>[p.at(-1),corners[(i+1)%4][0]])
function signed(x,z){
 let dist=Math.hypot(x-hub[0],z-hub[1])-apronRadius,part='apron'
 for(const [i,path] of boundaries.entries()){
   const d=gap(x,z,path)*(i>=4&&inside(x,z,flats[i-4])?-1:1)
   if(d<dist){dist=d;part=(i>=4?'island '+(i-4):'curb '+i)}
 }
 if(!paved(x,z)&&!gate.some(([a,b])=>(x-a[0])*(b[1]-a[1])-(z-a[1])*(b[0]-a[0])>0))dist=-Math.abs(dist)
 return [dist,part]
}
const lines=read(dir+'turns.csv','utf8').trim().split(/\r?\n/).slice(1)
let misses=0,collisions=0,near=0
for(const row of lines){
 const [i,j,x,z,yaw]=row.split(',').map(Number),key=i+'-'+j,s=Math.sin(yaw),c=Math.cos(yaw)
 const visit=groups[key]??={samples:0,misses:0,collisions:0,clearance:1e6,radius:1e6}
 visit.samples++
 visit.radius=Math.min(visit.radius,Math.hypot(x-hub[0],z-hub[1]))
 for(const [side,lead] of probes){
   const u=x+c*side+s*lead,v=z+s*side-c*lead,k=Math.floor(u/144),l=Math.floor(v/144)
   const at=4*(Math.floor((u-k*144)*2)+Math.floor((v-l*144)*2)*288),img=tile(k+','+l).mask
   if(Math.abs(img[at]-89)+Math.abs(img[at+1]-86)+Math.abs(img[at+2]-101)>=39){visit.misses++;misses++}
   const [d,part]=signed(u,v)
   if(d<0){visit.collisions++;collisions++}
   if(d<.15)near++
   if(d<visit.clearance)Object.assign(visit,{clearance:d,part,grid:px(u,v)})
   if(!clearances.has(part)||clearances.get(part)[0]>d)clearances.set(part,[+d.toFixed(3),px(u,v),key])
 }
}
const report={poses:lines.length,probes:lines.length*5,misses,collisions,near,groups,minimum:Object.fromEntries(clearances)}
write(dir+'turns.json',JSON.stringify(report,null,2)+'\n')
console.log('Guided poses',lines.length,'pavement misses',misses,'curb overlaps',collisions,'under 15cm',near)
console.log(report.minimum)
assert.equal(Object.keys(groups).length,16)
for(const [key,row] of Object.entries(groups))assert(row.samples>680&&row.radius<(key==='2-3'?33:15),'short turn '+key)
assert.equal(misses+collisions+near,0,'check approaches and islands')
