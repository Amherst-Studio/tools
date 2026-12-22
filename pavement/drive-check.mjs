// Run at the project root. Optionally pass --report path/to/result.json.
// Derive the expected footprint from the survey rings, independently of
// protectWalk's triangle rasterizer. Inspect the assets the player consumes.
import assert from 'node:assert/strict'
import {readFileSync as read,writeFileSync} from 'node:fs'
import {inflateRawSync} from 'node:zlib'
import {loopSites,driveGap} from '../../scripts/loop-sites.mjs'
import {homeAt} from '../../scripts/house-sites.mjs'

const args=process.argv.slice(2)
assert(!args.length||(args.length===2&&args[0]==='--report'&&args[1].endsWith('.json')),
       'Usage: node scripts/pavement/drive-check.mjs [--report output.json]')
const assets='Unity/Assets/Resources/'
const walks=read('Unity/Assets/StreamingAssets/Amherst/walks.bin')
const margins=read(assets+'CurbMargins.bytes')
const side=290,span=288,pages=new Map(),runs=new Map(),cache=new Map()
assert.equal(walks.toString('ascii',0,4),'WKS1')
assert.equal(margins.toString('ascii',0,4),'VGE1')
const key=(buf,i)=>buf.readInt16LE(i)+','+buf.readInt16LE(i+2)
const end=8+12*walks.readUInt32LE(4)
let next=end
for(let i=8;i<end;i+=12){
 const id=key(walks,i),at=walks.readUInt32LE(i+4),size=walks.readUInt32LE(i+8)
 assert(at===next&&size&&!pages.has(id),'invalid walk page '+id)
 pages.set(id,walks.subarray(at,at+size))
 next+=size
}
assert.equal(next,walks.length)
for(let i=4;i<margins.length;){
 const id=key(margins,i),finish=i+8+margins.readUInt32LE(i+4)
 assert(!runs.has(id)&&pages.has(id)&&finish<=margins.length&&finish>i+8,'invalid margin page '+id)
 runs.set(id,margins.subarray(i+8,finish))
 i=finish
}

// Decode only touched pages. RG must match the original curb bake exactly.
function page(id){
 if(cache.has(id))return cache.get(id)
 assert(pages.has(id)&&runs.has(id),'missing driveway page '+id)
 const bytes=inflateRawSync(pages.get(id)),packed=runs.get(id)
 assert.equal(bytes.length,side*side*4)
 const rg=Buffer.alloc(side*side*2)
 for(let i=0,prior=0;i<packed.length;){
  const start=packed.readUInt32LE(i),n=packed.readUInt16LE(i+4)
  i+=6
  assert(start>=prior&&n&&start+n<=side*side&&i+n*2<=packed.length,'bad run '+id)
  packed.copy(rg,start*2,i,i+n*2)
  prior=start+n
  i+=n*2
 }
 for(let k=0;k<side*side;k++)
  if(rg.readUInt16LE(k*2)!==bytes.readUInt16LE(k*4))assert.fail('stale curb channels '+id+' at '+k)
 cache.set(id,bytes)
 return bytes
}
let seamChecks=0
function protect(i,j,label){
 const x=Math.floor(i/span),z=Math.floor(j/span),a=i-x*span,b=j-z*span
 const at=(dx,dz)=>page([x+dx,z+dz].join()).readUInt32LE(4*((1+b-span*dz)*side+1+a-span*dx))
 const value=at(0,0)
 // Roadside.cs checks this bit after jitter. A public walk in BA must
 // never hide a missing private driveway bit.
 if(!(value&256))assert.fail('unprotected '+label+' at '+[(i+.5)/2,(j+.5)/2])
 for(let dx=a===0?-1:0;dx<=(a===span-1?1:0);dx++)
 for(let dz=b===0?-1:0;dz<=(b===span-1?1:0);dz++)if(dx||dz){
  assert.equal(at(dx,dz),value,'border mismatch '+[i,j])
  seamChecks++
 }
}
function survey(sites,count){
 const footprint=new Set(),interior=new Set(),lots=[]
 assert.equal(sites.length,count)
 assert.equal(new Set(sites.map(s=>s.id)).size,count)
 for(const s of sites){
  const [l,t,r,b]=s.bounds
  let samples=0
  for(let i=Math.floor(2*l)-2;i<2*r+2;i++)
  for(let j=Math.floor(2*t)-2;j<2*b+2;j++){
   const gap=driveGap(s,(i+.5)/2,(j+.5)/2)
   if(gap>=.74)continue
   protect(i,j,'drive '+s.id)
   const id=i+','+j
   footprint.add(id)
   if(gap<0){samples++;interior.add(id)}
  }
  assert(samples>0,'empty drive '+s.id)
  lots.push({id:s.id,samples})
 }
 return {sites:lots.length,interior:interior.size,buffered:footprint.size,lots,footprint}
}
const loop=survey([...loopSites.values()].map(h=>h.drive.surface),9)
const others=[...homeAt.values()].filter(h=>h.drive?.surveyed&&h.drive.surface.shared===undefined)
const other=survey(others.map(h=>h.drive.surface),65)
assert(loop.interior>=5617&&loop.buffered>=7673&&other.interior>=35981&&other.buffered>=49883,
       'drive survey coverage shrank')
