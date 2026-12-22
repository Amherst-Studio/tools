import assert from 'node:assert/strict'
import {Model} from '../../src/models.js'
import {schoolFrame,wildProps} from '../../scripts/school-sites.mjs'
import {height} from '../../scripts/graded-height.mjs'
import pad from './pad.json' with {type:'json'}
import {readFileSync,openSync,readSync,closeSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
const packed=process.argv.includes('--packed'),live=packed||process.argv.includes('--live')
const {buildTables,picnic,tableSolids}=await import('./tables.mjs')
const f=schoolFrame('wild'),rows=tableSolids(f)
assert.equal(rows.length,5)
const base='Unity/Assets/StreamingAssets/Amherst/'
const [at,n]=JSON.parse(readFileSync(base+'index.bin'))['0,2'],fd=openSync(base+'world.bin','r'),bytes=Buffer.alloc(n)
readSync(fd,bytes,0,n,at);closeSync(fd)
const bin=inflateSync(bytes),meta=JSON.parse(bin.subarray(4,4+bin.readUInt32LE()))
function checkSolids(footprints){
 for(const row of rows)assert.deepEqual(footprints.filter(([x,z])=>Math.hypot(row[0]-x,row[1]-z)<.001),[row])
}
if(live)checkSolids(wildProps.get('0,2'))
if(packed){
 checkSolids(meta[1])
 const page=readFileSync('Unity/Assets/Resources/Places.bytes'),first=page.subarray(4,4+page.readUInt32LE())
 const m=new Model();buildTables(m,f)
 const xyz=Buffer.from(Float32Array.from(m.pos).buffer),rgb=Buffer.from(Float32Array.from(m.col).buffer)
 const a=first.indexOf(xyz)
 assert(a>=0&&a%36===0&&first.lastIndexOf(xyz)===a)
 assert(first.subarray(a+first.length/2,a+first.length/2+rgb.length).equals(rgb))
}
const trees=meta[0].filter(q=>q[0]>=6&&q[0]<=18).map(q=>[q[1],q[3]])
trees.push(f.world(...pad.tree.after),f.world(-73,-2))
let padGap=99,treeGap=99,tableGap=99,feet=0,tris=0,short=99,tall=0
for(const [i,row] of rows.entries()){
 const [x,z,w,d,a]=row
 assert(x>=0&&x<144&&z>=288&&z<432)
 const c=Math.cos(a),s=Math.sin(a)
 const gap=([X,Z])=>Math.max(Math.abs((X-x)*c+(Z-z)*s)-w/2,Math.abs((Z-z)*c-(X-x)*s)-d/2)
 for(const p of trees)treeGap=Math.min(treeGap,gap(p))
 for(let j=0;j<pad.ring.length;j++){
   const p=pad.ring[j],q=pad.ring[(j+1)%pad.ring.length]
   for(let k=0;k<=100;k++)padGap=Math.min(padGap,gap(f.world(...p.map((v,i)=>v+(q[i]-v)*k/100))))
 }
 for(const [X,Z] of rows.slice(i+1))tableGap=Math.min(tableGap,Math.hypot(X-x,Z-z)-Math.hypot(w,d))
 const m=new Model(),[rep]=buildTables(m,f,[picnic[i]])
 assert(m.pos.every(Number.isFinite)&&m.col.every(Number.isFinite)&&m.col.length===m.pos.length)
 const v=Float32Array.from(m.pos)
 tris+=v.length/9
 for(let k=0;k<v.length;k+=3){assert(gap([v[k],v[k+2]])<.00003);assert(f.local(v[k],v[k+2])[0]< -69)}
 const keys=new Set()
 for(let k=0;k<v.length;k+=9){
  const key=[k,k+3,k+6].map(o=>v.subarray(o,o+3).join(',')).sort().join('|')
  assert(!keys.has(key));keys.add(key)
  const [x,y,z,u,h,w,p,r,q]=v.subarray(k,k+9)
  assert(Math.hypot((h-y)*(q-z)-(w-z)*(r-y),(w-z)*(p-x)-(u-x)*(q-z),(u-x)*(r-y)-(h-y)*(p-x))>1e-9)
 }
 for(const [X,y,Z] of rep.feet){
   feet++;assert(Math.abs(y-height(X,Z))<.00001)
   short=Math.min(short,rep.sit-y);tall=Math.max(tall,rep.sit-y)
   let hit=false
   for(let j=0;j<v.length;j+=3)if(Math.hypot(v[j]-X,v[j+2]-Z)<.01&&v[j+1]<height(v[j],v[j+2]))hit=true
   assert(hit,'Floating sled')
 }
}
console.log({tris,feet,short,tall,tableGap,treeGap,padGap})
assert(footSafe()&&tris<11000&&treeGap>.9&&tableGap>.8&&padGap>.8)
function footSafe(){return feet===40&&short>.38&&tall<.52}
