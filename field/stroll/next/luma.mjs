// Sample only local light levels within TOA09 frames, no stored image output.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const [x,z,a]=process.argv.slice(2).map(Number)
const tiles={},files={}
const centers=[]
for(let i=-10;i<=13;i+=.25)for(let j=-10;j<=7;j+=.25){
 const X=x+i*Math.cos(a)-j*Math.sin(a),Z=z+i*Math.sin(a)+j*Math.cos(a)
 const u=Math.floor((X/82350-72.515+180)/360*524288*256)
 const v=Math.floor((1-Math.asinh(Math.tan(Math.PI/180*(42.39-Z/111090)))/Math.PI)*262144*256)
 const key=Math.floor(u/256)+'-'+Math.floor(v/256)+'.jpg'
 if(!(key in tiles)){
  const bytes=readFileSync('.cache/road-survey/'+key)
  files[key]=createHash('sha256').update(bytes).digest('hex')
  const ctx=createCanvas(256,256).getContext('2d')
  ctx.drawImage(await loadImage(bytes),0,0)
  tiles[key]=ctx.getImageData(0,0,256,256).data
 }
 const k=((v%256)*256+u%256)*4,rgb=tiles[key]
 centers.push([i,j,Math.round(.2126*rgb[k]+.7152*rgb[k+1]+.0722*rgb[k+2])])
}
console.log(JSON.stringify({files,centers}))
