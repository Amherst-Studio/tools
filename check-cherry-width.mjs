// Independently sample actual baked pavement across the corridor. The
// centerline has no divided lane at the loop, so skip adjoining-road flares.
import {readFileSync as read} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {strict as assert} from 'node:assert'
import map from './map-native.mjs'
import town from '../src/town-records.json' with {type:'json'}
import {project,roadWidth} from '../src/geo.js'
const lanes=map.roads.filter(([s])=>s==='Cherry Lane')
const sections=town.widths.filter(a=>a[1]==='CHERRY LN')
assert.equal(sections.length,3)
const nominal=sections[0][2]*.3048
for(const row of sections)assert(row[2]===24&&row[4]===2)
const path='Unity/Assets/StreamingAssets/Amherst/',directory=JSON.parse(read(path+'index.bin')),world=read(path+'world.bin'),cache=new Map()
function surface(x,z){
 const u=Math.floor(x/144),v=Math.floor(z/144),key=u+','+v
 if(!cache.has(key)){
  const [at,n]=directory[key],raw=inflateSync(world.subarray(at,at+n)),end=raw.readUInt32LE()+4
  cache.set(key,raw.subarray(end,end+288*288*4))
 }
 const k=(Math.floor((x-u*144)*2)+Math.floor((z-v*144)*2)*288)*4
 const raw=cache.get(key)
 return Math.abs(raw[k]-89)+Math.abs(raw[k+1]-86)+Math.abs(raw[k+2]-101)<39
}
const legs=[]
for(let [n,t,p] of map.roads)for(let i=2;i<p.length;i+=2){
 if(Math.min(p[i],p[i-2])>790||Math.max(p[i],p[i-2])< -40||Math.max(p[i-1],p[i+1])< -1640||Math.min(p[i-1],p[i+1])> -945)continue
 legs.push({p,i,t,a:{x:p[i-2],z:p[i-1]},b:{x:p[i],z:p[i+1]}})
}
const gaps=[],samples=[]
const cherry=legs.filter(r=>lanes.some(a=>a[2]===r.p))
for(let [name,type,p] of lanes){
 let step=1.5
 for(let j=2;j<p.length;j+=2){
  const dx=p[j]-p[j-2],dz=p[j+1]-p[j-1],l=Math.hypot(dx,dz)
  if(l===0)continue
  for(;step<l;step+=3){
   let x=p[j-2]+dx*step/l,z=p[j-1]+dz*step/l
   if(legs.some(r=>!(r.p===p&&Math.abs(r.i-j)<=6)&&project(x,z,r.a,r.b).d<roadWidth(r.t)*.5+4.7))continue
   let w=0
   for(let side of [-1,1]){
    let t=0
    while(t<6&&surface(x+side*t*dz/l,z-side*t*dx/l))t+=.025
    w+=t
   }
   samples.push(w)
  }
  step-=l
 }
}
for(let [id,name,w,pci,lanes,p] of sections){
 for(let j=0;j<p.length;j+=2){
  let nearest=Math.min(...cherry.map(r=>project(p[j],p[j+1],r.a,r.b).d))
  if(nearest>3)console.log('Over 3 m',id,p[j],p[j+1],nearest.toFixed(2))
  gaps.push(nearest)
 }
}
function stats(values){
 values.sort((a,b)=>a-b)
 return {count:values.length,p05:+values[Math.floor(values.length*.05)].toFixed(3),median:+values[values.length>>1].toFixed(3),p95:+values[Math.floor(values.length*.95)].toFixed(3),max:+values.at(-1).toFixed(3)}
}
console.log('Cherry Lane nominal paved width in meters',+nominal.toFixed(4))
const width=stats(samples)
console.log('Cross-sections measured in the 0.5 m raster',width)
console.log('Town pavement-line vertices to OSM centerline, meters',stats(gaps))
assert(width.count>180&&Math.abs(width.median-nominal)<.32&&width.p05>6.6&&width.p95<8.1)
