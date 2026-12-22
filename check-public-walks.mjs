// Compare packed sidewalk pages against the old independently encoded curb
// field. Also check shared edges, the native travel lanes, the town plowing
// records and both ladder markings using the paint packet the game renders.
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {pages} from './read-public-walks.mjs'
import {width} from './widths.mjs'
import map from './map-native.mjs'
import town from '../src/town-records.json' with {type:'json'}
import signs from '../src/library-crossings.json' with {type:'json'}
const root=process.argv[2]||'Unity/Assets/StreamingAssets/Amherst'
const {tiles,sample}=pages(root)
const old=read('Unity/Assets/Resources/CurbMargins.bytes')
let raised=0,covered=0
const n=290,count=n*n
const keys=new Set()
for(let i=4;i<old.length;){
 const k=[old.readInt16LE(i),old.readInt16LE(i+2)].join(',')
 const tile=tiles.get(k)
 keys.add(k);assert(tile)
 const end=i+8+old.readUInt32LE(i+4);i+=8
 const prev=Buffer.alloc(n*n*2)
 while(i<end){
    const pos=old.readUInt32LE(i),size=2*old.readUInt16LE(i+4);i+=6
    old.copy(prev,pos*2,i,i+size);i+=size
 }
 for(let j=0;j<count;j++)assert.equal(prev.readUInt16LE(j*2),tile.readUInt16LE(j*4))
 raised++
}
const empty=Buffer.alloc(count*4)
let bitumen=0,concrete=0,shared=0,missingRaised=0
for(const [key,tile]of tiles){
 const [cx,cz]=key.split(',').map(Number)
 let inside=0
 for(let j=1;j<n-1;j++)for(let i=1;i<n-1;i++){
    const k=(j*n+i)*4
    if(!keys.has(key)&&tile.readUInt16LE(k)!==0)missingRaised++
    if(tile[k+2]>=128){bitumen++;inside++}
    if(tile[k+3]>=128){concrete++;inside++}
 }
 if(inside)covered++
 for(const dir of [1,-1]){
   const b=tiles.get([cx+dir,cz].join())??empty,c=tiles.get([cx,cz+dir].join())??empty
   for(let i=0;i<n;i++)for(let j=0;j<2;j++){
     const s=dir===1?288+j:j,t=s-288*dir
     assert.equal(tile.readUInt32LE((i*n+s)*4),b.readUInt32LE((i*n+t)*4),key+' east/west')
     assert.equal(tile.readUInt32LE((s*n+i)*4),c.readUInt32LE((t*n+i)*4),key+' north/south')
     shared+=2
   }
 }
}
assert(!missingRaised)
assert(bitumen>450000&&concrete>23000)
let samples=0,inside=0,max=0,first
for(const [name,t,p] of map.roads){
 if(t<0)continue
 const w=width(t,name,p)
 for(let j=2;j<p.length;j+=2){
   const x=p[j-2],z=p[j-1],dx=p[j]-x,dz=p[j+1]-z,d=Math.hypot(dx,dz)
   if(d<.01||Math.abs(x)>6500||z>11300||z< -6500)continue
   const a=(Array.isArray(w)?w[j/2-1]:w)*.5,b=(Array.isArray(w)?w[j/2]:w)*.5
   if(![a,b].every(Number.isFinite))throw Error('no width '+name)
   const steps=Math.ceil(d/.5)
   for(let i=0;i<steps;i++){
     let f=i/steps,cx=x+dx*f,cz=z+dz*f
     if(!tiles.has([Math.floor(cx/144),Math.floor(cz/144)].join()))continue
     for(const s of [-1,0,1]){
       const r=s*((a+(b-a)*f)-.34)
       const value=Math.max(...sample(cx-dz*r/d,cz+dx*r/d))
       samples++
       max=Math.max(max,value)
       if(value>=128){inside++;first??={name,cx,cz,i,r}}
     }
   }
 }
}
function measure(records){
 let tagged=0,length=0
 for(const [,p]of records)for(let k=2;k<p.length;k+=2){
   const x=p[k-2],z=p[k-1],dx=p[k]-x,dz=p[k+1]-z,d=Math.hypot(dx,dz),n=Math.ceil(d/.25)
   length+=d
   for(let i=0;i<n;i++){
     const f=(i+.5)/n
     if(Math.max(...sample(x+dx*f,z+dz*f))>=128)tagged+=d/n
   }
 }
 return {totalM:+length.toFixed(1),paintedM:+tagged.toFixed(1)}
}
const rules=JSON.parse(read('Unity/Assets/Resources/RoadRules.json')),paint=read(root+'/paint.bin')
const white=[]
for(let [x,z,a,len] of rules.index)if(x<=-9&&x>=-10&&z<=-16&&z>=-17)
 for(let i=a;i<a+len;i+=13)if(paint[i]===0){
   const v=Array.from({length:3},(_,j)=>[x*144-4+paint.readUInt16LE(i+1+j*4)/400,z*144-4+paint.readUInt16LE(i+3+j*4)/400])
   white.push(v)
 }
function painted(x,z){
 return white.some(tri=>{
    const q=tri.map(([a,b],i)=>{const [c,d]=tri[(i+1)%3];return (x-a)*(d-b)-(z-b)*(c-a)})
    return Math.max(...q)<=.0001||Math.min(...q)>=-.0001
 })
}
const checked=[]
for(const {road,anchor:[x,z],across:[u,v],half,width,bars,aprons,rib} of signs){
   const at=(l,h)=>[x+u*l-v*h,z+v*l+u*h]
   for(const side of [-1,1]){
     const end=aprons[side===1?1:0]
     for(let a=.34;a<end-.21;a+=.17)
       for(let b=-width*.38;b<width*.39;b+=.12)
         assert(sample(...at(side*(half+a),b))[1]>=128,'missing concrete '+road+' '+a+' '+b)
     for(let a=.1-half+.23;a<half-.35;a+=.095)
       assert(painted(...at(a,side*width/2)),'missing rail '+road)
   }
   for(let i=0;i<bars;i++)for(let a=-width*.4;a<width*.4;a+=.17)
     assert(painted(...at((2*i/(bars-1)-1)*(half-.23-rib/2),a)),'missing rung '+road)
   checked.push({road,bars})
}
const report={pages:tiles.size,raised,withPublicPaving:covered,asphaltM2:bitumen/4,concreteM2:concrete/4,shared,
  road:{samples,inside,max,first},plow:measure(town.walks),checked}
console.log(report)
assert.equal(inside,0)
mkdirSync('output/publicways-study',{recursive:true})
write('output/publicways-study/coverage.json',JSON.stringify(report,null,2)+'\n')
