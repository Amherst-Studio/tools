// Geometry-only projection of the packed private drive and path ranges.
// No captures are associated with this survey. Compare the signed Bend
// source to all retained paving and replay structure 4591 from lot.json.
import {readFileSync as read}from 'node:fs'
import {join,resolve}from 'node:path'
import {pathToFileURL}from 'node:url'
import {createHash}from 'node:crypto'
import assert from 'node:assert/strict'
const load=path=>import(pathToFileURL(resolve(path)))
const {loopApron,terrainPatch}=await load('scripts/hillside.mjs')
const {loopSites}=await load('scripts/loop-sites.mjs')
const {height}=await load('scripts/graded-height.mjs')
const {lot4591}=await load('scripts/field/bend/entry.mjs')
const {Model}=await load('src/models.js')
const sha=b=>createHash('sha256').update(b).digest('hex')
const signed=read('scripts/field/stroll/private-streetside.json')
assert.equal(sha(signed),'813e961d3988e4f8958fcdca620cc58abb92e119249486147e56f7df59c4a52d')
const old=JSON.parse(signed)
const proposed=()=>{
 const drive=new Model(),walk=new Model(),sides=new Model()
 loopApron(drive,{...loopSites.get('723.7,-1126.1').drive,surface:lot4591})
 for(const t of lot4591.walk.triangles)terrainPatch(walk,t,.036,(_,points)=>{
   for(const [x,y,z] of points){walk.pos.push(x,y,z);walk.col.push(-17,x/3.4,z/3.4)}
 })
 const path=lot4591.walk.ring,at=([x,z],lift)=>[x,height(x,z)+lift,z]
 for(const [i,a]of path.entries()){
   const b=path[(i+1)%path.length]
   sides.quad(at(a,-.039),at(a,.036),at(b,.036),at(b,-.039),'#857f77')
 }
 return [drive,walk,sides].map(m=>Buffer.concat([m.pos,m.col].map(t=>Buffer.from(Float32Array.from(t).buffer))))
}
function decode(root){
 const ch=read(join(root,'Cherry.bytes')),pk=read(join(root,'LoopPackets.bytes'))
 const base=4+ch.readInt32LE()*8,mid=base+(ch.length-base)/2
 assert.equal(pk.toString('ascii',0,4),'LCH1')
 assert.equal(pk.readInt32LE(4)*72,ch.length-base)
 assert.equal(pk.readInt32LE(8),10)
 const ranges=[],chunks=(a,b)=>Buffer.concat([base,mid].map(k=>ch.subarray(k+36*a,k+36*b)))
 let q=12
 for(let i=0;i<10;i++){
  const runs=pk.readInt32LE(q),offset=pk.readInt32LE(q+4),n=pk.readInt32LE(q+8)
  const indices={'-2':[],'-17':[]}
  for(let j=0;j<runs;j++){
    const a=pk.readInt32LE(q+4+j*8),count=pk.readInt32LE(q+8+j*8)
    for(let k=a;k<a+count;k++){
      const t=ch.readFloatLE(mid+36*k)
      if(t!==-2&&t!==-17)continue
      assert.equal(j,0,'Pavement moved outside primary parcel packet')
      indices[t].push(k)
    }
  }
  q+=4+runs*8
  if(i===9){assert.equal(indices[-2].length+indices[-17].length,0);continue}
  for(const tag of [-2,-17]){
   const hits=indices[tag],a=hits[0],b=a+hits.length
   assert(hits.length&&hits.every((t,k)=>t===a+k)&&a>=offset&&b<=offset+n)
   const [x,z]=[4,8].map(t=>+ch.readFloatLE(t+i*8).toFixed(1))
   ranges.push({packet:i,anchor:[x,z],packetFaces:[a-offset,b-offset],globalFaces:[a,b],block:chunks(a,b),slot:tag})
  }
 }
 assert.equal(q,pk.length)
 return {ranges,cherry:sha(ch),packets:sha(pk),chunks}
}
export function survey(resources,baseline='.source-versions/bend-release-01/Unity/Assets/Resources'){
 const before=decode(baseline),current=decode(resources)
 assert.equal(before.cherry,old.cherry);assert.equal(before.packets,old.packets)
 const fit=proposed()
 const stats=current.ranges.map((q,k)=>{
   const t=old.stats[k],{packet,slot,block,anchor,packetFaces,globalFaces}=q
   for(const key of ['slot','packet','anchor']){
     assert.deepEqual(q[key],t[key]);assert.deepEqual(before.ranges[k][key],t[key])
   }
   assert.equal(sha(before.ranges[k].block),t.xyzUVsha256)
   const revised=packet===8,drive=slot===-2
   if(revised)assert(block.equals(fit[drive?0:1]),'New 4591 pavement differs from town lot and retained guide')
   else assert(block.equals(before.ranges[k].block),'Non-target paving changed at packet '+packet)
   const ring=revised?(drive?lot4591.ring:lot4591.walk.ring):t.ring
   const faces=block.length/72,partitions={}
   let area=0
   for(let j=0;j<faces;j++){
     const [a,b,c]=[0,12,24].map(d=>[block.readFloatLE(36*j+d),block.readFloatLE(36*j+d+8)])
     const key=[0,1].map(d=>Math.floor((a[d]+b[d]+c[d])/216)).join(',')
     partitions[key]=(partitions[key]||0)+1
     const signed=((b[1]-a[1])*(c[0]-a[0])-(c[1]-a[1])*(b[0]-a[0]))*.5
     assert(signed>0);area+=signed
   }
   const row={packet,owner:t.owner,parcel:t.parcel,anchor,drive:t.drive,slot,walk:t.walk,ring,packetFaces,globalFaces,
     faces,area:+area.toFixed(6),partitions,xyzUVsha256:sha(block)}
   if(slot===-17&&t.cheeks){
     const [a,b]=t.cheeks
     const n=b-a,side=current.chunks(globalFaces[1],globalFaces[1]+n)
     const start=t.globalFaces[1]
     assert(side.equals(revised?fit[2]:before.chunks(start,start+n)),'Changed private walk sides')
     row.cheeks=[packetFaces[1],packetFaces[1]+n]
     row.cheeksSHA256=sha(side)
     if(t.owner==='Cherry')row.step=revised?lot4591.walk.step:loopSites.get(anchor.join(',')).drive.surface.walk.step
   }
   return row
 })
 return {version:'BFR2',basis:sha(signed),cherry:current.cherry,packets:current.packets,stats}
}
