// Compare unmodified capture pairs across a change to mesh decoding.
// Match coarse pixels to tolerate minor rain, wind, TAA and traffic changes.
import {loadImage,createCanvas} from '@napi-rs/canvas'
import {readFileSync,readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const [before,after]=process.argv.slice(2)
const base='output/'+before+'/',next='output/'+after+'/'
// The gameplay tour also saves one user-style, timestamped postcard.
const tour=process.argv[4]==='--tour'
const captures=dir=>readdirSync(dir).filter(k=>k.endsWith('.png')&&!(tour&&/^\d{4}-\d{2}-\d{2}_/.test(k))).sort()
const files=captures(base)
assert.equal(files.length,tour?24:13)
assert.deepEqual(files,captures(next))
const ctx=createCanvas(240,135).getContext('2d')
async function pixels(path){
 const im=await loadImage(path)
 assert.equal(im.width,1920);assert.equal(im.height,1080)
 ctx.drawImage(im,0,0,240,135)
 return ctx.getImageData(0,0,240,135).data
}
for(const name of files){
 // drive.png is triggered by 210 updates, a different distance at each
 // frame rate. Compare it only if the trace also puts the cameras together.
 if(tour&&name==='drive.png'){
   const end=path=>readFileSync(path+'start.csv','utf8').trim().split('\n').at(-1).split(',').map(Number)
   const a=end(base),b=end(next)
   const d=Math.hypot(a[0]-b[0],a[1]-b[1])
   assert(Number.isFinite(d)&&d<3,'inspect playback distance')
   if(d>.05){
     console.log(name,'cars are',d.toFixed(3),'m apart, compare bend-west.png in staging-views.csv at a fixed pose')
     continue
   }
 }
 const a=await pixels(base+name),b=await pixels(next+name)
 let err=0,changed=0
 for(let i=0;i<a.length;i+=4){
   let d=(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]))/3
   err+=d
   if(d>19)changed++
 }
 const avg=err*4/a.length,fraction=changed*4/a.length
 console.log(name,'mean absolute channel difference',avg.toFixed(3),'/255, above 19:',(100*fraction).toFixed(2)+'%')
 assert(avg<5&&fraction<.05,'Inspect surface change in '+name)
}
