// Read the player geometry directly. No model builder or previous run needed.
import assert from 'node:assert/strict'
import {readFileSync as read,openSync,readSync,closeSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {height} from '../../scripts/graded-height.mjs'
import {onWalk} from '../../scripts/read-verges.mjs'
const source=JSON.parse(read('src/village-park.json'))
const root='Unity/Assets/StreamingAssets/Amherst/'
const index=JSON.parse(read(root+'index.bin')),world=openSync(root+'world.bin','r')
const cross=([x,z],[a,b],[u,v])=>(a-x)*(v-z)-(b-z)*(u-x)
const key=(x,z)=>Math.floor(x)+128*Math.floor(z)
const bins=new Map(),centers=[]
let capped=0,low=Infinity,high=-Infinity
for(const cell of ['-1,-4','-1,-5']){
 const [start,n,size]=index[cell],packed=Buffer.alloc(n)
 assert.equal(readSync(world,packed,0,n,start),n)
 const data=inflateSync(packed)
 assert.equal(data.length,size)
 const mesh=data.subarray(4+data.readUInt32LE()+288*288*4),half=mesh.length/2
 for(let i=0;i<half;i+=36){
   const slot=mesh.readFloatLE(half+i)
   if(slot!==-6&&slot!==-32&&slot!==-14)continue
   const x=mesh.readFloatLE(i),z=mesh.readFloatLE(i+8)
   if(x< -76||x> -34||z< -585||z> -488)continue
   const pts=[i,i+12,i+24].map(j=>[mesh.readFloatLE(j),mesh.readFloatLE(j+8),mesh.readFloatLE(j+4)])
   if(slot===-14){
     if(pts.every(([a,b])=>a===-38.5&&b>=-523.181&&b<=-522.959))capped++
     continue
   }
   const [a,b,c]=pts,d=cross(a,b,c)
   if(Math.abs(d)<1e-7)continue
   assert(d<0,'inverted walk '+[cell,slot,a,b,c])
   const center=[0,1,2].map(j=>(a[j]+b[j]+c[j])/3)
   const [u,v,y]=center
   assert(onWalk(u,v),'missing vegetation exclusion '+center)
   const h=pts.map(([x,z,y])=>y-height(x,z))
   if(slot===-6)low=Math.min(low,...h)
   high=Math.max(high,...h)
   assert(Math.abs(y-height(u,v)-(h[0]+h[1]+h[2])/3)<.00015,'off terrain triangle '+center)
   centers.push(center)
   for(let X=Math.floor(Math.min(a[0],b[0],c[0]));X<=Math.max(a[0],b[0],c[0]);X++)
   for(let Z=Math.floor(Math.min(a[1],b[1],c[1]));Z<=Math.max(a[1],b[1],c[1]);Z++){
     const k=key(X,Z)
     if(!bins.has(k))bins.set(k,[])
     bins.get(k).push({a,b,c,d,slot})
   }
 }
}
closeSync(world)
assert(capped>=2,'uncapped 497 curb')
assert(low>.015&&low<.020&&high<.146,'verify concrete ramp toes and ties '+[low,high])
function sample(p){
 let top=-Infinity,kind,interior=0
 for(const {a,b,c,d,slot}of bins.get(key(...p))||[]){
   const u=cross(b,c,p)/d,v=cross(c,a,p)/d,w=1-u-v
   if(Math.min(u,v,w)<-.0001)continue
   if(Math.min(u,v,w)>.003)interior++
   const y=a[2]*u+b[2]*v+c[2]*w
   if(y>top){top=y;kind=slot}
 }
 assert(interior<=1,'overlapping pedestrian surfaces '+p)
 return [kind,top-height(...p)]
}
for(const c of centers)sample(c)
function inside(x,z,p){
 let yes=false
 for(let i=0,j=p.length-1;i<p.length;j=i++){
   const [a,b]=p[i],[c,d]=p[j]
   if((z<b)!==(z<d)&&x<a+(c-a)*(z-b)/(d-b))yes=!yes
 }
 return yes
}
let checks=0
for(const [id,ring]of Object.entries(source.pads)){
 const X=ring.map(p=>p[0]),Z=ring.map(p=>p[1])
 let samples=0,concrete=0,covered=0
 for(let x=Math.min(...X)+.023;x<Math.max(...X);x+=.047)
 for(let z=Math.min(...Z)+.017;z<Math.max(...Z);z+=.047){
   if(!inside(x,z,ring))continue
   const [slot,h]=sample([x,z])
   if(slot===-6)concrete++
   if(h>=.007&&h<=.14)covered++
   samples++
 }
 assert(samples>300&&covered/samples>.99&&concrete/samples>.92,'pad coverage '+[id,covered,concrete,samples])
 checks+=samples
}
for(const p of [[-41.238,-548.535],[-68.92,-504.484]]){
 const [kind,h]=sample(p)
 assert(kind===-6&&Math.abs(h-.085)<.0002,'boarding post base '+[p,h])
}
for(const [a,b]of [[[-58.952,-540.362],[-59.334,-538.356]],
 [[-45.59,-537.963],[-45.759,-535.825]],[[-45.759,-535.825],[-43.798,-534.61]],
 [[-49.204,-522.165],[-46.91,-523.499]]]){
 const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2]
 let hits=0
 for(let j=0;j<36;j++){
   const angle=j*Math.PI/18,p=[mid[0]+.075*Math.cos(angle),mid[1]+.075*Math.sin(angle)]
   const [kind,h]=sample(p)
   if(kind===-32&&h>=.007&&h<.018)hits++
 }
 assert(hits>=8,'missing tapered asphalt tie '+mid)
}
console.log({walkTriangles:centers.length,padSamples:checks,lowestConcrete:low,highestWalk:high,capFaces:capped})
