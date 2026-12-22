// Compare decoded native walk fields with Court Drive without calling the
// verge writer. Require byte-identical path distances and occupancy.
import {readFileSync as read} from 'node:fs'
import {join} from 'node:path'
import {inflateRawSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const sha=b=>createHash('sha256').update(b).digest('hex')
const before='.source-versions/court-drive-release-01/Unity/Assets/'
const dest=process.argv[2]
if(dest==='--after')assert(process.argv[3],'--after requires an Assets directory')
function source(key,trial){
 if(!trial)return before+key
 if(dest==='--after')return join(process.argv[3],key)
 return dest?dest+'/'+key.split('/').pop():'Unity/Assets/'+key
}
function decode(trial){
 const margins=read(source('Resources/CurbMargins.bytes',trial)),walk=read(source('StreamingAssets/Amherst/walks.bin',trial))
 if(!trial){
  assert.equal(sha(margins),'034a3a851d3fbcb3a1a1862ac8b076d9ca2afb19afae40972ece9cafb67fc85b')
  assert.equal(sha(walk),'597c9b676144e94ffb7e8ab06e7f903ef5aceaf04af0b73d80ea6e969bee556a')
 }
 const keys=(b,i)=>[b.readInt16LE(i),b.readInt16LE(i+2)].join()
 assert.equal(margins.toString('ascii',0,4),'VGE1')
 assert.equal(walk.toString('ascii',0,4),'WKS1')
 const pages=new Map(),old=new Set(),count=walk.readUInt32LE(4)
 let offset=8+12*count
 for(let k=0;k<count;k++){
  const i=8+12*k,key=keys(walk,i),n=walk.readUInt32LE(i+8)
  assert(!pages.has(key));assert.equal(offset,walk.readUInt32LE(i+4))
  const b=inflateRawSync(walk.subarray(offset,offset+n))
  assert.equal(b.length,4*290**2)
  pages.set(key,b);offset+=n
 }
 assert.equal(offset,walk.length)
 for(let i=4;i<margins.length;){
  const key=keys(margins,i),end=i+8+margins.readUInt32LE(i+4)
  const b=pages.get(key),rg=Buffer.alloc(290**2*2)
  assert(b&&!old.has(key));old.add(key);i+=8
  while(i<end){
   const pos=margins.readUInt32LE(i),len=2*margins.readUInt16LE(i+4);i+=6
   margins.copy(rg,pos*2,i,i+len);i+=len
  }
  assert.equal(i,end)
  for(let j=0;j<rg.length;j+=2)if(rg.readUInt16LE(j)!==b.readUInt16LE(j*2))throw Error('Curb/walk discrepancy '+key+' #'+j)
 }
 return {pages,old}
}
const a=decode(false),b=decode(true),expected={'0,-3':231,'1,-3':1027}
assert.deepEqual(b.old,new Set([...a.old,'0,-3']))
assert.deepEqual(new Set(b.pages.keys()),new Set([...a.pages.keys(),'0,-3']))
const counts={},changed=new Set()
for(const [k,p]of b.pages){
 const q=a.pages.get(k)||Buffer.alloc(p.length)
 if(p.equals(q))continue
 assert(k in expected)
 const [cx,cz]=k.split(',').map(Number)
 let count=0
 for(let i=0;i<p.length;i++){
  if(p[i]===q[i])continue
  assert(i%4===1&&p[i]>q[i]&&((p[i]^q[i])&1)===0)
  const n=i>>2,x=cx*144+(n%290-.5)/2,z=cz*144+(Math.floor(n/290)-.5)/2
  assert(x>=140&&x<154&&z>=-423&&z< -389.5)
  changed.add([x,z].join());count++
 }
 counts[k]=count
}
assert.deepEqual(counts,expected)
const left=b.pages.get('0,-3'),right=b.pages.get('1,-3')
for(let i=0;i<290;i++)for(let j=0;j<2;j++)assert.equal(left.readUInt32LE(4*(290*i+288+j)),right.readUInt32LE(4*(290*i+j)))
function verge(x,z){
 const cx=Math.floor(x/144),p=b.pages.get(cx+',-3')
 const u=2*(x-144*cx)+.5,v=2*(z+432)+.5
 const a=Math.floor(u),d=Math.floor(v),i=4*(290*d+a)+1
 return ((1-(v-d))*((1-(u-a))*p[i]+(u-a)*p[i+4])+(v-d)*((1-(u-a))*p[i+1160]+(u-a)*p[i+1164]))/255
}
let low=1
for(const [x,z,w]of [[145.76825,-415.84241,4.4],[144.02446,-404.99463,4.6],[146.20563,-394.89689,1.1]]){
 for(let s=.15;s<w;s+=.15)for(const side of [-1,1]){
  const t=.159379128,c=Math.cos(t),d=Math.sin(t)
  low=Math.min(low,verge(x+s*c-side*1.12*d,z+s*d+side*1.12*c))
 }
}
assert(low>.975,'C-CAP asphalt visible around a door approach '+low)
console.log({counts,unique:changed.size,minimumVerge:low,maximumInferredAsphalt:1-low})
