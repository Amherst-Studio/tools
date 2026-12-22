// Run at project root. Read-only by default. --emit creates a NEW staging
// directory. It cannot replace either source graph, even on a failed audit.
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
import {join,resolve,dirname} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const args=process.argv.slice(2),option=flag=>args[0]===flag&&args.length>1?args.splice(0,2)[1]:null
const trial=option('--trial'),emit=option('--emit'),verify=option('--verify')
assert(!args.length&&!(emit&&verify),'Use [--trial folder] [--emit NEW_FOLDER | --verify folder]')
const load=p=>import(pathToFileURL(resolve(p)).href)
const json=p=>JSON.parse(read(p))
const hash=b=>createHash('sha256').update(b).digest('hex')
const {geography}=await load('src/geo.js'),{places}=await load('src/places.js')
const {schoolStops}=await load('scripts/school-sites.mjs')
const {default:map,survey}=await load(trial?join(trial,'local.mjs'):'scripts/map-native.mjs')
const ledger=json(join(trial||'src','wildwood-drive-registration.json'))
const source='native/data/routes.bin',game='Unity/Assets/StreamingAssets/Amherst/routes.bin'
const baseline='.source-versions/schoolyard-release-01'
const frozen=(file,expected)=>{
 const b=read(join(baseline,file))
 assert.equal(hash(b),expected,'Unexpected input '+file)
 return b
}
const nodes808=[28063,28219,28380,28544,28700,28864]
const steps=[[43.2,292.4,42.65,292.4],[43,307.9,41.041,307.587],[42.7,322.9,40.2,322.9]]
assert.equal(ledger.road,808)
assert.equal(ledger.way,9058435)
assert.equal(survey.wayIds[808],ledger.way)
assert.deepEqual(ledger.tie,{index:5599,type:-1,station:3})
assert.deepEqual(ledger.steps,steps)
assert.deepEqual(ledger.fullWidthM,[9.144,9.144,8.5344,9.144,6,5.7])
assert(read('src/map.json').equals(frozen('src/map.json','30581ae9e30862dd7846dedbc49bc943337dc76c379f1fc901371a6552524e1a')),'Original OSM changed')
const raw=json('src/map.json')
assert.deepEqual(raw.roads[5599],['',-1,[42.7,322.9,47.8,330.1,52.6,332.5,57.7,333.9]])
assert.deepEqual(map.roads[5599],['',-1,[40.2,322.9,47.8,330.1,52.6,332.5,57.7,333.9]])
const target=json('scripts/field/crossing/target.json')
assert(Math.hypot(...target.centerXZ.map((v,i)=>v-steps[1][i+2]))<.0005)
assert.equal(target.lengthM,ledger.fullWidthM[2])
const geo=geography(map),targets=places(geo)
const roads=map.roads.filter(r=>r[1]>=0)
geo.largest.forEach((n,i)=>n.id=i)
const nodes=geo.largest.map(n=>[n.x,n.z,...n.edges.map(e=>e.to.id)])
const stops=targets.map(t=>[t.x,t.z,t.h,t.name,t.area,t.note,t.a.id,t.b.id])
const full=JSON.stringify({roads,nodes,stops},(_,v)=>typeof v==='number'?Math.round(v*1000)/1000:v)
const projected=JSON.stringify(schoolStops(JSON.parse(full),geo))
const summary={}
function replay(file,sha,compiled){
 const source=JSON.parse(frozen(file,sha))
 assert.deepEqual(source.roads[808],['',0,[44.1,285.6,43.2,292.4,43,307.9,42.7,322.9,45.4,335.9,38.2,380.6]])
 for(const [i,[x,z,X,Z]] of steps.entries()){
   const j=i+1,id=nodes808[j]
   assert.deepEqual(source.nodes[id],[x,z,nodes808[j-1],nodes808[j+1]])
   assert(!source.stops.some(s=>s.slice(6).includes(id)))
   source.nodes[id].splice(0,2,X,Z)
   source.roads[808][2].splice(2*j,2,X,Z)
 }
 // Compare both builders against the restricted three-pair replay before writing.
 const narrow=Buffer.from(JSON.stringify(source))
 assert(narrow.equals(Buffer.from(compiled)),'Full compile changed the map beyond the approved stations in '+file)
 if(!emit)assert(narrow.equals(read(join(verify||'.',file))),'Unexpected packed graph in '+file)
 summary[file]={before:sha,after:hash(narrow),bytes:narrow.length}
 return narrow
}
const pair=[[source,replay(source,'77a5da6f4583aaf75e99aa27d5130c33ecc1a397501d14fd4751cc0af2ffbdbb',full)],
            [game,replay(game,'b0c561f738e51e328ad86b2a391029d604d767af3650acada9d4046de8fb4bef',projected)]]
if(emit){
 mkdirSync(emit)
 for(const [path,buf]of pair){
   const file=join(emit,path)
   mkdirSync(dirname(file),{recursive:true})
   write(file,buf,{flag:'wx'})
   assert(read(file).equals(buf))
 }
}
console.log(JSON.stringify({road:808,stations:nodes808.slice(1,4),nodes:nodes.length,roads:roads.length,stops:stops.length,summary},null,2))
