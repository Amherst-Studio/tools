// Serialized, whole-page guard for the school driveway in 0,1 and 0,2.
// Verify the current fitted drive and its apron, then pass only the frozen
// pre-fit colors to the legacy Wildwood and street validation passes.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {openSync,readSync,closeSync,readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {createCanvas} from '@napi-rs/canvas'
import {random} from '../../../src/geo.js'
import {texture} from '../../../src/scenery.js'
import {applySchoolSurface} from '../../school-sites.mjs'
import {gardensAt} from '../../house-sites.mjs'
import {ground} from '../../schoolpath-plan.mjs'
import {finish} from '../../pavement-finish.mjs'
import {width} from '../../widths.mjs'
import mill from '../../../Unity/Assets/Resources/MillSurvey.json' with {type:'json'}
import {applyApron} from './apron.mjs'
const sha=b=>createHash('sha256').update(b).digest('hex')
const file='.source-versions/schoolyard-release-01/Unity/Assets/StreamingAssets/Amherst/'
const controls={
 '0,1':[
   'e5125f1dc3dc89262c7af01ae1507fd0f9cd020954c64d173dcba1b870629594',
   'bc04b48f30b3c482330e56fe80455a64660774ecfb6d046b4fbf91f9cccf4309',
   'bc04b48f30b3c482330e56fe80455a64660774ecfb6d046b4fbf91f9cccf4309',
   21,0,21,[77,281,81,287]],
 '0,2':[
   'eb2db6e7f6588b1f1e0760085303af14194ef04fba5ea7c36b10236ef9ff205f',
   'd7228c5153f8809d3f38033da14748d9c3dd6f7b0584dcd18f2f4661f80aa945',
   '257be76a958a0e54db3a481877a15755847f04554e358238a5f7d3f1ec9d0000',
   736,372,1019,[70,0,111,98]]
}
function historical(key){
 const [offset,n,rawSize]=JSON.parse(readFileSync(file+'index.bin'))[key]
 const buf=Buffer.alloc(n),fd=openSync(file+'world.bin')
 try{assert.equal(readSync(fd,buf,0,n,offset),n)}finally{closeSync(fd)}
 const chunk=inflateSync(buf),at=4+chunk.readUInt32LE()
 assert.equal(chunk.length,rawSize)
 return chunk.subarray(at,at+288*288*4)
}
function fitted(key,j,source,geo){
 const cell=geo.cell(0,j),prior=globalThis.document
 let canvas,ctx
 try{
  globalThis.document={createElement:()=>createCanvas(32,32)}
  ;[canvas,ctx]=texture(cell,geo,0,j*144,random(j*32133),288,true,width,mill)
 }finally{
  if(prior===undefined)delete globalThis.document
  else globalThis.document=prior
 }
 const pixels=Buffer.from(ctx.getImageData(0,0,288,288).data)
 canvas.width=canvas.height=1
 for(let k=3;k<pixels.length;k+=4)pixels[k]=source[k]
 finish(cell,pixels)
 applySchoolSurface(key,0,j,pixels)
 gardensAt(key,0,j,pixels)
 ground(key,pixels)
 return pixels
}
// The final bend follows the recovered travel lane. Reverse the exact
// 30 revised samples on a copy and retain the original pass-four controls.
// Every new asphalt value must be the unmodified road with its wear tint.
function checkBend(before,road,packed){
 assert.equal(sha(packed),'22cd9f19db529a2b3a37e2e2eb3680aec7b4bed046a41b3861f82f38fb886234')
 const prior=Buffer.from(packed)
 // [first x, first y, horizontal length] in zero-based page samples.
 const west=[[75,78,1],[76,79,1],[76,80,1],[77,81,1],[78,82,1],[78,83,2],
   [79,84,1],[79,85,2],[80,86,1],[80,87,2],[81,88,2],[81,89,2],
   [82,90,2],[82,91,2],[83,92,1],[83,93,2]]
 const east=Array.from({length:6},(_,j)=>[89,49+j,1])
 let revised=0
 for(const [x,y,n] of [...west,...east])for(let i=x;i<x+n;i++){
   const k=4*(i+288*y)
   assert(packed[k]>=79&&packed[k]<=89&&packed[k+1]===86&&packed[k+2]===101)
   assert.equal(packed.readUInt32LE(k),road.readUInt32LE(k),'masked road wear')
   prior.set([111,139,67],k)
   revised++
 }
 assert.equal(revised,30)
 let overlay=0,total=0
 for(let k=0;k<packed.length;k+=4){
  if(before.readUInt32LE(k)!==packed.readUInt32LE(k))total++
  if(road.readUInt32LE(k)!==packed.readUInt32LE(k))overlay++
 }
 assert.deepEqual([overlay,total],[342,1013])
 return prior
}
export function checkRampRaster(key,source,actual,geo){
 const [oldHash,roadHash,fittedHash,roadCount,apronCount,total,bounds]=controls[key]
 const j=Number(key.slice(2)),before=historical(key)
 assert.equal(sha(before),oldHash,'Schoolyard control page '+key)
 const road=fitted(key,j,source,geo),predicted=Buffer.from(road)
 assert.equal(sha(road),roadHash,'808 shoulder and lane wear '+key)
 applyApron(key,predicted)
 assert(actual.equals(predicted),'packed school crossing RGB mismatch '+key)
 const packed=key==='0,2'?checkBend(before,road,actual):actual
 assert.equal(sha(packed),fittedHash,'fitted apron rules '+key)
 let base=0,overlay=0,n=0,x0=288,z0=288,x1=-1,z1=-1
 for(let k=0;k<packed.length;k+=4){
  assert(source[k+3]===packed[k+3]&&source[k+3]===before[k+3],'NOAA changed '+key)
  if(before.readUInt32LE(k)!==road.readUInt32LE(k))base++
  if(road.readUInt32LE(k)!==packed.readUInt32LE(k))overlay++
  if(before.readUInt32LE(k)===packed.readUInt32LE(k))continue
  const x=k/4%288,z=Math.floor(k/1152)
  x0=Math.min(x0,x);z0=Math.min(z0,z);x1=Math.max(x1,x);z1=Math.max(z1,z)
  n++
 }
 assert.deepEqual([base,overlay,n,[x0,z0,x1,z1]],[roadCount,apronCount,total,bounds],key)
 return before
}

