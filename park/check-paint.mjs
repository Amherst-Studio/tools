// Verify the current pack against the original geometry with the isolated
// crossing substitution, then independently probe the painted surfaces.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {parkLocal,parkWorld} from '../park-asphalt.mjs'
const dir=import.meta.dirname+'/paint-fixtures'
const strokes=JSON.parse(fs.readFileSync(dir+'/village-stripes.json'))
const index=JSON.parse(fs.readFileSync('Unity/Assets/Resources/RoadRules.json')).index
const encoded=[],triangles=[]
function tile(z){
 const bytes=key=>fs.readFileSync(dir+'/'+key+z+'.bin')
 function records(b){
  assert.equal(b.length%13,0)
  return Array.from({length:b.length/13},(_,i)=>b.subarray(13*i,13*i+13).toString('hex'))
 }
 const baseline=records(bytes('original')),prev=records(bytes('stage-original')),next=records(bytes('stage-hooked'))
 const expected=baseline.slice()
 for(const q of prev){
  const j=expected.indexOf(q)
  assert(j>=0,'regional control did not reproduce original geometry')
  expected.splice(j,1)
 }
 expected.push(...next)
 let actual
 {
  const [, ,at,size]=index.find(([i,j])=>i===-1&&j===z)
  const file=fs.openSync('Unity/Assets/StreamingAssets/Amherst/paint.bin','r'),b=Buffer.alloc(size)
  try{assert.equal(fs.readSync(file,b,0,size,at),size)}finally{fs.closeSync(file)}
  actual=records(b)
  assert.deepEqual(actual.slice().sort(),expected.sort(),'unexpected tile changes at '+z)
 }
 const yellow=r=>r.filter(q=>q.startsWith('01')).sort()
 assert.deepEqual(yellow(actual),yellow(baseline),'double-yellow or auxiliary yellow changed')
 let white=0
 for(const q of actual){
  const b=Buffer.from(q,'hex')
  if(b[0])continue
  const [[x,y],[a,c],[e,f]]=[0,1,2].map(j=>[b.readUInt16LE(1+4*j)/400-148,b.readUInt16LE(3+4*j)/400+144*z-4])
  const lo=Math.min(x,a,e),hi=Math.max(x,a,e),top=Math.min(y,c,f),bottom=Math.max(y,c,f)
  triangles.push((u,v)=>u>=lo&&u<=hi&&v>=top&&v<=bottom&&
    (a-x)*(v-y)-(c-y)*(u-x)>=-1e-7&&(e-a)*(v-c)-(f-c)*(u-a)>=-1e-7&&(x-e)*(v-f)-(y-f)*(u-e)>=-1e-7)
  white++
 }
 encoded.push({z,base:baseline.length,reproduced:prev.length,next:actual.length,white,yellow:yellow(actual).length})
}
tile(-4);tile(-5)
const has=(x,z)=>triangles.some(t=>t(x,z))
let checks=0,precision=0
for(const {a,b,width} of strokes){
 const [x,z]=a,dx=b[0]-x,dz=b[1]-z,len=Math.hypot(dx,dz)
 const point=(t,w)=>[x+dx*t-dz/len*w,z+dz*t+dx/len*w]
 const n=Math.ceil(len/.04)
 for(let i=0;i<n;i++)for(const w of [-.42,0,.42]){
  const p=point((i+.5)/n,w*width)
  assert(has(...p),'missing paint at '+p)
  checks++
 }
 // Sample perpendicular to the center of each rung and bay dash. These
 // transects should not touch the rails or the adjoining broken line.
 if([.305,.29,.12].includes(width)){
  for(const side of [-1,1]){
   let meters=0
   while(meters<.5&&has(...point(.5,side*meters)))meters+=.001
   precision=Math.max(precision,Math.abs(meters-width*.5))
  }
 }
}
assert(precision<.004,'half-width error '+precision)
function count(start,end,pos,expected,width){
 const spans=[]
 let from=null
 for(let t=start;t<end;t+=.01){
  const on=has(...parkWorld(...pos(t)))
  if(on&&from===null)from=t
  if(!on&&from!==null){spans.push([from,t]);from=null}
 }
 assert.equal(from,null)
 assert.equal(spans.length,expected,JSON.stringify(spans))
 if(width)assert(spans.every(([a,b])=>Math.abs((b-a)-width)<.024),'dash length mismatch')
 return spans.map(([a,b])=>+((a+b)/2).toFixed(2))
}
const main=count(-5.32,8,u=>[u,.032*u],9)
const entrance=count(2,13.3,t=>[9.42-.11*t,t],7)
const east=[count(-38.45,-1.51,t=>[3.46-.0034*t,t],11,1.06),
 count(-38.45,-1.41,t=>[5.02-.0021*t,t],10,.91)]
const west=[count(1.1,41.25,t=>[-3.78+.011*Math.max(0,t-21),t],11,1.01),
 count(1.05,41.25,t=>[-5.32+.009*Math.max(0,t-20),t],11,.94)]
console.log(JSON.stringify({mode:'actual pack',encoded,checks,maxHalfWidthError:precision,main,entrance,east,west},null,2))
