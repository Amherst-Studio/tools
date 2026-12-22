import gardens from './school-gardens.mjs'
import {westShrubs} from './wildwood/shrubs.mjs'
import {schoolFrame} from './school-sites.mjs'
import fronts from '../src/pleasant-fronts.json' with {type:'json'}
import valley from '../src/valley-green.json' with {type:'json'}
import quad from '../src/quad-ground.json' with {type:'json'}
import * as fs from 'node:fs'
import {inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
const read=file=>fs.readFileSync('Unity/Assets/StreamingAssets/Amherst/'+file+'.bin')
const index=JSON.parse(read('index')),kit=read('kit'),source=read('world')
const {roads,nodes,stops}=JSON.parse(read('routes'))
assert.equal(read('heights').length,1101*780*2)
let models=0,offset=0,houses=0
while(offset<kit.length){
  let n=kit.readUInt32LE(offset);assert(n>0&&n%72===0)
  offset+=4+n;models++
}
assert.equal(offset,kit.length)
offset=0
const heights=new Map(fronts.trees.map(([,x,z,h])=>[[x,z].join(),h]))
const quadTrees=new Map(quad.crowns.map(([,x,z,h])=>[[x,z].join(),Math.max(5,Math.min(h*.92,24.6))]))
assert.equal(quadTrees.size,quad.crowns.length)
const valleyTrees=new Map(valley.trees.map(([fid,x,z,h])=>[[x,z].join(),{fid,h}]))
// Only the six authored Wildwood vehicles carry a ninth field for color.
// Validate each complete pose once, in its own tile. No generic exemption.
const finishes=new Map()
for(const [tile,cars] of gardens)for(const car of cars)
  if(car[0]>=44&&car[0]<50&&car.length===9){
    assert(Number.isInteger(car[8])&&car[8]>=0&&car[8]<12)
    finishes.set(JSON.stringify(car),tile)
  }
assert.equal(finishes.size,6)
// Three surveyed Wildwood shrubs, each with three authored sprays.
// Pin every ten-field transform and reject moved, missing or repeated rows.
const westSprays=new Set(westShrubs(schoolFrame('wild')).map(row=>JSON.stringify(row)))
assert.equal(westSprays.size,9)
let planted=0,valleyPlanted=0,townPlanted=0
const treeWells={'-3,8':1,'-3,9':1,'-3,10':5,'-3,11':5}
for(const [id,[start,count,length]] of Object.entries(index)){
  assert.equal(start,offset);offset+=count
  const tile=inflateSync(source.subarray(start,start+count))
  assert.equal(tile.length,length,id)
  const end=4+tile.readUInt32LE(0)
  assert.equal((length-end-288*288*4)%72,0,id)
  const [instances,boxes,signs,ids]=JSON.parse(tile.subarray(4,end))
  assert(ids.every(i=>Number.isInteger(i)&&roads[i]),id)
  // Nine fields on a tree denote its crown height. Ten identify the trees
  // specifically retained within dedicated grates on paved sidewalks.
  const well=i=>i.length===10&&i[8]===0&&i[9]===1&&i[0]>=6&&i[0]<24&&
     [Math.floor(i[1]/144),Math.floor(i[3]/144)].join()===id&&
     i[1]>=-415&&i[1]<=-310&&i[3]>=1250&&i[3]<1710&&i.slice(5,8).every(v=>v>=.4&&v<=1.2)
  assert.equal(instances.filter(well).length,treeWells[id]??0,id)
  if(id==='-3,11')assert(instances.some(i=>well(i)&&i[1]===-378.48&&i[3]===1584.27),'missing Main Street grate')
  const measured=i=>id==='-3,11'&&i.length===9&&i[0]>=6&&i[0]<24&&i[8]>10&&i[8]<25
  assert.equal(instances.filter(measured).length,id==='-3,11'?16:0,id)
  const surveyed=i=>i.length===9&&i[0]>=6&&i[0]<24&&i[8]>4&&i[8]<38&&
       [Math.floor(i[1]/144),Math.floor(i[3]/144)].join()===id&&heights.get([i[1],i[3]].join())===i[8]
  const neighborhood=i=>i.length===9&&i[0]>=6&&i[0]<24&&i[8]>=3.9&&i[8]<38&&
       [Math.floor(i[1]/144),Math.floor(i[3]/144)].join()===id&&valleyTrees.get([i[1],i[3]].join())?.h===i[8]
  const campus=i=>i.length===9&&i[0]>=6&&i[0]<21&&[Math.floor(i[1]/144),Math.floor(i[3]/144)].join()===id&&
      quadTrees.get([i[1],i[3]].join())===i[8]
  // Authored shrub heights use the crown channel but must not be
  // counted as surveyed trees. Bound them to the Jones Library lot.
  const amity=i=>id==='-4,10'&&i.length===9&&i[0]>=6&&i[0]<=10&&
    i[1]>-505&&i[1]<-467&&i[3]>1502&&i[3]<1564&&i[6]===.09&&
    i[5]>.07&&i[5]<.8&&i[7]===i[5]*.93&&i[8]>=.5&&i[8]<10
  if(id==='-4,10'){
    const garden=instances.filter(amity)
    assert.equal(garden.length,86)
    assert.equal(new Set(garden.map(i=>[i[1],i[3]].join())).size,86)
  }
  // USGS 2015 crown peak in the 3528 court. Reserve only this one
  // measured placement, separate from the East Pleasant street survey.
  const courtPine=i=>id==='1,-4'&&i.length===9&&i[0]===22&&i[1]===176.85&&
    Math.abs(i[2]-14.0145)<.00001&&i[3]===-442.17&&i[4]===.44&&
    i[5]===.985&&i[6]===1&&i[7]===.985&&i[8]===13.55
  if(id==='1,-4')assert.equal(instances.filter(courtPine).length,1,'3528 pine')
  const painted=i=>{
    if(i.length!==9||i[0]<44||i[0]>=50)return false
    const key=JSON.stringify(i)
    return finishes.get(key)===id&&finishes.delete(key)
  }
  assert(instances.every(i=>(i.length===8||painted(i)||measured(i)||well(i)||surveyed(i)||neighborhood(i)||campus(i)||amity(i)||courtPine(i)||
    (id==='0,2'&&i.length===10&&westSprays.delete(JSON.stringify(i))))&&Number.isInteger(i[0])&&i[0]>=0&&i[0]<models&&i.every(Number.isFinite)),id)
  for(const i of instances.filter(campus))assert(quadTrees.delete([i[1],i[3]].join()))
  for(const i of instances.filter(surveyed)){assert(heights.delete([i[1],i[3]].join()));planted++}
  for(const i of instances.filter(neighborhood)){
    const key=[i[1],i[3]].join()
    if(valleyTrees.get(key)?.fid>0)townPlanted++
    assert(valleyTrees.delete(key),key)
    valleyPlanted++
  }
  assert(signs.every(i=>typeof i[0]==='string'),id)
  houses+=boxes.length
}
assert.equal(finishes.size,0,'Wildwood car placements')
assert.equal(westSprays.size,0,'Wildwood shrub placements')
assert.equal(planted,243,'East Pleasant crown coverage')
// Sheerman near town building 3707. Two inferred peaks cleared the
// revised roof and lawn. One replacement survives the curb filter.
assert.equal(valleyPlanted,232-2+1,'Four Streets crown coverage')
assert(valley.trees.some(([id,x,z,h])=>!id&&x===325.23&&z===-1303.12&&h===7.38))
assert(!valleyTrees.has('325.23,-1303.12'),'missing replacement crown')
assert(valleyTrees.has('317.37,-1303.68'),'keep entrance clear')
assert(!valley.trees.some(([,x,z])=>x===325.8&&z===-1307.4),'keep revised roof clear')
assert.equal(quadTrees.size,0,'Missing quad crowns')
assert.equal(townPlanted,144,'Four Streets municipal tree positions')
assert.equal(offset,source.length)
const seen=new Set([stops[0][6]])
for(const i of seen)for(const v of nodes[i].slice(2))seen.add(v)
for(const p of stops){
 assert(seen.has(p[6])&&seen.has(p[7]),p[3])
 assert(nodes[p[6]].slice(2).includes(p[7]),p[3])
}
console.log('Validated',Object.keys(index).length,'cells,',houses,'footprints,',models,'models,',roads.length,'roads,',seen.size,'nodes,',stops.length,'driveable destinations')
// A complete native install must also have the local art layers.
const resource=id=>fs.readFileSync('Unity/Assets/Resources/'+id+'.bytes')
const checkRange=(data,start,length)=>{
  assert(length>0&&length%72===0&&start+length<=data.length)
  const f=new Float32Array(data.buffer,data.byteOffset+start,length/4)
  for(let i=0;i<f.length;i++)if(!Number.isFinite(f[i]))assert.fail('Non-finite mesh component '+i)
}
for(const [name,count] of [['Traveler',9],['Places',4]]){
 const b=resource(name)
 let at=0
 for(let j=0;j<count;j++){
  const length=b.readUInt32LE(at);at+=4
  checkRange(b,at,length);at+=length
 }
 assert.equal(at,b.length)
}
const loop=resource('Cherry'),count=loop.readUInt32LE(0)
assert.equal(count,9)
const start=4+count*8
checkRange(loop,start,loop.length-start)
assert(Array.from({length:count},(_,i)=>[loop.readFloatLE(4+i*8),loop.readFloatLE(8+i*8)]).some(([x,z])=>x===662&&z===-1016))
console.log('Validated Cherry Lane, the nine-part traveler, three school sites and Puffer’s Pond')
const grid=read('survey')
assert.equal(grid.length,5500*3900*2)
const {terrain}=await import('./terrain.mjs')
assert(grid.equals(fs.readFileSync('native/data/survey.bin')))
for(const [x,z,expected] of [[660,-1045,80.33],[712,-1060,76.38],[-177,-2886,70.78]]){
 assert(Math.abs(terrain(x,z)+95-expected)<.06,'3DEP sample')
}
const cherry=roads.filter(r=>r[0]==='Cherry Lane')
assert.deepEqual(cherry.map(r=>r[2].length/2).sort((a,b)=>b-a),[126,16])
const records=JSON.parse(fs.readFileSync('src/map.json')).roads.filter(r=>r[1]>=0)
// Check the delivered node coordinates directly against the raw extract
// and the explicit registration ledger. Every untouched ordinate and
// every way ID, name and topology must still match exactly.
const schoolDrive=JSON.parse(fs.readFileSync("src/wildwood-drive-registration.json"))
const wildwood=JSON.parse(fs.readFileSync('src/wildwood-registration.json'))
const adjustment=JSON.parse(fs.readFileSync('src/cherry-registration.json'))
const schoolWay=JSON.parse(fs.readFileSync('src/chestnut-registration.json'))
const pondWays=JSON.parse(fs.readFileSync('src/pine-registration.json'))
const pleasant=JSON.parse(fs.readFileSync('src/pleasant-registration.json'))
const northGap=JSON.parse(fs.readFileSync("src/grantwood-registration.json"))
const registered=new Map([[schoolWay.road,schoolWay.extra],...pondWays.map(t=>[t.id,t.extra])])
const added=new Set()
for(const q of [schoolWay,...pondWays,pleasant,northGap,wildwood,schoolDrive])for(const p of q.steps){
 const k=p.slice(0,2).join()
 if(added.has(k)){
    assert.deepEqual(adjustment.steps.find(a=>a.slice(0,2).join()===k),p)
    continue
 }
 added.add(k)
 adjustment.steps.push(p)
}
const shifts=new Map(adjustment.steps.map(([x,z,a,b])=>[x+','+z,[a,b]]))
const original=new Map(adjustment.steps.map(([x,z,a,b])=>[a+','+b,[x,z]]))
assert.equal(shifts.size,original.size)
assert.equal(shifts.size,adjustment.steps.length)
const undo=([x,z])=>original.get(x+','+z)??[x,z]
const pointList=(p,fn)=>p.flatMap((v,i)=>i%2?[]:fn([v,p[i+1]]))
assert.equal(roads.length,records.length)
for(let id=0;id<records.length;id++){
 const [name,type,path]=roads[id]
 const p=[]
 let at=0
 for(let j=0;j<records[id][2].length/2;j++){
    p.push(path[at++],path[at++])
    if(registered.has(id))for(const point of registered.get(id)[j]||[]){
       assert.deepEqual(path.slice(at,at+2),point)
       const anchor=nodes.find(([x,z])=>x===point[0]&&z===point[1])
       assert.equal(anchor?.length,4,'interpolated bend vertex should have two neighbors')
       at+=2
    }
 }
 assert.equal(at,path.length)
 assert.deepEqual([name,type,pointList(p,undo)],records[id])
 assert.deepEqual(pointList(records[id][2],a=>shifts.get(a.join())??a),p)
}
console.log('Registered',shifts.size,'map positions with the original source order and connectivity')
console.log('Verified USGS field, full vertical scale and all native centerlines against the source map')

// Check actual graph connectivity, including the divided portion and the closed loop.
const degrees=new Map(nodes.map(n=>[n.slice(0,2).join(),n.length-2]))
const checkNodes=new Set(cherry.flatMap(([,t,p])=>p.flatMap((v,i)=>i%2?[]:[v+','+p[i+1]])))
assert.deepEqual([...checkNodes].filter(k=>degrees.get(k)!==2).map(k=>[undo(k.split(',').map(Number)).join(),degrees.get(k)]),[
 ['11,-1629',4],['145.8,-1491.8',3],['152.6,-1437.4',3],['267,-1419.1',3],['542.9,-1142.6',3],['649.7,-1088.3',3]
])
if(fs.existsSync('.cache/roads.json')){
 const ways=JSON.parse(fs.readFileSync('.cache/roads.json')).elements.filter(w=>w.type==='way'&&w.tags?.highway)
 const roots=ways.filter(w=>w.tags.name==='Cherry Lane')
 const ids=new Set(roots.flatMap(w=>w.nodes))
 const names=ways.filter(w=>w.nodes.some(n=>ids.has(n))).map(w=>w.tags.name).sort()
 const neighbors=roads.filter(([,t,p])=>p.some((v,i)=>!(i%2)&&checkNodes.has(v+','+p[i+1]))).map(r=>r[0]).sort()
 assert.deepEqual(names,neighbors)
 const metric=w=>w.geometry.flatMap(p=>[Math.round((p.lon+72.515)*823500)/10,Math.round((42.39-p.lat)*1110900)/10])
 assert.deepEqual(roots.map(metric),cherry.map(r=>pointList(r[2],undo)))
 console.log('Verified all raw Cherry Lane nodes and adjacent named roads against OSM',neighbors.join(', '))
}
const coverIndex=JSON.parse(fs.readFileSync('native/data/cover.json'))
const coverSource=fs.readFileSync('native/data/cover.bin')
assert.equal(resource('Horizon').length,2616*1800*4)
for(const [x,z,code] of [[680,-1075,9],[674,-1032,2],[660,-1045,2],[-158,-2893,9],[130,214,2],[136,230,5],[-2690,3490,2]]){
 const i=Math.floor(x/144),j=Math.floor(z/144),key=i+','+j
 const [o,n]=index[key],t=inflateSync(source.subarray(o,o+n)),start=4+t.readUInt32LE()
 const [a,b]=coverIndex[key],cover=inflateSync(coverSource.subarray(a,a+b))
 const u=x-i*144,v=z-j*144
 assert.equal(cover[v*144+u],code)
 for(let r=0;r<2;r++)for(let s=0;s<2;s++)assert.equal(t[start+4*((v*2+r)*288+u*2+s)+3],code)
}
console.log('Checked 1 m cover classes at seven road, school, woodland and yard positions plus the distant terrain texture')
