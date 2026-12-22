// Run from repo root. Sign the actual Daybreak property layers, independently
// of the source generators. Road, verge and adjacent home layers are separate.
// --report prints detailed per-site JSON. --root permits inspecting an archive.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,openSync,readSync,closeSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {Color} from 'three'
const {values:{root,report}}=parseArgs({options:{root:{type:'string',default:'.'},report:{type:'boolean'}}})
const read=p=>readFileSync(join(root,p)),json=p=>JSON.parse(read(p))
const dir='Unity/Assets/StreamingAssets/Amherst/'
const rows=json(dir+'index.bin'),fd=openSync(join(root,dir+'world.bin'),'r')
const homes=json('src/neighborhood-roofs.json').homes,lots=json('src/valley-lots.json')
assert.equal(homes.length,66)
assert.equal(new Set(homes.map(h=>h.record)).size,66)
const suffix=['north','gable','cushman'].flatMap(n=>json('src/'+n+'-roofs.json').homes)
const key=(x,z)=>[Math.floor(x/144),Math.floor(z/144)].join()
const origin=h=>key(h.x,h.z)
const keys=new Set(homes.map(origin)),walks=homes.map(()=>[])
for(const {walk} of Object.values(lots))for(const [[x,z],[u,v],[s,t]] of walk.triangles)
  keys.add(key((x+u+s)/3,(z+v+t)/3))
