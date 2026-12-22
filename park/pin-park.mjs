// Manual release tool only. Use after reviewing the new packed terrain,
// never as part of the build or the verification command.
import {openSync,closeSync,readSync,readFileSync,writeFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {digest,sources,verifyParkPage} from './park-ground.mjs'
const world='Unity/Assets/StreamingAssets/Amherst/'
function readPages(root){
 const index=JSON.parse(readFileSync(root+'index.bin')),pages={}
 const fd=openSync(root+'world.bin','r')
 try{
   for(const key in sources){
     const [at,n,len]=index[key],buf=Buffer.alloc(n)
     assert.equal(readSync(fd,buf,0,n,at),n)
     const d=inflateSync(buf),p=4+d.readUInt32LE()
     assert.equal(d.length,len)
     pages[key]=d.subarray(p,p+288*288*4)
   }
 }finally{closeSync(fd)}
 return pages
}
const baseline=readPages('.source-versions/homeward-release-01/'+world)
const native=readPages('native/data/'),candidate=readPages(world)
const pins={}
for(const key in sources){
 const prior=baseline[key],ground=candidate[key],rows=[],counts={}
 assert.equal(digest(prior),sources[key][1],'wrong Homeward snapshot')
 for(let i=0;i<ground.length;i+=4){
    assert.equal(prior[i+3],ground[i+3],'NOAA classification '+key)
    const old=prior.readUIntBE(i,3),rgb=ground.readUIntBE(i,3)
    if(old===rgb)continue
    rows.push([i/4,old])
    counts[rgb.toString(16)]=(counts[rgb.toString(16)]||0)+1
 }
 const pin={result:digest(ground),rows}
 assert(verifyParkPage(key,native[key],ground,pin).equals(prior))
 console.log(key,rows.length,counts,pin.result)
 pins[key]=pin
}
if(process.argv.includes('--write'))writeFileSync(new URL('park-texels.json',import.meta.url),JSON.stringify(pins)+'\n',{flag:'wx'})
