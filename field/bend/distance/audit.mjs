// Read-only, from project root. Reconstruct seven authored lots (not the whole loop).
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const src=p=>import(pathToFileURL(resolve(p)))
const {Model}=await src('src/models.js')
const {landing,boards}=await src('scripts/orchard-decks.mjs')
const {houseMesh}=await src('scripts/hillside.mjs')
const {loopSites}=await src('scripts/loop-sites.mjs')
const {postBox,border,stamp}=await src('scripts/door-yard.mjs')
const {height}=await src('scripts/graded-height.mjs')
const {horizon}=await src('scripts/field/stroll/stone.mjs')
const root=process.argv[2]||'Unity/Assets/Resources',bytes=name=>readFileSync(join(root,name+'.bytes'))
const raw=bytes('Cherry'),n=raw.readInt32LE(),header=4+8*n,half=(raw.length-header)/2
const key=(a,b)=>[+a.toFixed(1),+b.toFixed(1)].join()
const keys=Array.from({length:n},(_,i)=>key(raw.readFloatLE(4+8*i),raw.readFloatLE(8+8*i)))
const map=new Map(keys.map((k,i)=>[k,{packet:i,key:k,cell:k.split(',').map(x=>Math.floor(+x/144)),kit:[],sky:[],roofs:[],shops:[]}]))
const hse=bytes('HomeSites'),hlo=bytes('HomeElevations'),sky=bytes('Skyline'),sfp=bytes('Storefronts'),models=[]
let p=8
for(let j=0;j<hlo.readInt32LE(4);j++){
 const count=hlo.readInt32LE(p);models.push(count);p+=4+60*count
}
assert.equal(p,hlo.length)
for(let j=8;j<hse.length;j+=28){
 const id=hse.readFloatLE(j),slot=id-(id<38?24:36)
 map.get(key(hse.readFloatLE(j+4),hse.readFloatLE(j+8)))?.kit.push({id,slot,faces:models[slot]})
}
for(let j=0;j<sky.length;j+=32)map.get(key(sky.readFloatLE(j),sky.readFloatLE(j+8)))?.sky.push(sky.readFloatLE(j+28))
p=8
for(let j=0;j<4;j++)p+=4+sfp.readInt32LE(p)
for(;p<sfp.length;p+=32)map.get(key(sfp.readFloatLE(p+4),sfp.readFloatLE(p+12)))?.shops.push(sfp.readFloatLE(p))
const roof=readFileSync('Unity/Assets/Amherst/Skyline.cs','utf8')
for(const [,name]of roof.matchAll(/ReadRooflines\("([^"]+)"/g)){
 const r=bytes(name)
 for(let j=4;j<4+r.readInt32LE(0)*8;j+=8)map.get(key(r.readFloatLE(j),r.readFloatLE(j+4)))?.roofs.push(name)
}
const packets=bytes('LoopPackets'),leaves=bytes('BendLeaves')
const survey=JSON.parse(readFileSync('scripts/field/stroll/private-streetside.json'))
const sha=b=>createHash('sha256').update(b).digest('hex')
assert.equal(sha(raw),survey.cherry)
assert.equal(sha(packets),survey.packets)
const C=c=>Math.round(31*(c<.0031308?12.92*c:1.055*c**(1/2.4)-.055))
const RGB={'23,14,10':1,'31,0,31':2,'0,31,0':3,'0,31,31':4,'31,31,0':5}
const slot=(r,g,b)=>r<0?[0,7,8,6,9,0,12,13,14,15,16,17,18,6,19,20,21,22,17,12,23,24,25,26,27,28,29,11,30,31,8,29,30][-r]:RGB[[r,g,b].map(C).join()]||0
const meshes=[6,12,36].flatMap(dx=>[6,12,36].map(dz=>[dx,dz]))
const round=x=>Math.round(x*10000)/10000
// Each horizon is planar up to a vertical, horizontal or NW–SE cell-edge
// crossing. Test those exact edge parameters as well as both endpoints.
function* edgeSamples(s,t){
 const fractions=new Set([0,1])
 for(const [dx,dz]of [[3,3],...meshes])for(const [x,z]of [[1/dx,0],[0,1/dz],[1/dx,1/dz]]){
   const a=x*s[0]+z*s[2],b=x*t[0]+z*t[2]
   for(let k=Math.floor(Math.min(a,b))+1;k<Math.max(a,b);k++)fractions.add((k-a)/(b-a))
 }
 for(const f of fractions)yield s.map((v,i)=>v+(t[i]-v)*f)
}
let offset=12,l=16+8*leaves.readInt32LE(8)
assert.equal(leaves.readInt32LE(4),raw.length)
for(const row of map.values()){
 const runs=packets.readInt32LE(offset),first=packets.readInt32LE(offset+4),num=packets.readInt32LE(offset+8)
 const ids=[],filtered=new Set()
 for(let j=0;j<runs;j++)for(let i=0;i<packets.readInt32LE(offset+8+j*8);i++)ids.push(packets.readInt32LE(offset+4+j*8)+i)
 let total=0
 for(let j=0;j<runs;j++)total+=packets.readInt32LE(offset+8+j*8)
 offset+=4+runs*8
 const moves=leaves.readInt32LE(l),min=moves?leaves.readUInt16LE(l+4):total
 for(let j=0;j<moves;j++)for(let i=0;i<leaves.readUInt16LE(l+6+j*8);i++)filtered.add(i+leaves.readUInt16LE(l+4+j*8))
 let moved=0
 for(let j=0;j<moves;j++)moved+=leaves.readUInt16LE(l+6+j*8)
 l+=4+8*moves
 Object.assign(row,{first,num,total,moved,min})
 if([0,2].includes(row.packet))continue
 const site=loopSites.get(row.key),deck=landing(site),m=new Model(),lots={floors:[],rails:[],stairs:[],trees:[],walls:[]}
 houseMesh(m,site,[],{postBox,border,landing:deck})
 const a=m.pos.length/9,feet=[]
 const box=m.box
 m.box=function(u,y,v,w,h,d,color){
   if(w===d&&(w===.152||w===.114)&&h>.13)feet.push(m.pos.length/9)
   return box.apply(this,arguments)
 }
 boards(m,site,deck,lots,stamp)
 const b=m.pos.length/9,end=m.col.findIndex((v,j)=>j%9===0&&v===-2)/9
 assert(end>0&&end<a&&a<b&&b<=num)
 const ranges=[[0,end],[a,b]]
 const fingerprint=createHash('sha256')
 for(const [start,stop]of ranges)for(const [data,off]of [[m.pos,header],[m.col,header+half]]){
   const orig=raw.subarray(off+(first+start)*36,off+(first+stop)*36)
   const reconstructed=Buffer.from(Float32Array.from(data.slice(start*9,stop*9)).buffer)
   assert(orig.equals(reconstructed),'Source differs from pack '+row.key+' '+start+'..'+stop+' @'+off)
   fingerprint.update(orig)
 }
 assert(min>=b,'premature leaves transfer')
 const leafOnly=new Set(filtered)
 const work=survey.stats.filter(q=>q.packet===row.packet)
 assert.equal(work.length,2)
 for(const s of work)for(const [x,y]of [s.packetFaces,s.cheeks].filter(Boolean))for(let j=x;j<y;j++){
   assert(!filtered.has(j));filtered.add(j)
 }
 const kit={},yard={},positions=[],bounds=[],minimum=site.base-3.45
 let bottom=Infinity,posts=-Infinity,contacts=0,cold=-Infinity
 const byId=[]
 for(const start of feet){
   const xy=(i,j)=>[0,4,8].map(k=>raw.readFloatLE(header+36*(first+start+i)+j*12+k))
   const ends=[]
   for(const j of [4,6,8,10]){
     const s=xy(j,0),t=xy(j,1)
     assert.equal(s[1],t[1]);assert(s[1]<xy(j,2)[1])
     for(const [x,y,z]of edgeSamples(s,t)){
       cold=Math.max(cold,y-height(x,z))
       for(const axis of meshes)posts=Math.max(posts,y-horizon(x,z,...axis))
     }
     const deltaX=t[0]-s[0],deltaZ=t[2]-s[2]
     assert(Math.abs(Math.hypot(deltaX,deltaZ)-.152)<.0002||Math.abs(Math.hypot(deltaX,deltaZ)-.114)<.0002)
     assert.deepEqual(xy(j+1,0),xy(j,2))
     assert.deepEqual(xy(j+1,2),s)
     for(const i of [0,1]){
       const off=header+half+36*(first+start+j+i)
       assert.equal(slot(...[0,4,8].map(k=>raw.readFloatLE(off+k))),0)
     }
     ends.push(s)
   }
   assert.equal(new Set(ends.map(t=>t.join())).size,4)
   byId.push(start-a)
 }
 assert(feet.length>0&&cold<-.09&&posts<1.48)
 const streams=new Map(),original=[]
 const deleted=leafOnly
 for(let j=0;j<ids.length;j++)if(!deleted.has(j)){
   const off=header+36*ids[j]+half
   const g=slot(...[0,4,8].map(dx=>raw.readFloatLE(off+dx)))
   original.push(ids[j])
   if(g===19||work.some(s=>[s.packetFaces,s.cheeks].some(x=>x&&j>=x[0]&&j<x[1])))continue
   if(!streams.has(g))streams.set(g,[])
   streams.get(g).push(original.length-1)
 }
 for(let j=0;j<ids.length;j++){
   const off=header+36*ids[j],c=off+half
   const color=[0,4,8].map(t=>raw.readFloatLE(c+t)),layer=slot(...color)
   assert(Number.isInteger(layer))
   if(layer===19)filtered.add(j)
   if(j>=end&&(j<a||j>=b)){
     if(!filtered.has(j))yard[layer]=(yard[layer]||0)+1
     continue
   }
   assert(!filtered.has(j))
   kit[layer]=(kit[layer]||0)+1
   assert(![-2,-14,-17,-28].includes(color[0]))
   const pts=[0,12,24].map(t=>[0,4,8].map(w=>raw.readFloatLE(off+t+w)))
   positions.push(...pts)
   if(j<end){
     const edge=pts.filter(q=>Math.abs(q[1]-minimum)<.0001)
     if(edge.length===2){
       const [s,t]=edge
       for(const [x,y,z]of edgeSamples(s,t)){
         for(const axis of meshes)bottom=Math.min(bottom,horizon(x,z,...axis)-y)
       }
       contacts++
     }
   }
 }
 assert.equal(Object.values(kit).reduce((x,y)=>x+y),end+b-a)
 assert.equal(Object.values(yard).reduce((x,y)=>x+y),total-filtered.size-end-b+a)
 // Replay the post-BDL1 operation on original face identities. Check
 // position+normal+UV source, material order, winding and coverage.
 const house=[...original.slice(0,end),...original.slice(a,b)]
 const rest=[...original.slice(end,a),...original.slice(b)]
 assert.equal(original.length,total-moved)
 const drawn=new Set()
 for(const [layer,list]of streams){
   let keep=0,n=0
   for(const v of list){
     const take=v<end||(v>=a&&v<b)
     const dst=take?(v<end?v:v-a+end):v-(v<a?end:end+b-a)
     const from=(take?house:rest)[dst]
     assert.equal(original[v],from)
     if(take)n++;else keep++
     assert(!drawn.has(from));drawn.add(from)
   }
   assert.equal(keep,yard[layer]||0);assert.equal(n,kit[layer]||0)
 }
 assert.equal(drawn.size,total-filtered.size)
 assert.equal(row.kit.length,1);assert.deepEqual(row.sky,[1]);assert.deepEqual(row.roofs,[]);assert.deepEqual(row.shops,[])
 assert(bottom>0&&contacts>=site.parts.length*4)
 for(let axis=0;axis<3;axis++){
   const q=positions.map(p=>p[axis]);bounds.push([round(Math.min(...q)),round(Math.max(...q))])
 }
 Object.assign(row,{drive:work.find(s=>s.slot===-2).drive,walk:work.find(s=>s.slot===-17).walk,contacts,minCover:round(bottom),maxPostGap:round(posts),maxNearPostGap:round(cold),feet:byId,bounds,materials:kit,yard,extraNearDraws:Object.keys(kit).filter(k=>k in yard).length})
 Object.assign(row,{record:site.record,deck:deck.id,end,a,b,faces:end+b-a,sha:fingerprint.digest('hex')})
}
console.log(JSON.stringify([...map.values()],null,1))
