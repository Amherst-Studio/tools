// Compare the original native page, the old local lawn generator,
// and the final packed landcover. Last pass also includes public roads.
import {readFileSync as read,openSync,readSync,closeSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {inflateSync} from 'node:zlib'
import {createHash} from 'node:crypto'
const {gardenAt,homeAt,gardensAt}=await import('../../house-sites.mjs')
const {onFrontage}=await import('../../frontage-surfaces.mjs')
const key='3,-10',streams='Unity/Assets/StreamingAssets/Amherst'
function ground(root){
 const [offset,len,size]=JSON.parse(read(root+'/index.bin'))[key],buf=Buffer.alloc(len)
 const h=openSync(root+'/world.bin','r');readSync(h,buf,0,len,offset);closeSync(h)
 const raw=inflateSync(buf),k=4+raw.readUInt32LE(0)
 return raw.subarray(k,k+288*288*4)
}
const hash=g=>createHash('sha256').update(g).digest('hex')
const native=ground('native/data'),hearth=ground('.source-versions/hearth-release-01/'+streams)
const live=ground(streams)
for(const g of [hearth,live])assert.equal(hash(g),'e3b6712d46012b79bbb946dacc69571cf330f1fba3fd7e5c4299bc0c89a72cfa')
assert.equal(hash(native),'e629e2b238b0fc759d4d8e20bfc904d735e6a46ab7db26289019b506bcd64bda')
assert.equal(hash(read(new URL('./yard.json',import.meta.url))),'58ae47e989d6614baf6b6be5cf76591029bdf5bc9ad3c0c95d9b5b9b44994f15')
const region=Buffer.from(native);gardensAt(key,3,-10,region)
let restored=0,wrong=0,over=0,unchanged=0
for(let k=0;k<region.length;k+=4){
 const src=native.readUInt32LE(k)&0xffffff,dst=hearth.readUInt32LE(k)&0xffffff,out=region.readUInt32LE(k)&0xffffff
 const grass=0x439b92,garden=0x438b6f
 assert.equal(native[k+3],region[k+3]);assert.equal(native[k+3],hearth[k+3])
 if(src===grass&&dst===garden){
   if(out!==garden)wrong++
   restored++
 }
 if(src===grass&&dst===grass&&out!==grass)over++
 if(src!==grass){assert.equal(out,src);unchanged++}
}
assert.equal(wrong,0);assert.equal(over,0)
assert.equal(restored,11262);assert.equal(unchanged,3724)
assert.equal(hash(region),'a5286392efc8200bd200f11154986ecf680a5b76004785ebbe6bef8cd8ddf94a')
assert(gardenAt(key,493.25,-1353.75))
assert(!gardenAt(key,493.25,-1355.25))
assert(onFrontage(493.25,-1355.25,3.2))
assert.equal(homeAt.get('485.9,-1345.3').yaw,1.3042073)
console.log({restored,wrong,over,unchanged,rawGardenHash:hash(region),finalTile:hash(hearth)})
