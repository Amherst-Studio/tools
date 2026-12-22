// Decode the actual Mac payload independently of the surface baker.
import {readFileSync as read,writeFileSync} from 'node:fs'
import {inflateRawSync,inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
import town from '../src/town-records.json' with {type:'json'}
import {evidence} from './widths.mjs'
import {returns} from './cherry-corners.mjs'
import {grate} from './storm-inlet.mjs'
import {height} from './graded-height.mjs'
import {Model} from '../src/models.js'
import {homeAt} from './house-sites.mjs'
import {loopSites} from './loop-sites.mjs'
const path='Unity/Assets/StreamingAssets/Amherst/',out='output/pavement-study/'
const pack=read(path+'surface.bin'),index=JSON.parse(read(path+'index.bin')),world=read(path+'world.bin')
const details=JSON.parse(read(out+'details.json')),report=JSON.parse(read(out+'condition.json'))
const score=new Map(town.widths.map(([i,,,pci])=>[i,pci]))
const fids=new Set(evidence.flatMap(r=>r.matches.map(m=>m[2])))
const length=evidence.reduce((n,r)=>n+r.matches.reduce((sum,m)=>sum+m[3],0),0)
assert.equal(fids.size,report.matchedFields)
assert.equal(+length.toFixed(2),report.matchedMetres)
assert.equal(details.length,report.features)
assert.deepEqual([9,160,174].map(i=>score.get(i)),[76,48,47])
assert.equal(pack.subarray(0,4).toString(),'PCI2')
const tiles=new Map(),yardBytes=290**2*4,base=146**2*4
let faces=0,areas=0,meshCount=0,cells=0
for(let p=4;p<pack.length;){
 const x=pack.readInt16LE(p),z=pack.readInt16LE(p+2),key=x+','+z
 const size=pack.readUInt32LE(p+4),geo=pack.readUInt32LE(p+8),lot=pack.readUInt32LE(p+12)
 assert(index[key]&&!tiles.has(key)&&geo%24===0&&(lot===0||lot===yardBytes))
 p+=16
 assert(p+size<=pack.length)
 const data=inflateRawSync(pack.subarray(p,p+size))
 assert.equal(data.length,base+geo+lot)
 const yards=lot?data.subarray(base,base+lot):null
 if(lot)cells++
 if(geo)meshCount++
 tiles.set(key,{x,z,field:data.subarray(0,base),yards})
 p+=size
 for(let a=base+lot;a<data.length;a+=24){
    let points=[0,8,16].map(offset=>Array.from({length:4},(_,i)=>data.readUInt16LE(a+offset+2*i)))
    let [[u,v],[r,s],[l,t]]=points
    const area=(r-u)*(t-v)-(l-u)*(s-v)
    assert(area>0)
    areas+=area/(2*450**2)
    // No triangle may bridge a cell or its diagonal. Rounding 2 ordinates
    // to 1/450 m admits less than two integer ticks at the diagonal.
    for(let component of [0,1,4,2,3]){
       const values=points.map(a=>component===4?a[0]+a[1]:a[component])
       const quantum=component>1&&component<4?65535/4:1350
       let lo=Math.min(...values),hi=Math.max(...values)
       if(component<2)assert(hi<=64800)
       assert(Math.ceil((lo+1.01)/quantum)*quantum>=hi-1.01,'crosses diagonal or texture cell '+key)
    }
    faces++
 }
}
assert.equal(faces,report.triangles)
assert.equal(cells,report.yardTiles)
assert.equal(meshCount,report.meshes)
assert.equal(tiles.size,report.tiles)
const gutters={field:0,yards:0}
for(const tile of tiles.values())for(let [dx,dz]of [[1,0],[0,1],[-1,0],[0,-1]]){
 const next=tiles.get([tile.x+dx,tile.z+dz].join())
 for(const name of ['field','yards']){
   const a=tile[name],b=next?.[name]
   if(!a||b&&(dx<0||dz<0))continue
   const n=name==='field'?146:290
   for(let i=0;i<n;i++)for(let j=0;j<2;j++){
      let x=dx?(dx<0?j:n-2+j):i,z=dz?(dz<0?j:n-2+j):i
      const here=a.readUInt32LE(4*(z*n+x)),there=b?b.readUInt32LE(4*((z-dz*(n-2))*n+x-dx*(n-2))):0
      if(here!==there)assert.fail([name,tile.x,tile.z,x,z,dx,dz,here,there].join(','))
      gutters[name]++
   }
 }
}
const cache=new Map()
function road(x,z){
 const u=Math.floor(x/144),v=Math.floor(z/144),key=u+','+v
 if(!cache.has(key)){
    const [p,len]=index[key],buf=inflateSync(world.subarray(p,p+len))
    cache.set(key,buf.subarray(4+buf.readUInt32LE(),4+buf.readUInt32LE()+288*288*4))
    if(cache.size>35)cache.delete(cache.keys().next().value)
 }
 const a=cache.get(key),i=4*(Math.floor(2*(x-u*144))+288*Math.floor(2*(z-v*144)))
 return a[i]>=79&&a[i]<=89&&a[i+1]===86&&a[i+2]===101
}
let samples=0,illustratedArea=0
const origins={},rollup={},unique=new Set()
for(const e of details){
 const {x,z,length:l,width:w,a,origin,fid,pci}=e
 origins[origin]=(origins[origin]||0)+1
 if(origin==='illustrated'){
    assert(fids.has(fid))
    assert.equal(score.get(fid),pci)
    rollup[fid]=(rollup[fid]||0)+1
 }else assert(['loop estimate','aerial estimate'].includes(origin))
 assert(!unique.has([x,z].join()))
 unique.add([x,z].join())
 illustratedArea+=l*w
 const r=Math.cos(a),s=Math.sin(a)
 // Check independent interior points at half-metre intervals in addition
 // to the generator's 21 cm perimeter and interior samples.
 for(let i=-Math.floor(l);i<=Math.floor(l);i++)for(let j=-Math.floor(w);j<=Math.floor(w);j++){
    const u=x+(r*i-s*j)/2,v=z+(s*i+r*j)/2
    assert(road(u,v),[x,z,u,v].join())
    samples++
 }
}
assert(Math.abs(areas/illustratedArea-1)<.0005)
assert.equal(origins['aerial estimate'],22)
for(const [road,expected] of [[717,5],[574,17]]){
 assert.equal(details.filter(e=>e.origin==='aerial estimate'&&e.road===road).length,expected)
}
let drives=0,centres=0
for(const h of [...homeAt.values(),...loopSites.values()]){
 if(!h.drive)continue
 drives++
 for(const [x,z]of h.drive.line.map(p=>h.world(...p))){
    const u=Math.floor(x/144),v=Math.floor(z/144),a=tiles.get([u,v].join()).yards
    assert(a[4*(Math.floor((x-u*144)*2)+1+(Math.floor((z-v*144)*2)+1)*290)]>248)
    centres++
 }
}
const {signs,streetSurvey}=JSON.parse(read('Unity/Assets/Resources/RoadRules.json'))
let blades=0,edgeSamples=0
for(const corner of returns){
    const [x,z]=corner.node
    for(let i=2;i<=30;i++){
       assert(road(...corner.curve(i/32,-.49)),corner.node+' gap on the return')
       assert(!road(...corner.curve(i/32,.63)),corner.node+' asphalt under grass')
       edgeSamples+=2
    }
    if(corner.side<0)continue
    // The Emily junction has a wider mouth. Test its survey anchor
    // separately instead of accepting an arbitrary post on the corner.
    const mouth=corner.main===717&&corner.branch===995
    const near=signs.filter(p=>Math.hypot(p[0]-x,p[1]-z)<(mouth?15:14))
    assert.equal(near.length,1,'One name post per junction '+corner.node)
    const names=corner.branch===965?['Cherry Lane','Weaver Circle']:mouth?['Cherry Lane','Emily Lane']:['Emily Lane','Sheerman Lane']
    assert.deepEqual(near[0].slice(-2).sort(),names)
    if(mouth){
       const survey=streetSurvey.fits[signs.indexOf(near[0])-streetSurvey.baseCount]
       assert.deepEqual(survey,[6286,x,z])
       assert(Math.hypot(near[0][0]-542.777,near[0][1]+1130.746)<=1.75)
    }
    for(const [a,b]of near){
       assert(!road(a,b))
       assert(Math.min(...corner.path.map(([u,v])=>Math.hypot(a-u,b-v)))>1.3)
       blades++
    }
}
assert.equal(blades,3)
const m=new Model()
for(const [x,z,a] of [[552,-1141,.51],[146,-1511,1.6],[451,-1245,1.3]]){
   grate(m,x,z,a)
   for(let k=0;k<m.pos.length;k+=3){
      const [u,v,w]=m.pos.slice(k,k+3),delta=v-height(u,w)
      assert(delta<.01701&&delta>-.064,'inlet outside grade')
   }
}
const result={edgeSamples,blades,tiles:tiles.size,cells,faces,origins,samples,gutters,drives,centres,
   cherry:[9,160,174].map(fid=>({fid,pci:score.get(fid),illustrations:rollup[fid]}))}
writeFileSync(out+'validation.json',JSON.stringify(result,null,2)+'\n')
console.log(result)