assert(seamChecks>0,'no cross-page coverage checked')

// Confirm clipped triangles themselves, not just ring centers. Every vertex
// and centroid must lie on a protected texel of a Cherry Lane drive.
const mesh=read(assets+'Cherry.bytes'),start=4+8*mesh.readUInt32LE(0)
assert.equal(mesh.readUInt32LE(0),9)
const half=(mesh.length-start)/2
assert.equal(half%36,0)
let triangles=0,samples=0
function point(x,z){
 const i=Math.floor(x*2),j=Math.floor(z*2)
 assert(loop.footprint.has(i+','+j),'mesh outside the survey buffer '+[x,z])
 protect(i,j,'Cherry asphalt')
 samples++
}
for(let p=start;p<start+half;p+=36){
 if(mesh.readFloatLE(p+half)!==-2)continue
 triangles++
 let x=0,z=0
 for(let k=p;k<p+36;k+=12){
  const a=mesh.readFloatLE(k),b=mesh.readFloatLE(k+8)
  point(a,b);x+=a;z+=b
 }
 point(x/3,z/3)
}
assert(triangles>=1668&&samples===4*triangles,'missing asphalt triangles')

// Check only the drive buffer. Some trees deliberately adjoin public paths.
const p=JSON.parse(read(assets+'LoopPlants.json'))
const crowns=[...p.crowns,...p.orchard],roots=p.lots.trees.map(t=>t.slice(1,3)),beds=p.plantings.map(t=>[t[1],t[3]])
assert(crowns.length>=221&&roots.length>=5&&beds.length>=144,'missing planting data')
for(const [x,z] of [...crowns,...roots,...beds]){
 assert(Number.isFinite(x)&&Number.isFinite(z))
 assert(!loop.footprint.has([Math.floor(2*x),Math.floor(2*z)].join()),'drive covers a planting '+[x,z])
}
const summary=({sites,interior,buffered,lots})=>({sites,interior,buffered,lots})
const result={pages:pages.size,checkedPages:cache.size,seamChecks,loop:summary(loop),other:summary(other),
 asphalt:{triangles,samples},crowns:crowns.length,roots:roots.length,plantings:beds.length}
if(args.length)writeFileSync(args[1],JSON.stringify(result,null,2)+'\n')
console.log('Protected loop and neighboring drives',loop.sites,other.sites,'interior texels',loop.interior,other.interior,
 'including buffer',loop.buffered,other.buffered,'Cherry asphalt samples',samples,'pages checked',cache.size,
 'border checks',seamChecks,'clear planting sites',crowns.length+roots.length+beds.length)
