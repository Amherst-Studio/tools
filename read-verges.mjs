// Decode player data independently of the baker, including the two
// half-metre samples shared by tiles on opposite sides of the origin.
import {readFileSync as read} from 'node:fs'
import assert from 'node:assert/strict'
const field=read('Unity/Assets/Resources/CurbMargins.bytes')
const n=290,blank=new Uint16Array(n*n),tiles=new Map()
assert.equal(field.toString('ascii',0,4),'VGE1')
for(let at=4;at<field.length;){
 const key=field.readInt16LE(at)+','+field.readInt16LE(at+2)
 const end=at+8+field.readUInt32LE(at+4)
 assert(end<=field.length&&end>at+8&&!tiles.has(key),key)
 const data=new Uint16Array(n*n)
 at+=8
 for(let pos=0;at<end;){
   const start=field.readUInt32LE(at),count=field.readUInt16LE(at+4)
   at+=6
   assert(start>=pos&&count>0&&start+count<=n*n&&at+2*count<=end,key)
   for(pos=start;pos<start+count;pos++,at+=2){
      data[pos]=field.readUInt16LE(at)
      assert(data[pos])
   }
 }
 assert.equal(at,end)
 tiles.set(key,data)
}
assert(tiles.size>=140)
for(const [key,a] of tiles){
 const [x,z]=key.split(',').map(Number)
 for(const dir of [-1,1]){
    const b=tiles.get([x+dir,z].join())??blank,c=tiles.get([x,z+dir].join())??blank
    for(let i=0;i<n;i++)for(let j=0;j<2;j++){
      const s=dir===1?288+j:j,t=s-288*dir
      assert.equal(a[i*n+s],b[i*n+t],key+' east-west')
      assert.equal(a[s*n+i],c[t*n+i],key+' north-south')
    }
 }
}
export function onWalk(x,z){
 const i=Math.floor(x/144),j=Math.floor(z/144)
 const data=tiles.get([i,j].join())??blank
 return !!(data[(1+Math.floor(2*(z-144*j)))*n+1+Math.floor(2*(x-144*i))]&256)
}
console.log(tiles.size,'verge tiles, all shared borders agree.')
