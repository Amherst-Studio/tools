// Run at project root. --baseline checks original cell. --packed requires the
// new mesh and collisions in the actual cell. --assets= selects a staged pack.
import assert from 'node:assert/strict'
import {openSync,readSync,readFileSync as read,closeSync,existsSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {resolve} from 'node:path'
import {junctionPoles,junctionSolids} from './supports.mjs'
import survey from './support-evidence.json' with {type:'json'}
import {height} from '../../graded-height.mjs'
import {readWayside} from '../../read-wayside.mjs'

const key='3,10',root=resolve(process.argv.find(a=>a.startsWith('--assets='))?.slice(9)||'Unity/Assets')
const packed=process.argv.includes('--packed'),baseline=process.argv.includes('--baseline')
assert(!packed||!baseline,'Choose --packed or --baseline')
const cell=resolve(root,'StreamingAssets/Amherst')+'/'
const scale=144,x0=3*scale,z0=10*scale
const rows=junctionSolids(key),m=junctionPoles(key)
assert.deepEqual(survey.poles.map(p=>p.id),[14299,14300,14301,14323,14315])
assert.deepEqual(rows,survey.poles.slice(0,4).map(({xz})=>[...xz,.26,.26,0,[]]))
assert.deepEqual(survey.spans.map(s=>s.samples),[51,94])
assert(survey.spans.every(s=>s.rms<.09))
assert.equal(survey.poles[1].possibleHead[0],3)
assert.equal(survey.crossing.samples,27)
assert.equal(junctionPoles('3,11').pos.length,0)
assert.equal(junctionSolids('3,11').length,0)
const bytes=a=>Buffer.from(Float32Array.from(a).buffer),xyz=bytes(m.pos),rgb=bytes(m.col)
assert.equal(xyz.length,4776*36)
assert.equal(xyz.length,rgb.length)
assert(m.col.every(v=>v>0&&v<1))
const seats=rows.map(()=>0),heads=[0,0]
let clearance=Infinity
for(let k=0;k<xyz.length;k+=36){
 const v=Array.from({length:9},(_,j)=>xyz.readFloatLE(k+4*j))
 const [x,y,z,a,b,c,d,e,f]=v
 const len=Math.hypot((a-x)*(e-y)-(d-x)*(b-y),(b-y)*(f-z)-(e-y)*(c-z),(c-z)*(d-x)-(f-z)*(a-x))
 assert(len>1e-5,'Degenerate triangle')
 if(k<16*7*36&&k%(7*36)!==6*36){
   const [X,Z]=rows[0]
   const dot=((b-y)*(f-z)-(c-z)*(e-y))*(x-X)+((a-x)*(e-y)-(b-y)*(d-x))*(z-Z)
   assert(dot>0,'Inward timber')
 }
 for(let n=0;n<9;n+=3){
   const x=v[n],z=v[n+2],rise=v[n+1]-height(x,z)
   assert(x>x0&&x<x0+scale&&z>z0&&z<z0+scale)
   for(const [i,[a,b]]of rows.entries()){
     if(Math.hypot(x-a,z-b)<.16&&rise<-.08)seats[i]++
   }
   for(const [i,[u,w,id]]of [[.046,1.844,1],[-2.06,-.24,3]].entries()){
     const [a,b]=rows[id]
     if(Math.hypot(x-a-u,z-b-w)<.24&&Math.abs(v[n+1]-height(a,b)-7.847)<.23)heads[i]++
   }
   if(rows.every(([a,b])=>Math.hypot(x-a,z-b)>.4))clearance=Math.min(clearance,rise)
 }
}
assert(seats.every(n=>n>=16),'Review pole ground contacts')
assert(heads.every(n=>n>75),'Review light locations')
assert(clearance>4.7,'Review wire clearance')
const wayside=resolve(root,'Resources/Wayside.bytes')
const {points,spans}=readWayside(existsSync(wayside)?wayside:undefined)
assert.deepEqual(points.get(14315).slice(0,2).map(v=>+v.toFixed(3)),survey.poles[4].xz)
assert(spans.some(([a,b])=>a===14314&&b===14315))
for(const [a,b]of rows)for(const [x,z]of points.values())assert(Math.hypot(x-a,z-b)>2,'Duplicate Wayside support')
const pixels=[]
if(packed||baseline){
 const [at,n,size]=JSON.parse(read(cell+'index.bin'))[key]
 const b=Buffer.alloc(n),fd=openSync(cell+'world.bin','r')
 try{assert.equal(readSync(fd,b,0,n,at),n)}finally{closeSync(fd)}
 const chunk=inflateSync(b),j=4+chunk.readUInt32LE(),meta=JSON.parse(chunk.subarray(4,j))
 assert.equal(chunk.length,size)
 const mask=chunk.subarray(j,j+288*288*4),raw=chunk.subarray(j+mask.length)
 assert.equal(raw.length%72,0)
 const pos=raw.subarray(0,raw.length/2),off=pos.indexOf(xyz)
 if(packed){
   assert(off>=0&&off%36===0&&off===pos.lastIndexOf(xyz),'Missing or duplicate support mesh')
   assert(raw.subarray(raw.length/2+off,raw.length/2+off+rgb.length).equals(rgb))
 }else assert.equal(off,-1,'Already integrated')
 for(const row of rows){
   const [a,b]=row
   assert.deepEqual(meta[1].filter(([x,z])=>Math.hypot(x-a,z-b)<.5),packed?[row]:[])
   if(baseline)for(let q=0;q<pos.length;q+=12){
      if(Math.hypot(pos.readFloatLE(q)-a,pos.readFloatLE(q+8)-b)<.6)
         assert(pos.readFloatLE(q+4)-height(a,b)<4,'Existing high geometry near pole')
   }
   const id=(Math.floor((b-z0)*2)*288+Math.floor((a-x0)*2))*4
   pixels.push([...mask.subarray(id,id+4)])
   assert(!(mask[id+1]===86&&mask[id+2]===101),'Support on road mask')
 }
}
console.log({packed,baseline,triangles:xyz.length/36,bytes:xyz.length*2,solids:rows.length,clearance,seats,heads,pixels})
