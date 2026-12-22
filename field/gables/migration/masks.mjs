// Retain the signed 1090 threshold while extending its half-metre vegetation
// mask to the surveyed garage. No changes to grades, public paths or high G.
// From project root with Node 22.23.3. No writes without --out <new cache dir>.
import {readFileSync as read,writeFileSync as write,mkdirSync,realpathSync} from 'node:fs'
import {inflateRawSync,deflateRawSync} from 'node:zlib'
import {join,resolve,dirname} from 'node:path'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const SHA=b=>createHash('sha256').update(b).digest('hex')
const [mode='--check',folder=mode==='--check'?'.':null,...extra]=process.argv.slice(2)
assert(!extra.length&&folder&&['--check','--out','--preview'].includes(mode))
const base='.source-versions/bend-release-01',asset='Unity/Assets'
const file=(p,sha)=>{const b=read(join(base,p));assert.equal(SHA(b),sha,p);return b}
const curb='Resources/CurbMargins.bytes',walk='StreamingAssets/Amherst/walks.bin'
const vge=file(join(asset,curb),'f00f71776868e94f5494ffb6b79718368d8b0619426fdb5e27f0f29c66975419')
const wks=file(join(asset,walk),'f007d170f0d4d226fd82e965f44b08c30ac542736018a2bd1d1fd17a2a4e010e')
const {lot,prior}=JSON.parse(file('scripts/field/bend/lot.json','9df5a7071348cdc62e880bdb999182596fff2aaa542427596bb77ff3e5a4e55f'))
const old=JSON.parse(read(join(base,'src/loopfront.json')))['723.7']
assert.deepEqual(old.ring,prior.ring)
assert.equal(old.id,1090);assert.equal(lot.id,1090)
const {protectWalk}=await import(pathToFileURL(resolve(base,'scripts/curb-margins.mjs')))
const mask=s=>{
 const a=new Set()
 for(const [[x,z],[u,v],[r,t]] of s.triangles)protectWalk([x,0,z,u,0,v,r,0,t],0,(i,j)=>a.add(i+','+j))
 return a
}
const signed=mask(old),target=mask(lot),added=target.difference(signed)
assert.deepEqual([signed.size,target.size,added.size,signed.difference(target).size],[930,955,39,14])
const keys=['4,-8','5,-8'],edits=new Map(keys.map(k=>[k,new Set()]))
const offsets=(key,x,z)=>{
 const [u,v]=key.split(',').map(Number)
 const i=x-u*288+1,j=z-v*288+1
 return i>=0&&i<290&&j>=0&&j<290?i+j*290:-1
}
for(const q of added){
 const [x,z]=q.split(',').map(Number)
 assert(x>=1430&&x<=1441&&z>=-2258&&z<=-2244)
 for(const key of keys){
   const i=offsets(key,x,z)
   if(i>=0)edits.get(key).add(i)
 }
}
assert.deepEqual(keys.map(k=>edits.get(k).size),[36,15])
const cells=290**2
const tile=(b,i)=>b.readInt16LE(i)+','+b.readInt16LE(i+2)
function runs(rg){
 const chunks=[]
 for(let i=0;i<cells;){
  if(!rg.readUInt16LE(i*2)){i++;continue}
  const a=i++
  while(i<cells&&rg.readUInt16LE(i*2)&&i-a<65535)i++
  const h=Buffer.alloc(6);h.writeUInt32LE(a);h.writeUInt16LE(i-a,4)
  chunks.push(h,rg.subarray(2*a,2*i))
 }
 return Buffer.concat(chunks)
}
const rg=new Map(),parts=[vge.subarray(0,4)]
assert.equal(vge.toString('ascii',0,4),'VGE1')
for(let i=4;i<vge.length;){
 const id=tile(vge,i),start=i+8,end=start+vge.readUInt32LE(i+4)
 assert(end<=vge.length)
 if(edits.has(id)){
  assert(!rg.has(id))
  const original=Buffer.alloc(2*cells)
  for(let j=start;j<end;){
   const pos=vge.readUInt32LE(j),n=vge.readUInt16LE(j+4)
   vge.copy(original,2*pos,j+6,j+6+2*n);j+=6+2*n
  }
  assert(runs(original).equals(vge.subarray(start,end)))
  const next=Buffer.from(original)
  for(const k of edits.get(id)){
   assert.equal(next[2*k+1]&1,0)
   next[2*k+1]|=1
  }
  const data=runs(next),head=Buffer.from(vge.subarray(i,start))
  head.writeUInt32LE(data.length,4);parts.push(head,data)
  rg.set(id,{original,next})
 }else parts.push(vge.subarray(i,end))
 i=end
}
assert.equal(rg.size,2)
for(const q of signed.union(target)){
 const [x,z]=q.split(',').map(Number)
 let count=0
 for(const [key,{original,next}] of rg){
   const k=offsets(key,x,z)
   if(k<0)continue
   if(signed.has(q))assert(original[2*k+1]&1)
   assert(next[2*k+1]&1)
   count++
 }
 assert(count>=1&&count<=2)
}
assert.equal(wks.toString('ascii',0,4),'WKS1')
const head=Buffer.from(wks.subarray(0,8+wks.readUInt32LE(4)*12)),pages=[head],seen=new Set()
let prev=head.length,next=head.length
for(let i=8;i<head.length;i+=12){
 const id=tile(wks,i),at=wks.readUInt32LE(i+4),size=wks.readUInt32LE(i+8)
 assert.equal(at,prev)
 prev+=size
 let page=wks.subarray(at,prev)
 if(edits.has(id)){
   assert(!seen.has(id));seen.add(id)
   const rgba=inflateRawSync(page),{original,next:expected}=rg.get(id)
   assert.equal(rgba.length,4*cells)
   for(let j=0;j<cells;j++)assert.equal(original.readUInt16LE(j*2),rgba.readUInt16LE(4*j))
   for(const k of edits.get(id))rgba[4*k+1]|=1
   for(let j=0;j<cells;j++)assert.equal(expected.readUInt16LE(j*2),rgba.readUInt16LE(4*j))
   page=deflateRawSync(rgba,{level:6})
 }
 head.writeUInt32LE(next,i+4);head.writeUInt32LE(page.length,i+8)
 pages.push(page);next+=page.length
}
assert.equal(seen.size,2);assert.equal(prev,wks.length)
const outputs=new Map([[curb,Buffer.concat(parts)],[walk,Buffer.concat(pages)]])
if(mode==='--out'){
 const target=resolve(folder)
 assert(realpathSync(dirname(target)).startsWith(realpathSync('.cache')+'/')&&target.startsWith(resolve('.cache')+'/'))
 mkdirSync(target)
}
for(const [path,data]of outputs){
 const dest=join(folder,asset,path)
 if(mode==='--out'){mkdirSync(dirname(dest),{recursive:true});write(dest,data,{flag:'wx'})}
 if(mode!=='--preview')assert(data.equals(read(dest)),'unexpected edits in '+dest)
 console.log(path,data.length,SHA(data))
}
console.log('1090 preserved 930, added 39 plus 12 gutter copies across 4,-8 and 5,-8.')
