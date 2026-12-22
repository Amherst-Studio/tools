// Run from project root. --source checks the registered source before the
// packaged asset exists. Default mode also checks the generated resource.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {junctionRoofBytes} from './far.mjs'
import {whitneyPoles,whitneySolids} from '../whitney/supports.mjs'
import {junctionPoles,junctionSolids} from './supports.mjs'
import {height} from '../../graded-height.mjs'
import {readWayside} from '../../read-wayside.mjs'

const sha=b=>createHash('sha256').update(b).digest('hex')
const bytes=junctionRoofBytes(),hash=sha(bytes)
assert.equal(hash,'be4727dbd50039160aee8deb67a2d1491557bc086cc8a3a606bb0bec875596e9')
if(!process.argv.includes('--source'))assert(bytes.equals(readFileSync('Unity/Assets/Resources/JunctionRoof.bytes')))
assert.equal(bytes.readInt32LE(),0,'No building address declarations')
assert.equal(sha(readFileSync('Unity/Assets/Resources/Wayside.bytes')),'0b0943a8f861b97d0b0d3b960a17e35405f8d4b6dcd7b45b87dfad43ee24388c')
const wayside=readWayside()
const stations=[]
for(let d=0;d<=1584;d+=d<504?6:d<1296?12:36)stations.push(d)
function pair(p,c){
 const o=c*144+72,d=Math.abs(p-o),j=stations.findIndex(v=>v>d)
 return p>=o?[o+stations[j-1],o+stations[j]]:[o-stations[j],o-stations[j-1]]
}
// Horizon.cs uses a slightly lowered multiresolution surface. Test every
// potential observer cell, including half a cell of fractional offset.
function drop(x,z,i,j){
 const [a,b]=pair(x,i),[q,r]=pair(z,j)
 const t=(x-a)/(b-a),s=(z-q)/(r-q)
 const h=t+s<=1?height(a,q)*(1-t-s)+height(b,q)*t+height(a,r)*s:
 height(b,r)*(t+s-1)+height(b,q)*(1-s)+height(a,r)*(1-t)
 return height(x,z)-(h-.54)
}
const packs=new Map(),counts={}
let offset=4
for(const [key,n]of [['3,7',940],['4,7',5342],['3,10',4840],['3,11',2044]]){
 const cell=bytes.readInt32LE(offset)+','+bytes.readInt32LE(offset+4)
 const size=bytes.readInt32LE(offset+8)
 assert.equal(cell,key)
 assert.equal(size,72*n)
 offset+=12
 counts[key]=n
 packs.set(key,[bytes.subarray(offset,offset+size/2),bytes.subarray(offset+size/2,offset+size)])
 offset+=size
}
assert.equal(offset,bytes.length)
for(const [key,m]of [['4,7',whitneyPoles()],['3,10',junctionPoles('3,10')]]){
 for(const [idx,data]of [m.pos,m.col].entries()){
  const near=Buffer.from(Float32Array.from(data).buffer),far=packs.get(key)[idx]
  assert.equal(far.length-near.length,64*36)
  assert(far.subarray(0,near.length).equals(near),'Pole position, tag or wire mismatch')
 }
}
let maxDrop=0,trials=0
const posts=[...whitneySolids(),...junctionSolids('3,10'),...[10278,10279,14315,14314,14312,14313].map(i=>wayside.points.get(i))]
for(const [x,z]of posts){
 const i=Math.floor(x/144),j=Math.floor(z/144),y=height(x,z)
 const low=[]
 for(const [k,[p]]of packs){
  let foot=0
  for(let b=0;b<p.length;b+=12)if(Math.abs(p.readFloatLE(b+4)-y+1.105)<.0002&&Math.hypot(x-p.readFloatLE(b),z-p.readFloatLE(b+8))<.167)foot++
  if(foot)low.push([k,foot])
 }
 assert.deepEqual(low,[[i+','+j,24]])
 for(let a=-9;a<=9;a++)for(let b=-9;b<=9;b++)if(Math.max(Math.abs(a),Math.abs(b))>3){
  const v=drop(x,z,i+a,j+b)
  assert(v<1.105)
  maxDrop=Math.max(maxDrop,v)
  trials++
 }
}
console.log({sha256:hash,bytes:bytes.length,faces:counts,posts:posts.length,maxDrop,trials})
