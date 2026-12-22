// TOA09 ROAD 5 at Main and North/South Whitney. The red field supplies
// the surveyed curves between the walks. Preserve the three private
// driveway/walk channels and all game route and width data exactly.
import j from './ground.json' with {type:'json'}
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {inflateRawSync,deflateRawSync} from 'node:zlib'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const clamp=t=>Math.max(0,Math.min(1,t))
export function inset(x,z,p,open=false){
 let sq=Infinity,inside=false
 for(let a=0,b=p.length-1;a<p.length;b=a++){
   if(open&&a===0)continue
   const [u,v]=p[b],[w,h]=p[a],dx=w-u,dz=h-v
   if((z<v)!==(z<h)&&x<u+(z-v)*dx/dz)inside=!inside
   const s=clamp(((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz||1))
   sq=Math.min(sq,(x-u-s*dx)**2+(z-v-s*dz)**2)
 }
 return Math.sqrt(sq)*((inside&&!open)?1:-1)
}
export function roadInset(x,z){
 return Math.max(3.2004+inset(x,z,j.north,true),3.2004+inset(x,z,j.south,true),5.1816+inset(x,z,j.main,true))
}
export function junctionReturn(key,bytes){
 if(key!=='3,10'&&key!=='3,11')return
 assert.equal(bytes.length,290*290*4)
 const top=key==='3,10'?1440:1584
 for(let b=0;b<290;b++)for(let a=0;a<290;a++){
   const x=431.75+.5*a,z=top-.25+.5*b
   const t=clamp(Math.min((x-511)/11,(562-x)/12,(z-1557)/10,(1614-z)/14))
   if(t<=0)continue
   const blend=t*t*(3-2*t)
   // Tie to the interior of the retained base surface to avoid leaving a
   // flat cut at the limits of the four approaches. Full ROAD 5 within
   // x522..550 and z1567..1600. The ramp is widest to the south.
   const d=blend*inset(x,z,j.road)+(1-blend)*(roadInset(x,z)-1.25)
   const k=(b*290+a)*4
   bytes[k]=Math.max(bytes[k],Math.min(160,Math.round(80+64*d)))
 }
}
const sha=b=>createHash('sha256').update(b).digest('hex')
// Incremental equivalent of calling junctionReturn(key,bytes) before
// compression in scripts/aprons.mjs. Refuse any other input or overwrite.
export function refreshReturn(src){
 assert.equal(sha(src),'5f0fca59b79217008d1ceb9a77c928b576435962cc67ec6c5c33ca7f14e54426')
 const parts=[src.subarray(0,4)],found=[]
 for(let pos=4;pos<src.length;){
   const key=src.readInt16LE(pos)+','+src.readInt16LE(pos+2),end=pos+8+src.readUInt32LE(pos+4)
   assert(end<=src.length)
   if(key==='3,10'||key==='3,11'){
     const raw=inflateRawSync(src.subarray(pos+8,end))
     junctionReturn(key,raw)
     const compressed=deflateRawSync(raw,{level:6}),h=Buffer.from(src.subarray(pos,pos+8))
     h.writeUInt32LE(compressed.length,4)
     parts.push(h,compressed);found.push(key)
   }else parts.push(src.subarray(pos,end))
   pos=end
 }
 assert.deepEqual(found.sort(),['3,10','3,11'])
 return Buffer.concat(parts)
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [src,dest]=process.argv.slice(2)
 const result=refreshReturn(readFileSync(src))
 writeFileSync(dest,result,{flag:'wx'})
 console.log(sha(result),result.length)
}
