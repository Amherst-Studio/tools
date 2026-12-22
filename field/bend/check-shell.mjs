// Independent geometry checks, no scenery bake. Pass a Cherry.bytes path
// to additionally verify exact signed vertices and UVs of the near shell.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Model} from '../../../src/models.js'
import plan from '../stroll/next/plan.json' with {type:'json'}
import packet from '../stroll/next/roof/candidate.json' with {type:'json'}
import {record,world,ground,openings,stairs4591,home4591,solids4591} from './house.mjs'

const basis=plan.sites['4591'],survey=basis.survey
assert.equal(record.record,basis.record)
assert.equal(record.yaw,basis.bearing)
assert.deepEqual(record.outline,survey.STRUCTURES[4591].uv.slice(0,-1))
const [solid,left,right,lamp,...more]=solids4591()
assert(!more.length&&solid[5].length===44)
const d=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
const c=Math.cos(record.yaw),s=Math.sin(record.yaw)
const local=([x,y,z])=>[(x-record.x)*c+(z-record.z)*s,y-record.base,(z-record.z)*c-(x-record.x)*s]
const pos=([u,y,v])=>{const [x,z]=world(u,v);return [x,record.base+y,z].map(Math.fround)}
for(const [i,p] of survey.STRUCTURES[4591].xz.slice(0,-1).entries()){
 const corner=solid[5].slice(2*i,2*i+2)
 assert(d(corner,p)<.000002)
 const x=p[0]-solid[0],z=p[1]-solid[1]
 assert(Math.abs(x*c+z*s)<solid[2]/2-.0019&&Math.abs(z*c-x*s)<solid[3]/2-.0019)
}
assert.equal(solid[4],record.yaw)
assert.deepEqual(lamp.slice(0,2),survey.INFRA[4700].xz[0])
const [entry,garage,service]=openings
assert.equal(openings.filter(o=>o.type==='window').length,36)
assert(d([entry.u,entry.v],survey.SWALK_CL[6409].uv.at(-1))<.0001)
assert(d([garage.u,garage.v],basis.sill.center.uv[0])<.0001)
assert(Math.abs(record.yaw+garage.a-basis.sill.garageBearing)<1e-7)
const stairs=survey.STRUCTURES[7741].uv
const xz=([u,,v])=>[u,v]
const corners=[...stairs4591.at(-1).slice(2).reverse(),...stairs4591[0].slice(0,2).reverse()]
for(const [i,p] of corners.entries())assert(d(xz(p),stairs[i])<1e-8)
assert(Math.abs(service.v-(stairs[0][1]+stairs[1][1])/2)<.00002)
assert(Math.abs(service.y-stairs4591.at(-1)[0][1])<.000001)
let clearance=Infinity
for(const [i,row] of stairs4591.entries()){
 const y=row[0][1]
 assert(row.every(p=>p[1]===y))
 for(let j=0;j<2;j++){
   const rise=y-(i?stairs4591[i-1][0][1]:ground(...xz(row[j])))
   assert(rise>.09&&rise<.22)
   if(i)assert(d(xz(row[j]),xz(stairs4591[i-1][3-j]))<1e-8)
   assert(d(xz(row[j]),xz(row[3-j]))>.219)
 }
 const [x,z]=world((row[0][0]+row[1][0])*.5,(row[0][2]+row[1][2])*.5)
 for(const [u,v,w,h,a] of [left,right]){
   const q=Math.abs((z-v)*Math.cos(a)-(x-u)*Math.sin(a))-h/2
   clearance=Math.min(clearance,q)
 }
}
assert(clearance>.49)
function vertices(p,i){return [0,3,6].map(j=>p.slice(i*9+j,i*9+j+3))}
const surfaces=[...Object.values(packet.sections),...packet.tucks]
function check(m,detail){
 const r=home4591(m,detail)
 const p=m.pos.map(Math.fround),q=m.col.map(Math.fround)
 assert.equal(p.length,q.length)
 assert([...p,...q].every(Number.isFinite))
 const tags={},seen=new Set(),shell=[],caps=[],slate=[]
 for(let i=0;i<r.end;i++){
   const t=vertices(p,i),a=t[0],b=t[1],e=t[2]
   const key=t.map(k=>k.join()).sort().join('/')
   assert(!seen.has(key),'Duplicate shell face '+i)
   seen.add(key)
   const normal=[0,1,2].map((_,j)=>{
     const k=(j+1)%3,l=(j+2)%3
     return (b[k]-a[k])*(e[l]-a[l])-(b[l]-a[l])*(e[k]-a[k])
   })
   assert(Math.hypot(...normal)>.0000002,'Degenerate face '+i)
   const uv=vertices(q,i),id=Math.min(0,uv[0][0])
   assert([0,-1,-10,-15,-30].includes(id))
   assert(uv.every(([tag])=>id?tag===id:tag>=0))
   tags[id]=(tags[id]||0)+1
   if(id===-1){
     assert(uv.every(([,u,v])=>u>0&&u<.25&&v>.75&&v<1))
     assert(i>=r.roofEnd&&i<r.wallEnd)
     shell.push(t.map(local))
   }
   if(id===-10||id===-30){
     assert(normal[1]>1e-7)
     if(id===-30){assert(i>=r.wallEnd);caps.push(t)}
     else {assert(i<r.roofEnd);slate.push(t)}
   }
 }
 // Check signed triangle identity, orientation and the soffit behind
 // every facet. UVs must also meet at the ridge and at the stepped seam.
 let j=0
 const lines=new Map()
 for(const sheet of surfaces)for(const tri of sheet.triangles){
   const face=tri.map(i=>sheet.positions[i])
   assert.deepEqual(vertices(p,j),face.map(pos))
   if(sheet.plane!=='stack'){
     assert.equal(q[j*9],-10)
     for(const [i,f] of face.entries()){
       const key=sheet.plane+':'+pos(f).join()
       const value=vertices(q,j)[i].slice(1)
       if(lines.has(key))assert.deepEqual(value,lines.get(key))
       lines.set(key,value)
     }
     j++
     assert.deepEqual(vertices(p,j),face.reverse().map(([u,y,v])=>pos([u,y-.145,v])))
   }
   j++
 }
 for(const e of packet.edges.filter(e=>['seam','ridge'].includes(e.kind)))for(const a of [e.start,e.end]){
   const key=':'+pos(a).join(),l=lines.get(e.face+key),r=lines.get(e.other+key)
   assert(l&&r&&d(l,r)<.000001,'Discontinuous courses at '+e.face)
 }
 assert.deepEqual(caps,stairs4591.flatMap(row=>[[0,1,2],[0,2,3]].map(ii=>ii.map(i=>pos(row[i])))))
 assert.equal(slate.length,77)
 // For each cut, reject any wall projected inside the reveal, including
 // the sloped faces of clapboards and triangles that span both jambs.
 let backed=0
 for(const o of openings){
   const a=Math.cos(o.a),b=Math.sin(o.a)
   const rect=[[0,0],[1,0],[1,1],[0,1]].map(([i,j])=>pos([o.u+a*(i-.5)*o.w+b*.167,o.y+j*o.h,o.v+b*(i-.5)*o.w-a*.167]))
   if(seen.has(rect.slice(0,3).map(p=>p.join()).sort().join('/')))backed++
   for(const face of shell){
     if(!face.every(([u,,v])=>Math.abs((v-o.v)*a-(u-o.u)*b)<.025))continue
     const station=face.map(([u,,v])=>(u-o.u)*a+(v-o.v)*b),y=face.map(p=>p[1])
     assert(Math.min(...station)>=o.w/2-.0002||Math.max(...station)<=-o.w/2+.0002||
       Math.max(...y)<=o.y+.00002||Math.min(...y)>=o.y+o.h-.00002,'Cladding in '+o.wall+' at '+o.u)
   }
 }
 assert.equal(backed,openings.length)
 if(detail&&process.argv[2]){
   const raw=readFileSync(process.argv[2]),header=4+raw.readInt32LE(0)*8,half=(raw.length-header)/2
   const a=Buffer.from(Float32Array.from(p).buffer),b=Buffer.from(Float32Array.from(q).buffer)
   const at=raw.indexOf(a,header)
   assert(at>=header&&(at-header)%36===0&&at+a.length<=header+half,'No matching 4591 shell interval')
   assert(raw.subarray(at+half,at+half+b.length).equals(b),'4591 packed finish or UV mismatch')
   console.log('Packed 4591 interval',[(at-header)/36,(at-header+a.length)/36])
 }
 return {detail,faces:r.end,tags,backed,railGap:clearance}
}
console.log(check(new Model(),true),check(new Model(),false))
