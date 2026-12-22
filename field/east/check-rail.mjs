// Six exposed baluster ends in the EastbankTrial stair-climb shot, sampled
// with a 5x5 median. Compare with adjacent paint along the same upper rail.
// node scripts/field/east/check-rail.mjs output/eastbank-release-climb
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {join} from 'node:path'
import {createCanvas,loadImage} from '@napi-rs/canvas'
const [dir,...args]=process.argv.slice(2)
assert(dir&&!args.length,'Supply the native climb capture directory')
const run=read(join(dir,'run.txt'),'utf8')
assert(/AMHERST device .* Metal 1920x1080 offscreen=True/.test(run))
assert(/AMHERST East climb passed 226 samples 12 views 10 level checks/.test(run))
const W=1920,H=1080
const img=await loadImage(read(join(dir,'east-back-034.png')))
assert.deepEqual([img.width,img.height],[W,H])
const ctx=createCanvas(W,H).getContext('2d')
ctx.drawImage(img,0,0)
const data=ctx.getImageData(0,0,W,H).data
function brightness(x,y){
 const a=[]
 for(let j=y-2;j<=y+2;j++)for(let i=x-2;i<=x+2;i++){
    const p=4*(W*j+i)
    a.push(.2126*data[p]+.7152*data[p+1]+.0722*data[p+2])
 }
 return +a.sort((x,y)=>x-y)[12].toFixed(2)
}
const rows=[]
for(const [y,left,right] of [[730,722,1198],[790,712,1208],[852,700,1220]]){
 for(const [side,x,dx] of [['left',left,-4],['right',right,4]]){
    const sample=brightness(x,y),before=brightness(x-dx,y-21),after=brightness(x+dx,y+21)
    const ratio=+(2*sample/(before+after)).toFixed(3)
    rows.push({side,x,y,sample,before,after,ratio,ok:Math.min(before,after)>95&&sample>85&&ratio>.65})
 }
}
console.log(JSON.stringify({dir,rows}))
assert(rows.every(r=>r.ok),'Uncovered baluster tips in rear stair handrails, or unexpected camera/lighting')