// Pair the restored 0,1/0,2 colors with their own historical road widths
// and centerline. Change only 808, only for the old pavement radius test.
// All current geometry and all tests of current placements keep the live map.
export function schoolyardLines(key,lines,map){
 if(!(key in controls))return lines
 const live=map.roads.filter(r=>r[1]>=0)[808]
 const old=JSON.parse(readFileSync(file+'routes.bin')).roads[808]
 const profile=JSON.parse(readFileSync(file+'../../Resources/RoadRules.json')).profile[808]
 assert.deepEqual(live,['',0,[44.1,285.6,42.65,292.4,41.041,307.587,40.2,322.9,45.4,335.9,38.2,380.6]])
 assert.deepEqual(old,['',0,[44.1,285.6,43.2,292.4,43,307.9,42.7,322.9,45.4,335.9,38.2,380.6]])
 assert.deepEqual(profile,[0,1,0,[9.144,9.144,9.144,7.7,6,5.7]])
 const path=old[2],pt=k=>({x:path[k],z:path[k+1]})
 const ids=lines.filter(l=>l.path===live[2]).map(l=>l.k)
 assert.deepEqual(ids,key==='0,1'?[2,4,6,8]:[2,4,6,8,10])
 return lines.map(l=>l.path===live[2]?{...l,a:pt(l.k-2),b:pt(l.k),path,schoolyardWidth:profile[3]}:l)
}
