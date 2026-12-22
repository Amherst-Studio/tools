// Low-cost town silhouette. Instances reference two unit models and the
// same positions and orientations as the near buildings.
import {readFileSync,writeFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {terrain} from './terrain.mjs'
import {roofline} from './roofline.mjs'
import map from '../src/map.json' with {type:'json'}
const index=JSON.parse(readFileSync('native/data/index.bin')),source=readFileSync('native/data/world.bin')
const anchors=new Map()
for(const [key,[offset,len]] of Object.entries(index)){
 const tile=inflateSync(source.subarray(offset,offset+len))
 const [instances]=JSON.parse(tile.subarray(4,4+tile.readUInt32LE(0)))
 for(let [id,x,y,z,a] of instances)if(id>=24)anchors.set(x+','+z,[id,y,a])
}
const data=[]
for(const [x,z,w,d,a,levels,label,poly] of map.buildings){
 if(!index[Math.floor(x/144)+','+Math.floor(z/144)])continue
 const [id,h,yaw]=anchors.get(x+','+z)??[0,terrain(x,z),a]
 const pitch=poly.length?0:1
 const local=!pitch&&x>=-720&&x< -144&&z>=1152&&z<2016&&label!=='Amherst Town Hall'
 const high=local?roofline(x,z,levels).height:pitch?(id<31?3.5:6.25):3.26*Math.min(9,levels||Math.max(1,id-39))
 data.push(x,local?terrain(x,z):h,z,yaw,w,high,d,pitch)
}
writeFileSync('Unity/Assets/Resources/Skyline.bytes',Buffer.from(Float32Array.from(data).buffer))
console.log(data.length/8,'distant buildings')
