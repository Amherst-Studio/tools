// Compare elevated north porch cap in its corrected and former orientations.
import {readFileSync as read} from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
const prefix=process.argv[2]
assert(prefix,'Specify capture prefix')
const W=1920,H=1080,ctx=createCanvas(W,H).getContext('2d')
const image=await loadImage(read(prefix+'-roofs/whitney-north-hip.png'))
assert(image.width===W&&image.height===H)
ctx.drawImage(image,0,0)
const d=ctx.getImageData(0,0,W,H).data
// Projected from local u 10.189 and cap h 1.475 relative to -3.3011 m.
// Correct run v -1.3 to -.4. Former run v .3 to 1.2 into yard.
// Sample 3-by-3 median of the weakest channel over the painted cap.
const cap=[[918,775],[915,779],[912,784],[909,789],[906,793],[903,798],[900,803],[897,808],[894,813],[891,818]]
const wrong=[[868,853],[865,858],[862,864],[858,869],[855,874],[851,880],[848,885],[844,891],[841,896],[837,902]]
function sample(points){
 return points.map(([x,y])=>{
   let values=[]
   for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
    let k=4*(x+i+(y+j)*W)
    values.push(Math.min(d[k],d[k+1],d[k+2]))
   }
   return values.sort((a,b)=>a-b)[4]
 })
}
const expected=sample(cap),former=sample(wrong)
const seated=expected.filter(v=>v>140).length,overhang=former.filter(v=>v>125).length
console.log({expected,former,seated,overhang})
assert(seated>=9&&overhang===0,'Check southeast porch rail in whitney-north-hip')

