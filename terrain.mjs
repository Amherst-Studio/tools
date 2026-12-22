// Match WorldData.Height. Straight bilinear interpolation of USGS samples.
// A constant local origin keeps transforms small without flattening hills.
import {readFileSync} from 'node:fs'
import {clamp,mix} from '../src/geo.js'
const bytes=readFileSync('native/data/survey.bin')
const w=5500,rows=3900
if(bytes.length!==w*rows*2)throw Error('Unexpected 3DEP grid size')
const q=new Int16Array(bytes.buffer,bytes.byteOffset,w*rows)
export function terrain(x,z){
 const u=clamp((x+10800)/6,0,w-1.01),v=clamp((z+9300)/6,0,rows-1.01)
 const i=Math.floor(u)+Math.floor(v)*w
 return mix(mix(q[i],q[i+1],u%1),mix(q[i+w],q[i+w+1],u%1),v%1)*.05-95
}
// Align first-floor slabs to their public entrance rather than the center
// of a large school on sloped ground.
export function schoolBase(x,z){
 const approach=x===156.4&&z===299.5?[154.2,251.5]:x===369&&z===598.5?[362.4,684.8]:x===176.4&&z===1023.6?[174,1098.9]:null
 return approach?terrain(...approach)+.19:terrain(x,z)+1.12
}
