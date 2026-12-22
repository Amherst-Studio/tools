import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
let files={}, samples=[]
for(let i of [156544,156545])for(let j of [193833,193834]){
 const name=i+'-'+j+'.jpg',bytes=readFileSync('.cache/road-survey/'+name),img=await loadImage(bytes)
 files[name]=createHash('sha256').update(bytes).digest('hex')
 const ctx=createCanvas(256,256).getContext('2d');ctx.drawImage(img,0,0)
 const rgba=ctx.getImageData(0,0,256,256).data
 for(let r=0;r<256;r++)for (let c=0;c<256;c++){
  const x=(360*(i+(c+.5)/256)/524288-180+72.515)*82350
  const z=(42.39-180/Math.PI*Math.atan(Math.sinh(Math.PI*(1-(j+(r+.5)/256)/262144))))*111090
  if(Math.abs(x-485.9)>21||Math.abs(z+1345.3)>21)continue
  const k=(r*256+c)*4, l=.2126*rgba[k]+.7152*rgba[k+1]+.0722*rgba[k+2]
  samples.push([x,z,l])
 }
}
console.log(JSON.stringify({files,samples}))
