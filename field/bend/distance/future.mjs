// 4591 measured proposal only. Never writes the live pack.
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const src=p=>import(pathToFileURL(resolve(p)))
const {Model}=await src('src/models.js')
const {sash}=await src('scripts/field/bend/sash.mjs')
const {approach4591}=await src('scripts/field/bend/entry.mjs')
const {record,home4591}=await src('scripts/field/bend/house.mjs')
const {horizon}=await src('scripts/field/stroll/stone.mjs')
for(const detail of [true,false]){
 const m=new Model(),phases=home4591(m,detail)
 sash(m,detail);phases.sash=m.pos.length/9
 approach4591(m,detail);phases.entry=m.pos.length/9
 const pos=Float32Array.from(m.pos),uv=Float32Array.from(m.col),materials={}
 let foundation=Infinity,bottom=0
 const base=Math.fround(record.base-3.30)
 for(let i=0;i<pos.length;i+=9){
   const tag=uv[i]<0?uv[i]:0;materials[tag]=(materials[tag]||0)+1
   const edge=[0,3,6].filter(k=>pos[i+k+1]===base)
   if(edge.length!==2)continue
   bottom++
   const [s,t]=edge
   for(let n=0;n<=128;n++){
     const axis=k=>pos[i+s+k]+(pos[i+t+k]-pos[i+s+k])*n/128
     for(const dx of [6,12,36])for(const dz of [6,12,36])foundation=Math.min(foundation,horizon(axis(0),axis(2),dx,dz)-base)
   }
 }
 assert.equal(materials[-30],22)
 assert(!materials[-2]&&!materials[-17]&&bottom>20&&foundation>0)
 const hash=createHash('sha256').update(Buffer.from(pos.buffer)).update(Buffer.from(uv.buffer)).digest('hex')
 console.log({packed:false,detail,phases,materials,vertices:pos.length/3,taggedGrade:base,bottom,foundation,hash})
}
