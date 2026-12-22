import fs from 'node:fs'
import assert from 'node:assert/strict'
import {deflateRawSync,inflateSync,inflateRawSync} from 'node:zlib'
import {mix,inside} from '../../src/geo.js'
import site from '../../src/entrance-574.json' with {type:'json'}
import {accessRepairs} from './access-repairs.mjs'
const dir='Unity/Assets/StreamingAssets/Amherst/'
const read=name=>fs.readFileSync(dir+name+'.bin')
const index=JSON.parse(read('index')),pack=read('surface'),world=fs.openSync(dir+'world.bin','r')
const before=new Map()
for(let i=4;i<pack.length;){
 const x=pack.readInt16LE(i),z=pack.readInt16LE(i+2),n=pack.readUInt32LE(i+4),m=pack.readUInt32LE(i+8)
 i+=16
 if(z===-4&&[-1,0].includes(x)){
   const f=inflateRawSync(pack.subarray(i,i+n))
   before.set([x,z].join(),{field:f.subarray(0,f.length-m),mesh:f.subarray(f.length-m),n})
 }
 i+=n
}
const marks=new Map(),scores=new Map(),events=[],source=fs.readFileSync('scripts/asphalt.mjs','utf8')
const data=source.slice(source.indexOf('const cache=new Map()'),source.indexOf('// Spring 2025'))
assert(data.includes('function paved')&&data.includes('function split')&&data.includes('function stamp')&&!/writeFile|execSync|fetch\(|import\s|mkdir/.test(data))
const stamp=Function('assert','mix','inflateSync','world','index','marks','scores','events','let skipped=0;'+data+'\nreturn stamp')(assert,mix,inflateSync,{subarray:(a,b)=>{
 const buf=Buffer.alloc(b-a)
 assert.equal(fs.readSync(world,buf,0,b-a,a),b-a)
 return buf
}},index,marks,scores,events)
try{accessRepairs(stamp)}finally{fs.closeSync(world)}
const live=process.argv.includes('--live')
assert.equal(events.length,17)
let checks=0
const lane=[...site.northEdge,...site.southTravelEdge.slice().reverse()].flat()
for(const {x,z,a,length,width} of events){
 for(let i=0;i<=60;i++)for(let j=0;j<=18;j++){
  const u=x+Math.cos(a)*(i/60-.5)*length-Math.sin(a)*(j/18-.5)*width
  const v=z+Math.sin(a)*(i/60-.5)*length+Math.cos(a)*(j/18-.5)*width
  assert(inside(u,v,lane)&&!inside(u,v,site.yellowStrip.flat())&&!inside(u,v,site.parkingStrip.flat()))
  checks++
 }
}
let error=0,triangles=0,delta=0
assert.deepEqual([...marks.keys()].sort(),['-1,-4','0,-4'])
for(const [key,list] of marks){
 const {field,mesh,n}=before.get(key)
 const b=Buffer.from(list)
 if(live)assert.deepEqual(b,mesh)
 const after=deflateRawSync(Buffer.concat([field,b]),{level:6})
 const extra=after.length-deflateRawSync(field,{level:6}).length
 let area=0
 for(let i=0;i<b.length;i+=24){
   const pts=[0,8,16].map(t=>[0,2,4,6].map(k=>b.readUInt16LE(i+t+k)))
   const [[u,v],[r,s],[l,t]]=pts,cross=(r-u)*(t-v)-(l-u)*(s-v)
   assert(cross>0)
   area+=cross/(2*450**2)
   for(const k of [0,1,2,3,4]){
     const v=pts.map(p=>k===4?p[0]+p[1]:p[k]),q=k===2||k===3?65535/4:1350
     assert(Math.ceil((Math.min(...v)+1.01)/q)*q>=Math.max(...v)-1.01)
   }
 }
 const expected=events.filter(e=>Math.floor(e.x/144)===parseInt(key)).reduce((s,e)=>s+e.length*e.width,0)
 error=Math.max(error,Math.abs(area/expected-1))
 triangles+=b.length/24;delta+=extra
 console.log({key,existing:mesh.length/24,triangles:b.length/24,area,extra,existingBytes:n})
}
assert(error<.0005)
console.log({live,checks,triangles,error,delta})
