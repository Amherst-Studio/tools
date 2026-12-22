import {cemeteryDrives,villageDrives,rotaryWidths,commonwealth,collegeWidths} from './widths.mjs'
// Read the files used by the Mac player. Compare road profiles to the
// pavement actually rasterized in world.bin, at normal cross-sections.
import {readFileSync as read} from 'node:fs'
import {inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
import map from './map-native.mjs'
import town from '../src/town-records.json' with {type:'json'}
import rules from '../Unity/Assets/Resources/RoadRules.json' with {type:'json'}
import {geography,project,roadWidth} from '../src/geo.js'
import {evidence} from './widths.mjs'
const geo=geography(map)
const path='Unity/Assets/StreamingAssets/Amherst/'
const pack=read(path+'world.bin'),index=JSON.parse(read(path+'index.bin')),cache=new Map()
const expectedCells=new Set(),observedCells=new Set()
function paved(x,z){
 const a=Math.floor(x/144),b=Math.floor(z/144),key=a+','+b
 if(!cache.has(key)){
    const [start,n]=index[key],buf=inflateSync(pack.subarray(start,start+n)),off=buf.readUInt32LE()+4
    cache.set(key,buf.subarray(off,off+288*288*4))
    if(cache.size>56)cache.delete(cache.keys().next().value)
 }
 const img=cache.get(key),k=(Math.floor((x-a*144)*2)+288*Math.floor((z-b*144)*2))*4
 return Math.abs(img[k]-89)+Math.abs(img[k+1]-86)+Math.abs(img[k+2]-101)<39
}
const sectionWidths=new Map(town.widths.map(([fid,,w])=>[fid,w*.3048]))
const targets=new Map([['Strong Street',28],['Chestnut Street',22],['Cherry Lane',24]])
const localized={565:31,2797:23,651:19,2650:60,923:60,4864:32}
const errors=[],names=new Set(),records=new Set(),measurements=new Map()
let total=0,matched=0,coverage=0
for(let [id,[name,t,p]] of map.roads.filter(r=>r[1]>=0).entries()){
 const w=rules.profile[id][3]
 if(!w)continue
 assert(w.length===p.length/2)
 if(collegeWidths.has(id)){
   // Asymmetric parking flares are checked on the final half-metre grid
   // by check-quad.py. Here check the actual ribbon used by the driver.
   assert.deepEqual(w,collegeWidths.get(id))
   assert(w.every(v=>v>3.2&&v<9))
   assert.equal(rules.profile[id][0],id===2191?1:0)
   continue
 }else if(id===808||id===809){
   // MassDOT 606229 sheet 12. These are not PCI inventory sections.
   assert.equal(t,0)
   assert.equal(rules.profile[id][0],0)
   assert.deepEqual(w,id===809?[9.144,9.144,9.144]:[9.144,9.144,8.5344,9.144,6,5.7])
   if(id===809)assert.equal(rules.profile[id][1],2)
 }else if(rotaryWidths.has(id)){
   // A kerb-to-kerb section spans several ribbons in the flared junction.
   // check-triangle verifies the full paved polygon in the final pack.
   assert.deepEqual(w,rotaryWidths.get(id))
   assert.equal(rules.profile[id][0],1)
   continue
 }else if(commonwealth.has(id)){
   assert.equal(name,'Commonwealth Avenue')
   assert.equal(rules.profile[id][1],4)
   assert.deepEqual(w,commonwealth.get(id))
   assert(w.every(m=>m>13&&m<14.6))
 }else if(villageDrives.has(id)){
   assert.equal(t,0)
   assert.deepEqual(w,villageDrives.get(id))
 }else if(cemeteryDrives.has(id)){
   assert(t===0&&w.every(v=>v===cemeteryDrives.get(id)))
   // Inspect these raster sections below too. Keep the reported
   // municipal length and record counts exclusive to measured sections.
 }else{
 const proof=evidence.find(e=>e.id===id)
 assert(proof)
 total+=proof.length;matched+=proof.supported;names.add(name)
 for(let [s,nominal,fid] of proof.matches){
    assert(Math.abs(sectionWidths.get(fid)-nominal)<.00001)
    records.add(fid)
 }
 if(targets.has(name))assert(Math.abs(w[1]-targets.get(name)*.3048)<.001)
 if(id in localized)assert(Math.abs(w[w.length>>>1]-localized[id]*.3048)<.001)
 }
 if(!measurements.has(name))measurements.set(name,[])
 let next=3
 for(let k=2;k<p.length;k+=2){
   const x=p[k-2],z=p[k-1],dx=p[k]-x,dz=p[k+1]-z,d=Math.hypot(dx,dz)
   if(!d)continue
   const u=dx/d,v=dz/d
   for(;next<d;next+=7){
     const a=x+u*next,b=z+v*next
     const nominal=w[k/2-1]+(w[k/2]-w[k/2-1])*next/d
     if(geo.local(a,b).lines.some(line=>!(line.path===p&&Math.abs(line.k-k)<=6)&&project(a,b,line.a,line.b).d<nominal/2+roadWidth(line.t)/2+1.6))continue
     if(!paved(a,b))throw Error('Gap in '+name+' at '+[a,b])
     const key=Math.floor(a/144)+','+Math.floor(b/144)
     if(Math.abs(nominal-roadWidth(t))>.9)expectedCells.add(key)
     let measured=0
     for(let sign of [1,-1]){
       let reach=0
       while(reach<nominal/2+1&&paved(a+v*reach*sign,b-u*reach*sign))reach+=.05
       measured+=reach
     }
     if(Math.abs(measured-nominal)<.8)observedCells.add(key)
     if(Math.abs(measured-nominal)>1)console.log('outlier',id,name,a,b,nominal,measured)
     errors.push(Math.abs(measured-nominal))
     measurements.get(name).push(measured)
     coverage++
   }
   next-=d
 }
}
const quantile=(xs,p)=>+xs.sort((a,b)=>a-b)[Math.floor(xs.length*p)].toFixed(3)
console.log({roads:evidence.length,streets:names.size,townRecords:records.size,km:+(total/1000).toFixed(2),kmSupported:+(matched/1000).toFixed(2),sections:coverage,medianError:quantile(errors,.5),p95Error:quantile(errors,.95),over1m:errors.filter(x=>x>1).length})
console.log('Median raster widths in meters')
for(const n of ['Cherry Lane','East Pleasant Street','Strong Street','Chestnut Street','State Street','North Pleasant Street']){
  const values=measurements.get(n)
  console.log(n,values.length,quantile(values,.5))
}
const missing=[...expectedCells].filter(k=>!observedCells.has(k))
console.log('Checked projected sections in',expectedCells.size,'tiles with major width changes, no agreement to 0.8m in',missing.length,missing.slice(0,10))
assert(missing.length===0)
assert(coverage>15000&&records.size>=700&&quantile(errors,.95)<.65)
for(let [i,r] of map.roads.filter(r=>r[1]>=0).entries()){
 if(['Chestnut Street','State Street'].includes(r[0])&&Math.abs(r[2][0])>6000)assert(!rules.profile[i][3])
}
