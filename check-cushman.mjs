// Exercise the actual player/stage tile format, including geometry,
// materials, physical obstacles and the source of each historical point.
import {strict as assert} from 'node:assert'
import {inflateSync} from 'node:zlib'
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import streets from './streetscape.mjs'
import {furniture,spans,install} from './cushman-streets.mjs'
import {poles} from './north-utilities.mjs'
import records from '../src/cushman-infra.json' with {type:'json'}
import {curbGap} from './house-sites.mjs'
import {onPaving} from './gable-gardens.mjs'
const player=process.argv.includes('--player')
const dir=(player?'Amherst.app/Contents/Resources/Data/':'Unity/Assets/')+'StreamingAssets/Amherst/'
const w=read(dir+'world.bin'),idx=JSON.parse(read(dir+'index.bin'))
const before=new Map([...streets].map(([k,b])=>[k,b.mesh.pos.length]))
install()
const source=new Map(records.map(row=>[row[0],row]))
const types={},roads={},cells=new Map(),ids=new Set()
let closest=Infinity,triangles=0
for(const row of furniture){
 const [id,type,x,z,,road]=row
 assert.deepEqual(row.slice(0,4),source.get(id))
 assert(!ids.has(id));ids.add(id)
 const k=[Math.floor(x/144),Math.floor(z/144)].join()
 if(!cells.has(k))cells.set(k,[])
 cells.get(k).push(row)
 types[type]=(types[type]||0)+1
 roads[road]=(roads[road]||0)+1
 closest=Math.min(closest,curbGap(x,z))
 assert(!onPaving(x,z,.65),id+' on paving')
}
assert(closest>=1.12)
for(const [a,b]of spans)assert(ids.has(a)&&ids.has(b)&&a!==b)
for(const [k,fixtures] of cells){
 const [a,b]=idx[k],data=inflateSync(w.subarray(a,a+b)),end=4+data.readUInt32LE()
 const [,boxes]=JSON.parse(data.subarray(4,end))
 for(const [,kind,x,z,angle]of fixtures){
   const found=boxes.filter(row=>row[0]===x&&row[1]===z)
   const width=kind==='LIGHT'?.575:.338
   assert.deepEqual(found,[[x,z,width,width,angle,[]]])
 }
 const m=streets.get(k).mesh,from=before.get(k)||0
 const start=end+288*288*4,half=(data.length-start)/2
 const positions=Buffer.from(Float32Array.from(m.pos.slice(from)).buffer)
 const colors=Buffer.from(Float32Array.from(m.col.slice(from)).buffer)
 const j=data.subarray(start,start+half).indexOf(positions)
 assert(j>=0&&j%36===0&&positions.length>0,'geometry '+k)
 assert(data.subarray(start+half+j,start+half+j+colors.length).equals(colors),'materials '+k)
 triangles+=positions.length/36
}
const stats={fixtures:ids.size,types,spans:spans.length,tiles:cells.size,triangles,minPoleCentreGap:+closest.toFixed(3),streets:Object.keys(roads).length}
console.log(stats)
assert(!ids.has(4003)&&!ids.has(3995),'East Pleasant double pole')
// The fitted centerline leaves room for the independent west-side post.
assert(ids.has(5298)&&!ids.has(5291)&&!ids.has(5297))
for(const id of [5291,5297]){
 const [,,x,z]=source.get(id)
 assert.equal(poles.filter(([a,b])=>a===x&&b===z).length,1)
 assert(curbGap(x,z)>1.12,'North utility in road '+id)
}
assert.equal(stats.fixtures,310);assert.equal(stats.spans,125)
write('output/entries-study/fixtures-'+(player?'player':'bake')+'.json',JSON.stringify({stats,roads,furniture,spans},null,2)+'\n')
