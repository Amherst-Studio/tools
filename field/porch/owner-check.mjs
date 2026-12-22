// Independent packed-range and single-owner check against Unity inputs.
import assert from 'node:assert/strict'
import {readFileSync as read,openSync,readSync,closeSync} from 'node:fs'
import {resolve} from 'node:path'
const assets=resolve(process.argv[2]||'Unity/Assets')
const load=(name,k=Infinity)=>{
 const p=resolve(assets,'Resources/'+name+'.bytes')
 if(k===Infinity)return read(p)
 const f=openSync(p,'r'),b=Buffer.alloc(k),r=readSync(f,b,0,k,0)
 closeSync(f);assert.equal(r,k);return b
}
const skyCode=read(resolve(assets,'Amherst/Skyline.cs'),'utf8')
const address=(b,k,d)=>Math.round(10*b.readFloatLE(k))===6620&&Math.round(10*b.readFloatLE(k+d))===-10160
const check=(b,start,stride,delta)=>{
 const slots=[]
 for(let k=start;k<b.length;k+=stride)if(address(b,k,delta))slots.push((k-start)/stride)
 return slots
}
let entries=0
for(const [,name]of skyCode.matchAll(/ReadRooflines\("([^"]+)"/g)){
 const n=load(name,4).readUInt32LE()
 assert.deepEqual(check(load(name,4+n*8),4,8,4),[])
 entries+=n
}
assert.deepEqual(check(load('HomeSites'),12,28,4),[])
const shops=load('Storefronts')
let places=8
for(let t=2;t<6;t++)places+=4+shops.readUInt32LE(places)
assert.deepEqual(check(shops,places+4,32,8),[])
assert.deepEqual(check(load('Skyline'),0,32,8),[21317])
const cherry=load('Cherry'),index=load('LoopPackets'),hearth=load('Hearth'),prc=load('PorchDistance')
assert.equal(prc.readUInt32LE(),0x31435250)
const cuts=Array.from({length:5},(_,i)=>prc.readUInt32LE(4+i*4))
assert.deepEqual(cuts,[24336,33798,36544,44996,47641])
const [walk,deck,after,drive,end]=cuts
const first=76,total=(cherry.length-first)/72
let at=12
for(let i=0;i<2;i++)at+=4+8*index.readUInt32LE(at)
assert.equal(index.readUInt32LE(at+8),end)
const all=[]
for(let k=0;k<index.readUInt32LE(at);k++){
 const p=index.readUInt32LE(at+4+k*8),n=index.readUInt32LE(at+8+k*8)
 for(let j=0;j<n;j++)all.push(p+j)
}
assert.equal(all.length,56404)
const siding=new Set()
for(let k=0;k<688;k++){
 const p=24+44*k,t=hearth.readUInt32LE(p+4)
 assert.equal(hearth.readUInt32LE(p),2)
 assert(t<walk&&!siding.has(t))
 assert(hearth.subarray(p+8,p+20).equals(cherry.subarray(first+all[t]*36,first+all[t]*36+12)))
 siding.add(t)
}
const seen=new Set(),stats={}
for(const [name,a,b,c,d]of [['shell',0,walk,deck,after],['near',walk,deck,after,end],['other',end,all.length,0,0]]){
 const tags={},dest=new Set()
 for(let i=0;i<all.length;i++){
   let k
   if(i>=a&&i<b)k=i-a
   else if(i>=c&&i<d)k=i+b-a-c
   else continue
   assert(k>=0&&k<b-a+d-c&&!dest.has(k)&&!seen.has(i))
   seen.add(i);dest.add(k)
   const p=first+(all[i]+total)*36
   const id=siding.has(i)?'lap':Math.min(0,cherry.readFloatLE(p))
   tags[id]=(tags[id]||0)+1
 }
 assert.equal(dest.size,b-a+d-c)
 stats[name]=tags
}
assert.equal(seen.size,all.length)
assert.equal(stats.shell.lap,688)
assert.equal(stats.shell[-8],62)
assert.equal(stats.shell[-10],8)
assert.equal(stats.near[-2],172)
assert.equal(stats.near[-17],55)
at=24
const sections=[]
for(let layer=0;layer<=9;layer++){
 const count=prc.readUInt32LE(at)/72;at+=4
 assert(count>0&&Number.isInteger(count))
 const masks=new Set()
 for(let k=0;k<count;k++){
   const p=at+(count+k)*36
   if(layer===9){
     const marker=[0,4,8].map(d=>{
       const c=prc.readFloatLE(p+d)
       assert(c>=0&&c<=1)
       return Math.round((c<=.0031308?12.92*c:1.055*c**(1/2.4)-.055)*31)
     }).join(',')
     assert(!['23,14,10','31,0,31','0,31,0','0,31,31','31,31,0'].includes(marker))
   }else masks.add(prc.readFloatLE(p))
 }
 if(layer<9)assert.deepEqual(masks,new Set([-17,-2]))
 sections.push(count)
 at+=72*count
}
assert.equal(at,prc.length)
console.log({entries,first:all[0],stats,sections})
