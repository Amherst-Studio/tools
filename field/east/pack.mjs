// Rebuild the 4571 collision registration and the grass exclusion for drive
// 1078. Cherry, LoopPackets and LoopPlants are the normal complete emits.
import {readFileSync as read,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {deflateRawSync,inflateRawSync,inflateSync,deflateSync} from 'node:zlib'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
import {protectWalk} from '../../curb-margins.mjs'
import {loopSites} from '../../loop-sites.mjs'

const root='.source-versions/ridgewalk-release-01',ver=read(join(root,'version.json'))
const hash=b=>createHash('sha256').update(b).digest('hex')
assert.equal(hash(ver),'8a159ffb34da3f769afbe6d480c5de80eb1fda718d2479e262ee51254cfed071')
const {files}=JSON.parse(ver),stage=resolve(process.argv[2]),out=join(stage,'Unity/Assets')
const k='4,-8',G='StreamingAssets/Amherst/',R='Resources/'
function prior(name){
 const f='Unity/Assets/'+name,bytes=read(join(root,f))
 assert.equal(hash(bytes),files[f][1],f)
 return bytes
}
const u32=v=>{const b=Buffer.alloc(4);b.writeUInt32LE(v);return b}
const json=obj=>Buffer.from(JSON.stringify(obj))
function write(name,data){
 writeFileSync(join(out,name),data,{flag:'wx'})
 console.log(name,data.length,hash(data))
}
const h=loopSites.get('705.4,-1016.6'),apron=h.drive.surface
assert(h.record==='117144_905893'&&h.townStructure===4571&&apron.id===1078&&apron.walk.source?.length===1&&apron.walk.source[0]===2427)
assert.equal(h.rects.length,3)
const prev=JSON.parse(prior(R+'LoopPlants.json')),pl=JSON.parse(read(join(out,R+'LoopPlants.json')))
for(const prop of ['cars','hoop','crowns'])assert.deepEqual(pl[prop],prev[prop],prop+' moved')
for(const f of ['Cherry.bytes','LoopPackets.bytes','LoopPlants.json','YardSurface.bytes','East.bytes']){
 const data=read(join(out,R+f))
 assert(data.length>0);console.log(f,data.length,hash(data))
}
const idx=JSON.parse(prior(G+'index.bin')),w=prior(G+'world.bin')
const [at,n,size]=idx[k]
assert.deepEqual(idx[k],[30004718,226990,1317037])
const b=inflateSync(w.subarray(at,at+n))
assert.equal(b.length,size)
const head=b.readUInt32LE(),meta=JSON.parse(b.subarray(4,head+4))
assert.equal(meta[1].length,32)
meta[1].splice(0,2,...h.rects)
const t=json(meta),raw=Buffer.concat([u32(t.length),t,b.subarray(head+4)])
const tile=deflateSync(raw,{level:9})
for(const [name,row]of Object.entries(idx))if(name===k)idx[name]=[at,tile.length,raw.length]
else if(row[0]>at)row[0]+=tile.length-n
write(G+'world.bin',Buffer.concat([w.subarray(0,at),tile,w.subarray(at+n)]))
write(G+'index.bin',json(idx))

// CurbMargins stores packed RG runs. walks.bin stores the same two channels
// and two independent pedestrian channels. No unrelated channels may drift.
const curb=prior(R+'CurbMargins.bytes')
let pos=4,found
while(pos<curb.length){
 const length=curb.readUInt32LE(pos+4)
 if(curb.readInt16LE(pos)===4&&curb.readInt16LE(pos+2)===-8){assert.equal(found,undefined);found=[pos+8,length]}
 pos+=8+length
}
assert.equal(pos,curb.length)
const [start,len]=found,buf=curb.subarray(start,start+len)
const cells=290**2,rg=Buffer.alloc(cells*2)
for(let i=0;i<buf.length;){
 const off=buf.readUInt32LE(i),size=buf.readUInt16LE(i+4)
 buf.copy(rg,off*2,i+6,i+6+size*2);i+=6+size*2
}
const original=Buffer.from(rg)
let added=0
for(const [[x,z],[u,v],[a,b]]of apron.triangles){
 protectWalk([x,0,z,u,0,v,a,0,b],0,(i,j)=>{
   const col=i-1152+1,row=j+2304+1
   assert(col>0&&col<289&&row>0&&row<289)
   const offset=2*(row*290+col)+1
   if(!(rg[offset]&1)){rg[offset]|=1;added++}
 })
}
console.log('additional protected apron samples',added)
assert(added>0&&added<45)
const runs=[]
for(let i=0;i<cells;){
 if(!rg.readUInt16LE(i*2)){i++;continue}
 let a=i++
 while(i<cells&&rg.readUInt16LE(i*2)&&i-a<65535)i++
 const length=Buffer.alloc(2);length.writeUInt16LE(i-a)
 runs.push(u32(a),length,rg.subarray(2*a,2*i))
}
const next=Buffer.concat(runs)
write(R+'CurbMargins.bytes',Buffer.concat([curb.subarray(0,start-4),u32(next.length),next,curb.subarray(start+len)]))
const pages=prior(G+'walks.bin')
const limit=8+pages.readUInt32LE(4)*12,output=[pages.subarray(0,limit)]
let total=limit,num=0
for(let i=8;i<limit;i+=12){
 const off=pages.readUInt32LE(i+4),length=pages.readUInt32LE(i+8)
 let page=pages.subarray(off,off+length)
 if(pages.readInt16LE(i)===4&&pages.readInt16LE(i+2)===-8){
   const pix=inflateRawSync(page);assert.equal(pix.length,cells*4)
   for(let j=0;j<cells;j++){
     assert.equal(pix.readUInt16LE(4*j),original.readUInt16LE(2*j))
     pix[4*j+1]=rg[2*j+1]
   }
   page=deflateRawSync(pix,{level:9});num++
 }
 pages.writeUInt32LE(total,i+4);pages.writeUInt32LE(page.length,i+8)
 output.push(page);total+=page.length
}
assert.equal(num,1)
write(G+'walks.bin',Buffer.concat(output))
const canvas=createCanvas(4096,4096),ctx=canvas.getContext('2d')
ctx.drawImage(await loadImage(prior(R+'Central.png')),0,0)
const bounds=[2119,1663,12,9]
const part=await loadImage(read(join(stage,'chart/Unity/Assets/Resources/Central.png')))
ctx.drawImage(part,...bounds,...bounds)
write(R+'Central.png',canvas.toBuffer('image/png'))
