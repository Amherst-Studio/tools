// In-memory controls, no asset writes. Requires the already-fitted Unity inputs.
import fs from 'node:fs'
import zlib from 'node:zlib'
import {syncBuiltinESMExports} from 'node:module'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
const {values:{after}}=parseArgs({options:{after:{type:'string',default:'Unity/Assets'}}})
const path=join(after,'Resources')+'/'
const read=fs.readFileSync,inflate=zlib.inflateSync
const home='117100_905895',other='117144_905893'
function changeFace(buf,face,kind){
 const first=4+8*buf.readUInt32LE(),span=(buf.length-first)/2,p=first+face*36
 if(kind==='winding'){
  for(const start of [p,p+span]){
    const t=Buffer.from(buf.subarray(start,start+12))
    buf.copy(buf,start,start+12,start+24)
    t.copy(buf,start+12)
  }
 }else buf[p+(kind==='uv'?span+4:4)]^=1
}
const tests=[
 ['porch geometry',home,42869,'xyz'],
 ['main roof material',home,28999,'uv'],
 ['western bracket',home,51288,'xyz'],
 ['path',home,51391,'xyz'],
 ['porch winding',home,42869,'winding'],
 ['neighbor UV',other,0,'uv'],
 ['garage glass',home,41385,'uv'],
 ['yard pixel','yard and planting masks',0,'yard'],
 ['shrub displacement','yard and planting masks',0,'shrub'],
 ['collider','placement, colliders and deck '+home,0,'box']
]
try{
 for(const [title,expected,face,kind] of tests){
  let changed=false
  fs.readFileSync=(file,...args)=>{
   const buf=read(file,...args)
   if(file===path+'Cherry.bytes'&&['winding','xyz','uv'].includes(kind)){
    changeFace(buf,face,kind)
    changed=true
   }
   if(file===path+'LoopPlants.json'&&kind==='shrub'){
    const plants=JSON.parse(buf)
    plants.plantings[12][1]+=.01
    changed=true
    return Buffer.from(JSON.stringify(plants))
   }
   if(file===path+'YardSurface.bytes'&&kind==='yard'){buf[0]^=1;changed=true}
   return buf
  }
  zlib.inflateSync=(...args)=>{
   const data=inflate(...args)
   if(kind==='box'){
    const index=data.indexOf('[669.044,-1010.428,9.43')
    if(index!==-1){data.write('669.045',index+1);changed=true}
   }
   return data
  }
  syncBuiltinESMExports()
  await assert.rejects(import('./property-check.mjs?trial='+encodeURIComponent(title)),e=>e.code==='ERR_ASSERTION'&&e.message.includes(expected))
  assert.equal(changed,true)
  console.log('caught',title)
 }
}finally{
 fs.readFileSync=read;zlib.inflateSync=inflate;syncBuiltinESMExports()
}
