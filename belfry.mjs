// Build one distance mesh from the exact detailed hall. Keep the same UV
// layout and material tags, including the red tile on all six cross gables.
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {Model} from '../src/models.js'
import {hall} from './town-hall.mjs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const root='Unity/Assets/Resources/',data='Unity/Assets/StreamingAssets/Amherst/'
const ints=(...v)=>Buffer.from(Int32Array.from(v).buffer)
const floats=v=>Buffer.from(Float32Array.from(v).buffer)
export function belfry(verify=false){
 const m=new Model()
 hall(m)
 let p=m.pos,q=m.col
 if(verify){
   const [start,n]=JSON.parse(read(data+'index.bin'))['-3,11']
   const packet=inflateSync(read(data+'world.bin').subarray(start,start+n))
   const mesh=packet.subarray(4+packet.readUInt32LE()+288*288*4)
   const at=mesh.subarray(0,mesh.length/2).indexOf(floats(p))
   assert(at>=0&&at%36===0,'Regenerate the near Town Hall first')
   assert(mesh.subarray(at+mesh.length/2,at+mesh.length/2+4*q.length).equals(floats(q)),'Review the facade materials')
 }
 const pos=[],col=[],parts={tile:0,brick:0,granite:0,stairs:0,clock:0,window:0,trim:0}
 for(let i=0;i<p.length;i+=9){
   const [x,y,z,a,b,c,u,v,w]=p.slice(i,i+9)
   const crossX=(b-y)*(w-z)-(c-z)*(v-y)
   const crossY=(c-z)*(u-x)-(a-x)*(w-z)
   const crossZ=(a-x)*(v-y)-(b-y)*(u-x)
   const area=.5*Math.hypot(crossX,crossY,crossZ)
   const material=q[i]
   const face=material===-16?'tile':material===-15?'brick':material===-9?'granite':
     material===-19?'stairs':material===-4?'window':
     y>=18.32&&y<=22.6&&Math.hypot(x+315.68,z-1602.61)<4.9?'clock':'trim'
   // Keep the entire envelope, window planes, dials and hands. Drop minute
   // pins, backs of trim and railing spindles below the pixel footprint.
   if(face==='trim'&&area<.068)continue
   if(face==='clock'&&area<.0026)continue
   if(face==='window'&&area<.043)continue
   if(area<.00001)continue
   parts[face]++
   pos.push(...p.slice(i,i+9));col.push(...q.slice(i,i+9))
 }
 assert(pos.length===col.length&&pos.length<p.length*.33)
 assert(parts.clock>500&&parts.window>60&&parts.stairs===22&&parts.tile>20)
 const payload=Buffer.concat([ints(1),floats([-305.8,1614.6]),ints(-3,11,pos.length*8),floats(pos),floats(col)])
 return {payload,info:{source:p.length/9,triangles:pos.length/9,bytes:payload.length,parts}}
}
if(fileURLToPath(import.meta.url)===process.argv[1]){
 const {payload,info}=belfry(true),path=root+'CivicRoof.bytes'
 if(process.argv.includes('--verify'))assert(read(path).equals(payload),'Distant hall differs from the near kit')
 else write(path,payload)
 mkdirSync('output/belfry-study',{recursive:true})
 write('output/belfry-study/tower.json',JSON.stringify(info,null,2)+'\n')
 console.log(info)
}
