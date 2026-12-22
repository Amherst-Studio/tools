// Read-only projection study of the residual 175 swap in Eastbank.
// /opt/homebrew/bin/node scripts/field/east/next.mjs [output/eastbank-release] [.]
import {readFileSync as read,openSync,readSync,closeSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {inflateSync} from 'node:zlib'
import {Model} from '../../../src/models.js'
import {height} from '../../graded-height.mjs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
const [prefix='output/eastbank-release',root='.']=process.argv.slice(2)
const asset=(name,rootdir=root)=>read(resolve(rootdir,'Unity/Assets/Resources',name+'.bytes'))
const ch=asset('Cherry'),pack=asset('LoopPackets'),sky=asset('Skyline','.'),homes=asset('HomeSites','.')
const n=(ch.length-76)/72,XYZ=76,RGB=76+n*36
let at=12
for(let i=0;i<2;i++)at+=4+pack.readUInt32LE(at)*8
const runs=pack.readUInt32LE(at),first=pack.readUInt32LE(at+4),count=pack.readUInt32LE(at+8)
console.log('First range, packet 2',runs,first,count)
const [pos,len]=JSON.parse(read('native/data/index.bin'))['4,-8'],fd=openSync('native/data/world.bin','r')
const box=Buffer.alloc(len)
readSync(fd,box,0,len,pos);closeSync(fd)
const data=inflateSync(box)
const entry=JSON.parse(data.subarray(4,4+data.readUInt32LE()))[0].find(row=>row[0]===39)
console.log('legacy spawn',entry)
for(let j=0;j<sky.length;j+=32)if(sky.readFloatLE(j)===662&&sky.readFloatLE(j+8)===-1016)
 console.log('Skyline',j/32,Array.from({length:8},(_,i)=>sky.readFloatLE(j+i*4)))
for(let j=8;j<homes.length;j+=28)assert(homes.readFloatLE(j+4)!==662||homes.readFloatLE(j+8)!==-1016)
// Add count probes on the in-memory source, then verify the shell through the porch against the existing pack.
const site=pathToFileURL(resolve('scripts/return-home.mjs'))
const kit=pathToFileURL(resolve('scripts/door-yard.mjs'))
const probe=read(kit,'utf8').replace(/from '([^']+)'/g,(_,p)=>"from '"+(p.startsWith('.')?new URL(p,kit).href:import.meta.resolve(p))+"'")
  .replace(' approach(m,world,stamp,ink)',' m.walk=m.pos.length/9;approach(m,world,stamp,ink)')
  .replace(' retaining(m,world,stamp)',' m.wall=m.pos.length/9;retaining(m,world,stamp)')
  .replace(' // A slatted picnic table', ' m.table=m.pos.length/9; // A slatted picnic table')
  .replace(' // Small rear deck',' m.deck=m.pos.length/9; // Small rear deck')
const probeURL='data:text/javascript;base64,'+Buffer.from(probe).toString('base64')

let code=read(site,'utf8').replace(/from '([^']+)'/g,(_,p)=>"from '"+(p==='./door-yard.mjs'?probeURL:new URL(p,site).href)+"'")
for(const name of ['frontGarden','driveBasket','postBox','cycle'])
 code=code.replace(' '+name+'(m,',' m.'+name+'=m.pos.length/9;'+name+'(m,')
