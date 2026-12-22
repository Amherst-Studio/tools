// Measure native 1920x1080 images taken at scripts/field/whitney/distance.csv.
// These are narrow telephoto diagnostics of a streaming boundary.
import {readFileSync as read} from 'node:fs'
import assert from 'node:assert/strict'
import {createCanvas,loadImage} from '@napi-rs/canvas'
const [dir]=process.argv.slice(2)
assert(dir,'Supply a capture directory from the five Whitney distance views')
const ctx=createCanvas(1920,1080).getContext('2d')
const summary=[]
for(const [direction,id,x,y0,y1] of [['south',10267,558,133,303],['south',10265,440,483,653],['west',10263,1122,362,445]]){
 for(const side of ['inner','outer']){
  const source=await loadImage(read(dir+'/whitney-'+side+'-'+direction+'.png'))
  assert.equal(source.width,1920)
  assert.equal(source.height,1080)
  ctx.drawImage(source,0,0)
  const p=ctx.getImageData(0,0,1920,1080).data
  const scores=[]
  for(let y=y0;y<=y1;y++){
   function L(dx){
    const k=4*(y*1920+x+dx)
    return .213*p[k]+.715*p[k+1]+.072*p[k+2]
   }
   const flank=[-8,-7,-6,6,7,8].reduce((sum,d)=>sum+L(d)/6,0)
   const line=Math.min(...[-4,-3,-2,-1,0,1,2,3].map(d=>(L(d)+L(d+1))/2))
   scores.push(flank-line)
  }
  const contrast=+scores.sort((a,b)=>a-b)[scores.length>>1].toFixed(2)
  const covered=+(scores.filter(x=>x>=9).length/scores.length).toFixed(3)
  summary.push({id,direction,side,contrast,covered})
 }
}
console.log(JSON.stringify(summary))
for(const row of summary){
 const pass=row.contrast>=12&&row.covered>.7
 const historicalGap=process.argv.includes('--historical')&&row.side==='outer'
 assert.equal(pass,!historicalGap,'Review pole '+JSON.stringify(row))
}
