// Control points in the two 1080p uphill views. The original diagonal
// members projected through both ends of four consecutive step surfaces.
// Require the corresponding plank samples to carry at least ~60% of the
// brightness of the middle of that same tread. This is a visual check in
// fixed daylight, not a claim about physical collision or actual ownership.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFileSync as read} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const [dir,...extra]=process.argv.slice(2)
assert(dir&&!extra.length,'Supply one set of rear views')
const width=1920,height=1080,ctx=createCanvas(width,height).getContext('2d')
const samples={
 7761:[[918,827,1095],[823,842,1079],[745,853,1068],[680,863,1056]],
 7764:[[808,829,1090],[726,837,1083],[657,844,1076],[597,849,1072]]
}
const results=[]
for(const [id,rows] of Object.entries(samples)){
 const img=await loadImage(read(join(dir,'ridge-'+id+'-up.png')))
 assert.deepEqual([img.width,img.height],[width,height])
 ctx.drawImage(img,0,0)
 const frame=ctx.getImageData(0,0,width,height).data
 function luminance(x,y){
    const levels=[]
    for(let dy=-1;dy<=1;dy++)for(let dx=-3;dx<=3;dx++){
      const j=4*((y+dy)*width+x+dx)
      levels.push(.2126*frame[j]+.7152*frame[j+1]+.0722*frame[j+2])
    }
    return +levels.sort((a,b)=>a-b)[10].toFixed(2)
 }
 for(const [y,l,r] of rows){
   const left=luminance(l,y),right=luminance(r,y),mid=luminance(960,y)
   const ok=mid>42&&Math.min(left,right)>=.60*mid
   results.push({id,y,left,mid,right,ok})
 }
}
console.log(JSON.stringify({dir,results}))
assert(results.every(row=>row.ok),'Dark stair penetrations visible in the rendered treads')