const far=read('Unity/Assets/Resources/Roofscape.bytes'),farCells=new Map()
for(let k=4+8*far.readUInt32LE();k<far.length;){
  const id=[far.readInt32LE(k),far.readInt32LE(k+4)].join(),n=far.readUInt32LE(k+8)
  k+=12
  if(keys.has(id))farCells.set(id,far.subarray(k,k+n))
  k+=n
}
function inside(x,z,ring){
  let result=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[i],[u,v]=ring[j]
    if((b>z)!==(v>z)&&x<(u-a)*(z-b)/(v-b)+a)result=!result
  }
  return result
}
const hash=(...values)=>values.reduce((h,v)=>h.update(v),createHash('sha256')).digest('hex')
// A tile packs houses in catalogue order. At the end of a row, stop at
// the first shoulder stone (Daybreak), leaf/grate (resurfaced) or tile end.
const shoulders=new Set('5f5c57 565450 605c55 655f55 776e5d 8e6234 a96e32 d3943b bd8137 916239 834532 815331 9f7138 a69646 39352f'.split(' ').map(c=>new Color('#'+c).toArray().map(Math.fround).join()))
const results=Array(homes.length)
for(const id of keys){
  const [start,n,size]=rows[id],data=Buffer.alloc(n)
  assert.equal(readSync(fd,data,0,n,start),n)
  const raw=inflateSync(data),at=4+raw.readUInt32LE(),[,boxes]=JSON.parse(raw.subarray(4,at))
  assert.equal(raw.length,size)
  const mesh=raw.subarray(at+288*288*4),pos=mesh.subarray(0,mesh.length/2),col=mesh.subarray(pos.length)
  assert.equal(mesh.length%72,0)
  const layer=farCells.get(id),clad=[]
  for(let k=0;k<pos.length;k+=36){
    const slot=col.readFloatLE(k)
    if(slot===-1){
      assert(pos.subarray(k,k+36).equals(layer.subarray(clad.length*36,clad.length*36+36)),id+' distant mismatch')
      clad.push(k)
    }
    // Private path faces can be in an adjacent cell. Attribute using
    // the surveyed path ring, never nearest house or mesh order.
    if(slot===-17){
      const x=(pos.readFloatLE(k)+pos.readFloatLE(k+12)+pos.readFloatLE(k+24))/3
      const z=(pos.readFloatLE(k+8)+pos.readFloatLE(k+20)+pos.readFloatLE(k+32))/3
      let owner
      for(let i=0;i<homes.length;i++)if(inside(x,z,lots[i].walk.ring)){
        assert.equal(owner,undefined,id+' ambiguous private path')
        owner=i
        walks[i].push(pos.subarray(k,k+36),col.subarray(k,k+36))
      }
    }
  }
  assert.equal(clad.length*72,layer?.length??0,id+' distant length')
  const sites=homes.filter(h=>origin(h)===id)
  if(!sites.length)continue
  // First facade quad begins six mm inside the front face of part 0.
  function anchor(h){
    const [l,,,b]=h.parts[0],c=Math.cos(h.yaw),s=Math.sin(h.yaw)
    const x=h.x+c*l-s*(b-.006),z=h.z+s*l+c*(b-.006)
    const hits=clad.filter(k=>Math.hypot(x-pos.readFloatLE(k),z-pos.readFloatLE(k+8))<.0003)
    assert(hits.length===2&&hits[1]===hits[0]+36,'check facade '+h.record)
    return hits[0]
  }
  const starts=sites.map(anchor),next=suffix.find(h=>origin(h)===id)
  let end=clad.at(-1)+36
  if(next)end=anchor(next)
  else while(end<col.length&&!shoulders.has([0,4,8].map(k=>col.readFloatLE(end+k)).join()))end+=36
  starts.push(end)
  for(const [j,h] of sites.entries()){
    const i=homes.indexOf(h),a=starts[j],b=starts[j+1]
    assert(b>a,h.record+' out of order')
    const solids=h.parts.map(part=>({part,angle:0}))
    if(h.annex)solids.push(h.annex)
    const collision=solids.map(({part:[l,t,r,d],angle})=>{
      const yaw=h.yaw+angle,c=Math.cos(yaw),s=Math.sin(yaw)
      const x=h.x+((l+r)*c-(t+d)*s)/2,z=h.z+((l+r)*s+(t+d)*c)/2
      const rows=boxes.filter(([u,v,w,p,y])=>Math.hypot(x-u,z-v)<.001&&Math.abs(w-r+l)+Math.abs(p-d+t)+Math.abs(y-yaw)<.001)
      assert.equal(rows.length,1,h.record+' collider')
      return rows[0]
    })
    const farStart=clad.indexOf(a)*36,body=clad.filter(k=>k>=a&&k<b),farEnd=farStart+body.length*36
    const amount=slot=>{let n=0;for(let k=a;k<b;k+=36)if(col.readFloatLE(k)===slot)n++;return n}
    const roof=body.filter(k=>(col.readFloatLE(k+8)*4)%1<.5).length
    assert(roof&&roof<body.length&&farStart>=0,h.record+' roof/wall')
    results[i]={i,record:h.record,town:h.townStructure??null,street:h.road,tile:id,driveId:lots[i].id,
      shared:lots[i].shared??null,xyz:[h.x,h.base,h.z],yaw:h.yaw,garage:h.annex?collision.at(-1):null,
      boxes:collision.length,faces:(b-a)/36,roof,wall:body.length-roof,drive:amount(-2),
      source:hash(JSON.stringify([h,lots[i]])),collision:hash(JSON.stringify(collision)),
      near:hash(pos.subarray(a,b),col.subarray(a,b)),far:hash(layer.subarray(farStart,farEnd),layer.subarray(layer.length/2+farStart,layer.length/2+farEnd))}
  }
}
closeSync(fd)
const reference=JSON.parse(readFileSync(new URL('./neighbor-fingerprints.json',import.meta.url)))
assert.equal(Object.keys(reference).length,66)
const changed=[]
for(const [i,r] of results.entries()){
  assert(walks[i].length,r.record+' missing private walk')
  assert(r.drive||r.shared!==null&&r.driveId===results[r.shared].driveId,r.record+' missing drive')
  r.walkFaces=walks[i].length/2
  r.walk=hash(...walks[i])
  if(reference[r.record]!==hash(JSON.stringify(r)))changed.push([i,r.street,r.record])
}
const totals={}
for(const k of ['boxes','faces','roof','wall','drive','walkFaces'])totals[k]=results.reduce((s,r)=>s+r[k],0)
assert.equal(totals.boxes,220)
console.log(JSON.stringify({homes:results.length,tiles:keys.size,...totals,changed,...(report&&{results})},null,2))
assert.deepEqual(changed,[],'Review changes against signed Daybreak properties before updating any record')
