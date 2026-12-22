// Run from root after Cherry and LoopPackets. No network input.
import {Model} from '../../../src/models.js'
import {porch} from './porch.mjs'
import {garageDetail} from './garage.mjs'
import {trellis} from './trellis.mjs'
import {garden,meadow} from './garden.mjs'
import {siding} from './siding.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
const root=process.env.HEARTH_RESOURCES||'Unity/Assets/Resources'
const read=f=>readFileSync(join(root,f))
const out=[Buffer.from('HRT1')]
function section(name,data){
  assert(Buffer.isBuffer(data)&&data.length)
  const n=Buffer.alloc(4)
  n.writeUInt32LE(data.length)
  out.push(n,data)
  console.log(name,data.length,createHash('sha256').update(data).digest('hex'))
}
function surface(name,...parts){
  const m=new Model()
  for(const part of parts){
    const n=m.pos.length
    part(m)
    assert(m.pos.length>n&&m.pos.length===m.col.length&&m.pos.length%9===0)
    console.log(part.name,(m.pos.length-n)/9,'faces')
  }
  const xyz=Float32Array.from(m.pos),rgb=Float32Array.from(m.col)
  assert(xyz.every(Number.isFinite)&&rgb.every(Number.isFinite))
  for(let k=0;k<xyz.length;k+=3){
    assert(Math.abs(xyz[k]-662)<18&&Math.abs(xyz[k+2]+1016)<13&&Math.abs(xyz[k+1]+12.367)<6)
  }
  section(name,Buffer.concat([Buffer.from(xyz.buffer),Buffer.from(rgb.buffer)]))
}
section('wall',siding(read('Cherry.bytes'),read('LoopPackets.bytes')))
surface('wood',porch,garageDetail,trellis)
surface('plant',garden)
section('turf',meadow(root))
const data=Buffer.concat(out)
if(process.argv.includes('--check'))assert(data.equals(read('Hearth.bytes')),'Rebuild Hearth after source changes')
else writeFileSync(join(root,'Hearth.bytes'),data)
console.log('HRT1',data.length,createHash('sha256').update(data).digest('hex'))
