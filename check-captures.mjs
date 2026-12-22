// Guard the automated tour against blank offscreen readbacks. The file
// dimensions alone don't show whether the Metal camera rendered anything.
import {loadImage,createCanvas} from '@napi-rs/canvas'
import {readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const thumb=createCanvas(120,68),ctx=thumb.getContext('2d')
for(const dir of process.argv.slice(2)){
 const png=readdirSync('output/'+dir).filter(p=>p.endsWith('.png'))
 assert(png.length,'no captures in '+dir)
 for(const filename of png){
  const image=await loadImage('output/'+dir+'/'+filename)
  assert(image.width===1920&&image.height===1080,filename+' resolution')
  ctx.drawImage(image,0,0,120,68)
  const rgba=ctx.getImageData(0,0,120,68).data
  let lo=255,hi=0,magenta=0
  for(let j=0;j<rgba.length;j+=4){
   let Y=rgba[j]*.2126+rgba[j+1]*.7152+rgba[j+2]*.0722
   lo=Math.min(lo,Y);hi=Math.max(hi,Y)
   // A missing Unity shader can render a vivid pink surface in an
   // otherwise valid image, even when the build status says success.
   if(rgba[j]>116&&rgba[j+2]>90&&rgba[j+1]<.35*Math.min(rgba[j],rgba[j+2]))magenta++
  }
  assert(hi-lo>8,'empty capture '+dir+'/'+filename)
  assert(magenta<.018*thumb.width*thumb.height,'inspect possible shader failure in '+dir+'/'+filename)
 }
 console.log(dir,png.length,'nonblank 1920 x 1080 camera captures')
}