code=code.replace(" box(mid,-.414,", " m.gallery=m.pos.length/9; box(mid,-.414,").replace(" box(C,.218-i", " if(i===3)m.toe=m.pos.length/9;box(C,.218-i")
code=code.replace('function siding(l,b,w,d,base,eaves,headCourses=0){','$&\n (m.bases??=[]).push(m.pos.length/9)')
const m=new Model()
const {returnHome}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
returnHome(m,entry)
for(const [offset,v]of [[XYZ,m.pos],[RGB,m.col]]){
 const bytes=Buffer.from(Float32Array.from(v.slice(0,m.frontGarden*9)).buffer)
 const used=ch.subarray(offset+first*36,offset+first*36+bytes.length)
 assert(used.equals(bytes))
 for(const [a,b] of [[m.frontGarden,m.walk],[m.deck,m.table]])
   assert(ch.subarray(offset+(first+a)*36,offset+(first+b)*36).equals(Buffer.from(Float32Array.from(v.slice(9*a,9*b)).buffer)))
}
console.log('split',m.bases,m.frontGarden,m.walk,m.wall,m.deck,m.table,m.driveBasket,m.postBox,m.cycle,m.pos.length/9)
const ts={}
const point=(j,k)=>[0,4,8].map(d=>ch.readFloatLE(XYZ+36*(first+j)+k*12+d))
for(let j=0;j<count;j++){
 const slot=Math.min(0,ch.readFloatLE(RGB+36*(first+j)))
 if(slot===0)continue
 const r=ts[slot]??={n:0,first:j,last:j,x:[1e5,-1e5],z:[1e5,-1e5],area:0}
 r.n++;r.last=j
 const [a,b,c]=[0,1,2].map(k=>point(j,k))
 for(const [x,y,z]of [a,b,c]){
   r.x=[Math.min(x,r.x[0]),Math.max(x,r.x[1])]
   r.z=[Math.min(z,r.z[0]),Math.max(z,r.z[1])]
 }
 r.area+=.5*Math.abs((b[2]-a[2])*(c[0]-a[0])-(c[2]-a[2])*(b[0]-a[0]))
}
console.log(ts)
function soil(x,z,dx,dz){
 const a=dx*Math.floor(x/dx),b=dz*Math.floor(z/dz)
 const t=(x-a)/dx,s=(z-b)/dz
 const A=height(a,b),B=height(a+dx,b),C=height(a,b+dz),D=height(a+dx,b+dz)
 return (t+s<=1?A+(B-A)*t+(C-A)*s:D+(B-D)*(1-s)+(C-D)*(1-t))-.54
}
const burial=(x,y,z)=>Math.min(...[6,12,36].flatMap(dx=>[6,12,36].map(dz=>soil(x,z,dx,dz))))-y
for(const start of [...m.bases,m.gallery,m.toe]){
 const points=Array.from({length:36},(_,j)=>point(start+Math.floor(j/3),j%3))
 const low=Math.min(...points.map(p=>p[1]))
 const base=points.filter(p=>p[1]===low)
 const corners=Array.from(new Set(base.map(p=>JSON.stringify(p)))).map(s=>JSON.parse(s))
console.log('base',start,low,corners.map(([x,y,z])=>[x,z,height(x,z)-y,soil(x,z,6,12)-y,soil(x,z,12,6)-y,burial(x,y,z)].map(q=>+q.toFixed(4))))
}
const grades=[[6,6],[6,12],[6,36],[12,6],[12,12],[12,36],[36,6],[36,12],[36,36]]
console.log('all grids',grades.map(([dx,dz])=>[dx,dz,...[...m.bases,m.gallery,m.toe].map(start=>{
 const p=Array.from({length:36},(_,j)=>point(start+Math.floor(j/3),j%3))
 const bottom=Math.min(...p.map(q=>q[1]))
 return +Math.min(...p.filter(q=>q[1]===bottom).map(([x,y,z])=>soil(x,z,dx,dz)-y)).toFixed(4)
})]))
const ctx=createCanvas(1920,1080).getContext('2d')
const rows=[]
for(const line of read('scripts/field/east/detail.csv','utf8').trim().split('\n')){
 const [name,...args]=line.split(','),[x,z,X,Z,h]=args.map(Number)
 const png=await loadImage(read(prefix+'-detail/'+name+'.png'))
 assert.equal(png.width,1920);assert.equal(png.height,1080)
 ctx.drawImage(png,0,0)
 const y=height(x,z)+h
 const dx=x-662,dz=z+1016
 const d=Math.hypot(dx,dz)
 console.log(name,'loop',Math.hypot(x-674,z+1075),'175 XZ',d,'slant to anchor',Math.hypot(d,y-entry[2]))
 if(name.endsWith('north'))rows.push(ctx.getImageData(0,0,1920,1080).data)
}
for(const [x1,z1,x2,z2]of [[1560,345,1890,555],[1570,461,1876,550],[1600,375,1726,453],[899,430,1123,602]]){
 let n=0,s=0,q=0
 for(let i=x1;i<x2;i++)for(let j=z1;j<z2;j++){
  const k=(j*1920+i)*4
  const d=Math.max(...[0,1,2].map(i=>Math.abs(rows[0][k+i]-rows[1][k+i])))
  n++;s+=d;q+=d>15
 }
 console.log([x1,z1,x2,z2],n,s/n,q/n)
}
