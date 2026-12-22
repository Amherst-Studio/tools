// Read only. Run from the project root. All ranges are in triangle units.
// The seven local runs are independent of parcel 4591's position in the file.
import {readFileSync as read,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
export const signed='.source-versions/bend-release-01'
export const sha=b=>createHash('sha256').update(b).digest('hex')
export const resources=signed+'/Unity/Assets/Resources'
const pack=folder=>{
 const raw=read(folder+'/Cherry.bytes'),idx=read(folder+'/LoopPackets.bytes')
 assert.equal(raw.readUInt32LE(),9)
 const start=76,end=start+(raw.length-start)/2
 assert.equal(idx.toString('ascii',0,4),'LCH1')
 assert.equal(idx.readUInt32LE(4),(end-start)/36)
 assert.equal(idx.readUInt32LE(8),10)
 const packets=[];let j=12
 for(let i=0;i<10;i++){
   const n=idx.readUInt32LE(j);j+=4
   const a=[],p=[],q=[]
   for(let k=0;k<n;k++){
     const f=idx.readUInt32LE(j),s=idx.readUInt32LE(j+4);j+=8
     for(let t=f;t<f+s;t++)a.push(t)
     if(i===4||i===6||i===7){
       p.push(raw.subarray(start+36*f,start+36*(f+s)))
       q.push(raw.subarray(end+36*f,end+36*(f+s)))
     }
   }
   packets[i]={p:Buffer.concat(p),q:Buffer.concat(q),a}
 }
 assert.equal(j,idx.length)
 return {raw,idx,packets}
}
function leaves(f){
 let j=16+8*f.readUInt32LE(8)
 return Array.from({length:10},()=>{
   const n=f.readUInt32LE(j);j+=4
   const a=new Set()
   for(let p=0;p<n;p++){
      const start=f.readUInt16LE(j),size=f.readUInt16LE(j+2);j+=8
      for(let k=start;k<start+size;k++){assert(!a.has(k));a.add(k)}
   }
   return a
 })
}
// [old raw, original packet, after both BDL1 and house transfer, count]
export const runs=[
 [4,'foundation',122920,5735,2180,2514],
 [4,'path',261282,21034,8623,516],
 [4,'perennials',282474,22330,9919,2288],
 [6,'foundation',152817,4994,1944,3120],
 [6,'path',260250,13391,7291,516],
 [6,'perennials',278350,14615,8515,2036],
 [7,'wall1989',276934,22512,7048,816]
]
const palette={
  flower:'63543a 5a6730 657734 9c7135 674924 735437 b47b51 a25b3f cba56a b98877 a99562',
  hosta:'66772e 75823b 99a34b 677735 485e36 596f43 6b7b40 465633',
  edging:'897b6a 8a8378 706962 9a8c7b',
  wall:'89786b 917f72 837566 766c60 9a8775 baa894'
}
const paletteLabel=Object.fromEntries(Object.entries(palette).flatMap(([key,val])=>val.split(' ').map(s=>[s,key])))
const byte=v=>Math.round(255*(v<.0031308?12.92*v:1.055*v**(1/2.4)-.055))
const decode=(b,t)=>[0,4,8].map(k=>b.readFloatLE(t+k))
export function gardens(testFolder='Unity/Assets/Resources',leafFile=testFolder+'/BendLeaves.bytes'){
 const ref=pack(resources),test=testFolder===resources?ref:pack(testFolder)
 assert.equal(sha(ref.raw),'e0f6da1d27eced124e85efc3f2827f65508f439e0a35423ea21cba1475643796')
 assert.equal(sha(ref.idx),'f21aa333cb2a3c14f1882ebffb00d4bf33de1a90b30221d5771d475b753e8e76')
 const counts=JSON.parse(read(signed+'/scripts/field/bend/distance/counts.json'))
 const src=read(resources+'/BendLeaves.bytes')
 assert.equal(sha(src),'055423ed4e3d10438c8a3e2afb60bd7ccdf74de82b9c6d44aa5b29952c79d99e')
 assert(existsSync(leafFile),'Supply matching BendLeaves.bytes as the second argument')
 const bdl=leaves(src),check=leaves(read(leafFile))
 const seen=new Set(),results=[]
 for(const [owner,source,raw,local,packed,n]of runs){
   const {p,q,a}=test.packets[owner],old=ref.packets[owner],d=counts[owner],removed=bdl[owner]
   assert(p.equals(old.p)&&q.equals(old.q),'changed source packet '+owner)
   assert.deepEqual(check[owner],removed)
   assert.equal(removed.size,d.moved)
   const before=[...removed].filter(i=>i<local).length
   const offset=local-before-d.end-(local>=d.b?d.b-d.a:0)
   assert.equal(offset,packed)
   const faces=[],summary={}
   for(let j=local;j<local+n;j++){
     assert.equal(a[j],a[local]+j-local)
     assert.equal(old.a[j],raw+j-local)
     assert(!seen.has(a[j])&&!removed.has(j));seen.add(a[j])
     assert(j>=d.end&&(j<d.a||j>=d.b))
     const rgb=decode(q,36*j).map(byte)
     const kind=paletteLabel[rgb.map(x=>x.toString(16).padStart(2,'0')).join('')]
     assert(kind&&((owner===7)===(kind==='wall')))
     const layer=rgb.map(v=>Math.round(31*v/255)).join()
     assert(!['23,14,10','31,0,31','0,31,0','0,31,31','31,31,0'].includes(layer))
     assert(q.subarray(j*36,j*36+12).equals(q.subarray(j*36+12,j*36+24)))
     assert(q.subarray(j*36,j*36+12).equals(q.subarray(j*36+24,j*36+36)))
     const xyz=[0,12,24].map(k=>decode(p,36*j+k))
     for(const [x,y,z]of xyz)assert.deepEqual([Math.floor(x/144),Math.floor(z/144)],d.cell)
     summary[kind]=(summary[kind]||0)+1
     faces.push({xyz,kind})
   }
   const digest=sha(Buffer.concat([p,q].map(b=>b.subarray(36*local,36*(local+n)))))
   results.push({owner,source,old:raw,global:a[local],local,minusLeaves:local-before,packed,n,digest,summary,faces})
 }
 assert.equal(seen.size,11806)
 // The rear border has 17 whole segments, four fully closed boxes per
 // segment. The neighboring recorded wall 1991 starts immediately after.
 const wall=JSON.parse(read(signed+'/src/orchard-records.json')).WALL[1989][1]
 const rows=results.at(-1).faces
 let t=0
 for(let j=1;j<wall.length;j++){
   const [a,b]=wall[j-1],[c,d]=wall[j]
   const n=Math.ceil(Math.hypot(c-a,d-b)/.57)
   for(let k=0;k<n;k++){
      const top=rows.slice(t+36,t+48).flatMap(r=>r.xyz);t+=48
      const mid=i=>(Math.max(...top.map(u=>u[i]))+Math.min(...top.map(u=>u[i])))/2
      assert(Math.abs(mid(0)-a-(c-a)*(k+.5)/n)<.0001)
      assert(Math.abs(mid(2)-b-(d-b)*(k+.5)/n)<.0001)
   }
 }
 assert.equal(t,816)
 return results
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const out=gardens(process.argv[2],process.argv[3])
 console.table(out.map(({faces,digest,summary,...item})=>({...item,...summary,sha:digest.slice(0,10)})))
 console.log('Three original packets, verified 11806 RGB slot 0 triangles')
}
