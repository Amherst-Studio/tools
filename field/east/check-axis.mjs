// Measure the principal dark leaf framed by bright casing in the locked
// entrance camera. It should sit on the historic walkway axis at x=960.
// Fixed shaded daytime shots only. Not an address or collision test.
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {join} from 'node:path'
import {createCanvas,loadImage} from '@napi-rs/canvas'
const [path,...args]=process.argv.slice(2)
assert(path&&!args.length,'Supply the views capture folder or --control')
const control=path==='--control'
const dir=control?'output/east-before-views':path
const W=1920,H=1080
const ctx=createCanvas(W,H).getContext('2d')
const img=await loadImage(read(join(dir,'east-door.png')))
assert.deepEqual([img.width,img.height],[W,H])
ctx.drawImage(img,0,0)
const data=ctx.getImageData(0,0,W,H).data
function quantile(a,t=.5){return a.sort((a,b)=>a-b)[Math.floor(a.length*t)]}
function strip(x,y0=411,y1=681){
 const a=[]
 for(let y=y0;y<=y1;y+=2){
    const i=4*(y*W+x)
    a.push(.2126*data[i]+.7152*data[i+1]+.0722*data[i+2])
 }
 // Ignore the small handle, reflective slivers and thin transoms.
 return quantile(a,.32)
}
const profile=Array.from({length:W},(_,x)=>strip(x))
const sample=(l,w=12)=>quantile(profile.slice(l,l+w))
const options=[]
for(let left=735;left<1420;left++){
 if(profile[left]>=96||profile[left-1]<96)continue
 for(let r=left+126;r<=left+278;r++){
    if(profile[r]<96||profile[r-1]>=96)continue
    const leaf=profile.slice(left,r)
    const mid=quantile(leaf),sideL=sample(left-14),sideR=sample(r+2)
    const fraction=leaf.filter(v=>v<96).length/leaf.length
    if(fraction<.8||Math.min(sideL,sideR)-mid<28)continue
    options.push({left,right:r-1,width:r-left,center:(left+r-1)*.5,contrast:+(Math.min(sideL,sideR)-mid).toFixed(2),fraction:+fraction.toFixed(4)})
 }
}
options.sort((a,b)=>b.width*b.fraction-a.width*a.fraction)
const best=options[0]
assert(best,'No framed aperture found at eye height')
const error=best.center-960
console.log(JSON.stringify({dir,...best,offsetPixels:error}))
if(control)assert(Math.abs(best.center-1342)<6,'Ridgewalk entrance changed')
else assert(Math.abs(error)<12,'Entrance off the new walk center by at least 12 pixels')

