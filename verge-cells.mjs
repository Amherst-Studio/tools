// Central atlas extent plus mapped approaches across the rest of the valley.
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

export const packetRoot='Unity/Assets/StreamingAssets/Amherst/'
export const assets='Unity/Assets/Resources/'
const index=JSON.parse(read(packetRoot+'index.bin'))
const controls=JSON.parse(read(assets+'RoadRules.json'))
const selected=new Set()
for(let j=-26;j<22;j++)for(let i=-21;i<21;i++)selected.add([i,j].join())
for(const [i,j] of controls.index)if(index[[i,j]])selected.add([i,j].join())
export const locations=[...selected]
assert(locations.every(k=>index[k]))
export const survey=process.env.AMHERST_GROUND||'.cache/verges/survey'
export function manifest(){
 const digests={}
 for(const f of [packetRoot+'world.bin',packetRoot+'index.bin',packetRoot+'walks.bin',packetRoot+'aprons.bin',
 packetRoot+'gardens.bin',packetRoot+'paint.bin',assets+'GroundMix.shader',assets+'RoadRules.json',assets+'Shoulders.bytes']){
  digests[f]=createHash('sha256').update(read(f)).digest('hex')
 }
 return JSON.stringify({pages:locations.length,pixels:256,digests},null,2)+'\n'
}
if(process.argv.includes('--survey-plan')){
 write(survey+'/cells.csv',locations.join('\n')+'\n',{flag:'wx'})
 write(survey+'/source.json',manifest(),{flag:'wx'})
 console.log('Ground survey plan',locations.length,'cells')
}
