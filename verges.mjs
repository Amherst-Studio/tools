// Composite the same ground as the 7x7 active window, in the valley atlas.
// Pages are north-first. The JPEG is bottom-up to match Unity's UV origin.
// Pass raw bytes to avoid a second JPEG compression of the outer valley.
import {openSync,readSync,closeSync,readFileSync as read,writeFileSync as write,statSync,mkdirSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {assets,packetRoot,locations,survey,manifest} from './verge-cells.mjs'

const n=8192,side=256
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(v,b))
const set=new Set(locations)
const page=Buffer.alloc(side*side*4)
const stats={pages:0,texels:0,paths:0,stripes:0,covered:[]}
export function verifyPages(){
 assert.equal(read(survey+'/source.json','utf8'),manifest(),'Stale street survey. Rerun scripts/survey-verges.sh with the matching build.')
 assert.deepEqual(read(survey+'/cells.csv','utf8').trim().split('\n'),locations)
 assert.equal(statSync(survey+'/base.rgba').size,locations.length*page.length)
}
// Exact box filter even at the 6 m and 12 m spacings. The kernel only
// depends on the axis scale. Work in approximately linear light.
const kernels=new Map()
function kernel(w){
 if(!kernels.has(w)){
   const step=side/w
   kernels.set(w,Array.from({length:w},(_,i)=>{
     const lo=i*step,hi=(i+1)*step,s=[]
     for(let k=Math.floor(lo);k<hi&&k<side;k++)s.push([k,(Math.min(k+1,hi)-Math.max(k,lo))/step])
     return s
   }))
 }
 return kernels.get(w)
}
const row=new Float32Array(128*256*3)
function place(bytes,i,j,east,south,crop){
 const x0=Math.round(east(i*144)),y0=Math.round(south(j*144))
 const w=Math.round(east((i+1)*144))-x0,h=Math.round(south((j+1)*144))-y0
 assert(x0>=0&&y0>=0&&x0+w<=n&&y0+h<=n)
 assert([12,24,128].includes(w)&&[12,24,128].includes(h))
 const kx=kernel(w),ky=kernel(h)
 const l=set.has([i-1,j].join()),r=set.has([i+1,j].join()),t=set.has([i,j-1].join()),b=set.has([i,j+1].join())
 for(let z=0;z<side;z++)for(let x=0;x<w;x++){
   let R=0,G=0,B=0
   for(const [col,mul] of kx[x]){
     const a=4*(z*side+col)
     R+=page[a]**2*mul;G+=page[a+1]**2*mul;B+=page[a+2]**2*mul
   }
   const k=(z*w+x)*3
   row[k]=R;row[k+1]=G;row[k+2]=B
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   // Fade only at the edge of the measured coverage, never between pages.
   let a=clamp(8*Math.min(l?1:(x+.5)/w,r?1:(w-x-.5)/w,t?1:(y+.5)/h,b?1:(h-y-.5)/h))
   a=a*a*(3-2*a)
   let R=0,G=0,B=0
   for(const [z,mul] of ky[y]){
     const k=(z*w+x)*3
     R+=row[k]*mul;G+=row[k+1]*mul;B+=row[k+2]*mul
   }
   // A local update is addressed in atlas texels, south increasing.
   if(crop&&(x0+x<crop.x||x0+x>=crop.x+crop.w||y0+y<crop.y||y0+y>=crop.y+crop.h))continue
   const k=crop?4*((crop.h-1-y0-y+crop.y)*crop.w+x0+x-crop.x):((n-1-y0-y)*n+x0+x)*4
   bytes[k]=a*Math.sqrt(R)+(1-a)*bytes[k]
   bytes[k+1]=a*Math.sqrt(G)+(1-a)*bytes[k+1]
   bytes[k+2]=a*Math.sqrt(B)+(1-a)*bytes[k+2]
 }
 stats.pages++;stats.texels+=w*h
}
export function surveyStreets(bytes,east,south,crop=null){
 if(crop){
   assert.equal(bytes.length,crop.w*crop.h*4)
   assert(crop.cells.every(key=>set.has(key)))
   assert(crop.x>=east(-3024)&&crop.x+crop.w<=east(3024))
   assert(crop.y>=south(-3744)&&crop.y+crop.h<=south(3168))
 }
 const f=openSync(survey+'/base.rgba','r')
 for(const key of crop?.cells??locations){
   assert.equal(readSync(f,page,0,page.length,null),page.length)
   const [i,j]=key.split(',').map(Number)
   place(bytes,i,j,east,south,crop)
 }
 closeSync(f)
 // Thin painted lines need area coverage. Rasterize in atlas space, not
 // local page space, so triangles crossing a page boundary stay intact.
 const left=crop?.x??Math.round(east(-3024)),top=crop?.y??Math.round(south(-3744))
 const w=crop?.w??42*128,h=crop?.h??48*128
 const mask=new Uint16Array(w*h)
 const colors=[[179,165,146],[223,169,52],[145,103,81],[76,77,84],
               [231,222,207],[248,181,42],[89,85,85],[161,155,142]]
 function triangle(id,x0,y0,x1,y1,x2,y2){
   if(y1<y0){let x=x1,y=y1;x1=x0;y1=y0;x0=x;y0=y}
   if(y2<y0){let x=x2,y=y2;x2=x0;y2=y0;x0=x;y0=y}
   if(y2<y1){let x=x2,y=y2;x2=x1;y2=y1;x1=x;y1=y}
   if(y2-y0<1e-6)return
   const end=Math.min(h*8,Math.ceil(y2*8-.5))
   const slope=(x2-x0)/(y2-y0)
   for(let s=Math.max(0,Math.ceil(y0*8-.5));s<end;s++){
     const y=(s+.5)/8
     const p=x0+(y-y0)*slope
     const q=y<y1?x0+(y-y0)*(x1-x0)/(y1-y0):x1+(y-y1)*(x2-x1)/(y2-y1)
     const a=Math.max(0,Math.min(p,q)),b=Math.min(w,Math.max(p,q))
     for(let x=a|0;x<b;x++){
       const k=(s>>3)*w+x
       const weight=Math.round(1024*(Math.min(x+1,b)-Math.max(x,a)))
       const old=mask[k]
       if(weight<=0)continue
       const code=(old&8191)>weight?old>>13:id
       mask[k]=(code<<13)|Math.min(8191,(old&8191)+weight)
     }
   }
 }
 function apply(){
   let total=0
   for(let k=0;k<mask.length;k++){
     const m=mask[k]
     if(!m)continue
     total++
     const y=(k/w)|0,x=k-y*w,offset=crop?4*((h-1-y)*w+x):4*((n-1-top-y)*n+left+x)
     const c=colors[m>>13],a=(m&8191)/8191
     for(let l=0;l<3;l++)bytes[offset+l]=Math.sqrt(bytes[offset+l]**2*(1-a)+c[l]**2*a)
   }
   mask.fill(0);stats.covered.push(total)
 }
 const dx=left-Math.round(east(-3024)),dy=top-Math.round(south(-3744))
 const tx=x=>(x+3024)/1.125-dx,ty=z=>(z+3744)/1.125-dy
 const table=JSON.parse(read(packetRoot+'index.bin')),world=read(packetRoot+'world.bin')
 let westFaces=0
 const tracks=new Map([[-6,0],[-7,1],[-17,0],[-18,2],[-19,0],[-28,0],[-30,3]])
 for(let j=-27;j<=22;j++)for(let i=-22;i<=21;i++){
   // Include neighboring owners of cross-tile walk triangles.
   if(crop&&(tx(i*144)>w+128||tx((i+1)*144)<-128||ty(j*144)>h+128||ty((j+1)*144)<-128))continue
   const range=table[[i,j]]
   if(!range)continue
   const [offset,length]=range
   const raw=inflateSync(world.subarray(offset,offset+length))
   const geo=raw.subarray(4+raw.readUInt32LE()+288*288*4),half=geo.length/2
   assert.equal(half%36,0)
   for(let k=0;k<half;k+=36){
     const tag=geo.readFloatLE(half+k)
     let id=tracks.get(tag)
     if(crop?.west&&i===0&&j===2&&tag===-32){
       // SWALK 7330 uses world-space asphalt UVs. Skip the slab's tiny
       // control joints in the same slot, which use pad-local UVs.
       const u=(.8*geo.readFloatLE(k)+.6*geo.readFloatLE(k+8))/4.75
       if(Math.abs(geo.readFloatLE(half+k+4)-u)<1e-5){id=3;westFaces++}
     }
     if(id===undefined)continue
     triangle(id,tx(geo.readFloatLE(k)),ty(geo.readFloatLE(k+8)),
       tx(geo.readFloatLE(k+12)),ty(geo.readFloatLE(k+20)),
       tx(geo.readFloatLE(k+24)),ty(geo.readFloatLE(k+32)))
     stats.paths++
   }
 }
 if(crop?.west)assert.equal(westFaces,1144,'Review west walk overlap with slab')
 apply()
 const paint=read(packetRoot+'paint.bin')
 const flatPaint=process.argv.includes('--flat-paint')
 for(const [i,j,start,size] of flatPaint?JSON.parse(read(assets+'RoadRules.json')).index:[]){
   if(i< -22||i>21||j< -27||j>22)continue
   assert.equal(size%13,0)
   const a=tx(i*144-4),b=ty(j*144-4)
   for(let p=start;p<start+size;p+=13){
     const kind=paint[p];assert(kind<=3)
     triangle(4+kind,a+paint.readUInt16LE(p+1)/450,b+paint.readUInt16LE(p+3)/450,
       a+paint.readUInt16LE(p+5)/450,b+paint.readUInt16LE(p+7)/450,
       a+paint.readUInt16LE(p+9)/450,b+paint.readUInt16LE(p+11)/450)
     stats.stripes++
   }
 }
 apply()
 if(crop)return stats
 console.log('Ground survey',stats)
 const path=flatPaint?'output/verge-study':'output/belfry-study'
 mkdirSync(path,{recursive:true})
 write(path+'/coverage.json',JSON.stringify(stats,null,2)+'\n')
}
