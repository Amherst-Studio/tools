// A base color cannot determine pavement at a surveyed return. Check
// ROAD 5, the native apron field and the tire material independently.
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {inflateRawSync,inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {inside} from '../../../src/geo.js'
const sha=b=>createHash('sha256').update(b).digest('hex')
const source=readFileSync(new URL('./junction.json',import.meta.url))
assert.equal(sha(source),'c5a3d708c831e0d1988517f6a493c1a7c5c28af33709e3caab8fbf31c6237748')
const {road}=JSON.parse(source),ring=road.flat()
function depth(x,z){
 let d=Infinity
 for(let i=0,j=road.length-1;i<road.length;j=i++){
   const [a,b]=road[j],u=road[i][0]-a,v=road[i][1]-b
   const s=Math.min(1,Math.max(0,((x-a)*u+(z-b)*v)/(u*u+v*v||1)))
   d=Math.min(d,Math.hypot(x-a-s*u,z-b-s*v))
 }
 return inside(x,z,ring)?d:-d
}
function field(root){
 const bytes=readFileSync(join(root,'aprons.bin'))
 assert.equal(bytes.toString('ascii',0,4),'YRD1')
 for(let p=4;p<bytes.length;){
   const x=bytes.readInt16LE(p),z=bytes.readInt16LE(p+2),n=bytes.readUInt32LE(p+4)
   assert(n>0&&p+8+n<=bytes.length)
   if(x===4&&z===7){
     const tile=inflateRawSync(bytes.subarray(p+8,p+8+n))
     assert.equal(tile.length,290*290*4)
     return tile
   }
   p+=8+n
 }
 throw Error('Missing Whitney signed road field')
}
export function inspectWhitney(root,index,pack){
 const [at,len]=index['4,7'],page=inflateSync(pack.subarray(at,at+len)),start=4+page.readUInt32LE()
 const rgb=page.subarray(start,start+288*288*4),rows=[]
 let apron
 function classify(id,x,z,offset){
   if((id!==553&&id!==716)||x<577||x>622||z<1029||z>1073)return false
   // Require the exact audited page, including alpha (firm driving surface).
   if(!apron){
      assert.equal(sha(rgb),'7e0155516b8dba3416292448207eeb4a106b091d54e4a8623ad1a2349f096e51')
      apron=field(root)
   }
   const i=2*(x-576.25),j=2*(z-1008.25),k=(i+288*j)*4
   assert.deepEqual([...rgb.subarray(k,k+4)],[111,139,67,2])
   const r=apron[4*(i+1+290*(j+1))],d=depth(x,z)
   // A return is at least half asphalt when R+worn*64 exceeds 80.
   // Bound both signs of the production shader's noise term.
   const delta=64*(.095+.058)*.5
   let state
   if(Math.abs(d)<.001&&r===80)state='survey edge'
   else if(d>0&&r-delta>80&&r<=168)state='signed pavement'
   else if(d<0&&r+delta<80)state='outside ROAD 5'
   else return false
   assert(offset>2.3&&offset>(id===553?6.096:6.7056)*.22+.975)
   rows.push({id,x,z,depthM:+d.toFixed(4),r,state,offsetM:+offset.toFixed(4)})
   return true
 }
 function check(){
   if(sha(rgb)==='7e0155516b8dba3416292448207eeb4a106b091d54e4a8623ad1a2349f096e51'){
      const counts=['signed pavement','survey edge','outside ROAD 5'].map(s=>rows.filter(r=>r.state===s).length)
      assert.deepEqual(counts,[5,1,12])
   }
   return rows
 }
 return {classify,check}
}
