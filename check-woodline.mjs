// Compare matching cameras 3 mm to either side of the same handoff.
// Water, temporal antialiasing, moving traffic and leaves may also change.
import fs from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
const W=1920,H=1080,c=createCanvas(W,H),ctx=c.getContext('2d')
const views=new Map(fs.readFileSync('scripts/distance-views.csv','utf8').trim().split('\n').map(row=>{
  const [key,...fields]=row.split(',');return [key,fields.map(Number)]
}))
async function data(folder,label){
 const img=await loadImage('output/'+folder+'/'+label+'.png')
 assert.equal(img.width,W);assert.equal(img.height,H)
 ctx.drawImage(img,0,0);return ctx.getImageData(0,0,W,H).data
}
const names=[...views.keys()].filter(k=>k.endsWith('-a')).map(k=>k.slice(0,-2))
assert.equal(names.length,7)
for(const folder of process.argv.slice(2)){
 console.log(folder+'   6 mm across a 144 m cell line')
 console.log('Camera       mean RGB    above 32   largest 64px square    top-left')
 for(const name of names){
   const one=views.get(name+'-a'),two=views.get(name+'-b')
   assert(Math.abs(.006-Math.hypot(one[0]-two[0],one[1]-two[1]))<.0001)
   assert(one.slice(0,2).some((v,k)=>Math.floor(v/144)!==Math.floor(two[k]/144)))
   assert.deepEqual(one.slice(2),two.slice(2))
   const a=await data(folder,name+'-a'),b=await data(folder,name+'-b')
   let n=0,err=0,best=0,where='-'
   const bins=new Uint16Array(30*17)
   for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const i=4*(x+y*W),r=Math.abs(a[i]-b[i]),g=Math.abs(a[i+1]-b[i+1]),d=Math.abs(a[i+2]-b[i+2])
      err+=r+g+d
      if(Math.max(r,g,d)<=32)continue
      n++
      const v=++bins[(x>>6)+(y>>6)*30]
      if(v>best){best=v;where=(x&~63)+','+(y&~63)}
   }
   console.log(name.padEnd(13),(err/(3*W*H)).toFixed(3).padStart(6),String(n).padStart(10),String(best).padStart(16),where.padStart(17))
 }
}
