// One representative crown per wooded 12 m patch, indexed in 144 m pages.
// Never read game coordinates back from the image rendered on screen.
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {random} from '../src/geo.js'
import map from './map-native.mjs'
import assert from 'node:assert/strict'
const root='Unity/Assets/Resources/',source='Unity/Assets/StreamingAssets/Amherst/'
const file=read(source+'world.bin'),directory=JSON.parse(read(source+'index.bin'))
const land=read('native/data/cover.bin'),names=JSON.parse(read('native/data/cover.json'))
const atlas=read(root+'Crowns.bytes'),lidar=new Map()
assert.equal(atlas.toString('ascii',0,4),'ELM1')
for(let at=8;at<atlas.length;at+=1204){
 const id=atlas.readInt16LE(at)+','+atlas.readInt16LE(at+2)
 lidar.set(id,atlas.subarray(at+4,at+1204))
}
const width=218,rows=150
const out=Buffer.alloc(8+width*rows*288)
out.write('OAK1')
out.writeUInt16LE(width,4);out.writeUInt16LE(rows,6)
let measured=0,wood=0,pine=0,masks=0,blocks=0
// Reject trunks inside the plan of a building even when a roof sits
// under a bigger crown. Include buildings centred in adjacent tiles.
const lots=new Map()
for(const [x,z,w,d,rad] of map.buildings){
 const gap=Math.hypot(w,d)/2+2.5
 for(let i=Math.floor((x-gap)/144);i<=Math.floor((x+gap)/144);i++)
 for(let j=Math.floor((z-gap)/144);j<=Math.floor((z+gap)/144);j++){
    const key=i+','+j
    if(!lots.has(key))lots.set(key,[])
    lots.get(key).push({x,z,a:w/2+1.6,b:d/2+1.6,c:Math.cos(rad),s:Math.sin(rad)})
 }
}
const wooded=v=>v===9||v===10||v===13
for(let z=-59;z<91;z++)for(let x=-72;x<146;x++){
 const key=x+','+z,idx=(z+59)*width+x+72,meta=names[key]
 if(!meta)continue
 const [pos,n]=meta,base=inflateSync(land.subarray(pos,pos+n))
 let paint
 if(directory[key]){
    const [start,k]=directory[key]
    const tile=inflateSync(file.subarray(start,start+k)),u=4+tile.readUInt32LE()
    paint=tile.subarray(u,u+288*288*4)
    assert.equal(paint.length,288*288*4)
    masks++
 }
 const boxes=lots.get(key)
 function free(i,j){
   if(!wooded(base[i+j*144]))return false
   if(!paint)return true
   // Match the near-tile forest mask including the roads and clearings.
   const k=4*(i*2+1+(j*2+1)*288)
   if(paint[k]!==146||paint[k+1]!==155||paint[k+2]!==67||!wooded(paint[k+3]))return false
   if((i>1&&paint[k-16]!==146)||(i<142&&paint[k+16]!==146)||
      (j>1&&paint[k-16*288]!==146)||(j<142&&paint[k+16*288]!==146))return false
   if(boxes)for(const b of boxes){
     const dx=144*x+i+.5-b.x,dz=144*z+j+.5-b.z
     if(Math.abs(dx*b.c+dz*b.s)<b.a&&Math.abs(dz*b.c-dx*b.s)<b.b)return false
   }
   return true
 }
 const ref=lidar.get(key)
 const origin=8+idx*288
 if(ref)for(let k=0;k<ref.length;k+=3){
    const i=ref[k],j=ref[k+1],h=ref[k+2]
    if(!h||!free(i,j))continue
    const slot=origin+2*(Math.floor(i/12)+12*Math.floor(j/12)),height=Math.round(h/2)
    if((out[slot+1]&127)>=height)continue
    out[slot]=i%12+16*(j%12)
    out[slot+1]=height|(base[i+144*j]===10?128:0)
 }
 const r=random(Math.imul(idx,1008697)+52117)
 let count=0
 for(let j=0;j<12;j++)for(let i=0;i<12;i++){
   const k=origin+2*(i+12*j)
   const turn=r(),s=r(),keep=r()
   if(out[k+1])measured++
   else{
     // Search a jittered mini-grid without relocating a tree to a verge.
     let hit=0,best=Infinity,choice=0
     for(let b=2;b<12;b+=4)for(let a=2;a<12;a+=4){
       if(!free(12*i+a,12*j+b))continue
       hit++
       const d=(a-2-8*turn)**2+(b-2-8*s)**2
       if(d<best){choice=a+b*16;best=d}
     }
     if(hit<2||keep>hit/6)continue
     const conifer=base[12*i+(choice&15)+(12*j+(choice>>4))*144]===10
     const u=x*12+i,v=z*12+j
     const stand=Math.sin(u*.34+v*.24)+Math.cos(u*.11-v*.39)
     let h=(conifer?19.4:16.8)+stand*1.07+5.7*(s-.5)+4.1*(turn-.5)
     out[k]=choice
     out[k+1]=Math.round(h/.4)|(conifer?128:0)
   }
   if(out[k+1]&128)pine++
   count++;wood++
 }
 if(count)blocks++
}
console.log({blocks,masks,measured,wood,pine,size:out.length})
assert(measured>5000&&wood>1000000)
write(root+'ValleyTrees.bytes',out)

// Final bake pass, after roads, structures, furniture and name posts.
import {execFileSync as runCarriageway} from 'node:child_process'
runCarriageway(process.env.PYTHON || (process.platform==='win32'?'python':'python3'),
 ['-B','scripts/pavement/carriageway/finish.py','--install'],{stdio:'inherit'})
