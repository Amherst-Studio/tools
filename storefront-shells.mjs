// Keep the same window openings, parapets and awnings after a block retires.
// Read the final packed models and placements, including all local overrides.
import {inflateSync} from 'node:zlib'
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Color} from 'three'
const data='Unity/Assets/StreamingAssets/Amherst/',file='Unity/Assets/Resources/Storefronts.bytes'
const kit=read(data+'kit.bin'),world=read(data+'world.bin'),index=JSON.parse(read(data+'index.bin'))
const integer=(...v)=>Buffer.from(Int32Array.from(v).buffer),floats=v=>Buffer.from(Float32Array.from(v).buffer)
const glass=new Color('#394550').toArray(),brick=new Color('#915747').toArray(),stone=new Color('#987a61').toArray()
const blocks=[],sites=[],models=[],seen=new Map(),overlaps=new Set()
for(let at=0,id=0;id<=43;id++){
 const length=kit.readInt32LE(at);at+=4
 const raw=kit.subarray(at,at+length);at+=length
 if(id<40)continue
 const p=new Float32Array(raw.buffer,raw.byteOffset,length/8),q=new Float32Array(raw.buffer,raw.byteOffset+length/2,length/8)
 const positions=[],colors=[]
 let windows=0,wall=0
 for(let i=0;i<p.length;i+=9){
   const [r,g,b]=q.subarray(i,i+3)
   const tint=r===1&&g===1&&b===0?glass:r===1&&g===0&&b===1?brick:r===0&&g===1&&b===0?stone:null
   if(tint===glass)windows++
   else if(tint)wall++
   else{
     const ax=p[i+3]-p[i],ay=p[i+4]-p[i+1],az=p[i+5]-p[i+2]
     const bx=p[i+6]-p[i],by=p[i+7]-p[i+1],bz=p[i+8]-p[i+2]
     const twiceArea=Math.hypot(ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx)
     // Omit narrow rails and mullions. Avoid drawing their depth
     // separation from the panes when a pixel spans the whole frame.
     if(twiceArea<1.34)continue
   }
   positions.push(...p.subarray(i,i+9))
   if(tint)colors.push(...tint,...tint,...tint)
   else colors.push(...q.subarray(i,i+9))
 }
 assert.equal(windows,56*(id-39));assert.equal(wall,8)
 assert(positions.length===colors.length&&positions.length<p.length/3)
 blocks.push(integer(positions.length*8),floats(positions),floats(colors))
 models.push({id,triangles:p.length/9,far:positions.length/9,windows:windows/2,count:0})
}
for(const [k,[start,n]] of Object.entries(index)){
 const raw=inflateSync(world.subarray(start,start+n))
 const [items]=JSON.parse(raw.subarray(4,4+raw.readUInt32LE()))
 for(const [id,x,y,z,yaw,sx,sy,sz] of items){
   if(id<40||id>43)continue
   const key=[x,z].join()
   const prior=seen.get(key),row=[id,x,y,z,yaw,sx,sy,sz]
   // Some campus parts share all seven transform values. Keep the taller
   // version at both distances. A different rotation or outline needs review.
   if(prior){
     assert.deepEqual(row.slice(1),prior.slice(1))
     assert.notEqual(id,prior[0])
     overlaps.add(key)
     if(id<prior[0])continue
   }
   assert.equal(k,[Math.floor(Math.fround(x)/144),Math.floor(Math.fround(z)/144)].join(),key)
   assert([x,y,z,yaw,sx,sy,sz].every(Number.isFinite)&&sx>0&&sy>0&&sz>0)
   seen.set(key,row)
 }
}
for(const [key,row] of seen){
 models[row[0]-40].count++
 sites.push(overlaps.has(key)?-row[0]:row[0],...row.slice(1))
}
assert(models.every(m=>m.count))
const payload=Buffer.concat([integer(0x31504653,seen.size),...blocks,floats(sites)])
const stats={models,sites:seen.size,overlaps:[...overlaps],bytes:payload.length}
if(process.argv.includes('--verify'))assert(payload.equals(read(file)),'Regenerate Storefronts.bytes')
else {
 write(file,payload)
 mkdirSync('output/verge-study',{recursive:true})
 write('output/verge-study/shops.json',JSON.stringify(stats,null,2)+'\n')
}
console.log(stats)
