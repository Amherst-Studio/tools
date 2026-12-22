// Decode the exact little-endian records used by the player.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
export function readWayside(path='Unity/Assets/Resources/Wayside.bytes'){
 const b=readFileSync(path),kits=[],points=new Map(),lines=[],tiles=new Set(),key=new Map()
 assert.equal(b.toString('ascii',0,4),'WAY1')
 const kitCount=b.readUInt32LE(4)
 assert.equal(kitCount,10)
 let at=8
 for(let i=0;i<kitCount;i++){
    const n=b.readUInt32LE(at);at+=4
    assert(n>0&&n%72===0)
    kits.push(n/72)
    for(let j=0;j<n;j+=4)assert(Number.isFinite(b.readFloatLE(at+j)))
    at+=n
 }
 const total=b.readUInt32LE(at);at+=4
 const xy=(x,z)=>[Math.floor(x/144),Math.floor(z/144)].join()
 for(let i=0;i<total;i++){
   const cell=[b.readInt16LE(at),b.readInt16LE(at+2)].join()
   const n=b.readUInt16LE(at+4),w=b.readUInt16LE(at+6)
   assert(!tiles.has(cell));tiles.add(cell);at+=8
   for(let k=0;k<n;k++){
     const node=[b.readFloatLE(at),b.readFloatLE(at+4),b.readFloatLE(at+8)]
     const type=b.readUInt16LE(at+12),id=b.readUInt16LE(at+14)
     assert(!points.has(id)&&!key.has(node.join()))
     assert.equal(xy(...node),cell)
     assert([0,1,2,4,5].includes(type))
     points.set(id,[...node,type]);key.set(node.join(),id)
     at+=16
   }
   for(let k=0;k<w;k++){
     const ends=[0,12].map(l=>[0,4,8].map(t=>b.readFloatLE(at+l+t)))
     assert.equal(xy((ends[0][0]+ends[1][0])*.5,(ends[0][1]+ends[1][1])*.5),cell)
     lines.push(ends);at+=24
   }
 }
 assert.equal(at,b.length)
 const spans=lines.map(pair=>pair.map(node=>{
    const id=key.get(node.join())
    assert(points.has(id)&&points.get(id)[3]!==2,'span must join real poles')
    return id
 }))
 return {points,spans,kits,tiles}
}
