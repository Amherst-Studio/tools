// Inspection only. Verify bright transverse runs against adjacent pixels.
// No inference about present-day traffic rules follows from brightness.
import site from './harvard.json' with {type:'json'}
import {join} from 'node:path'
import {readFileSync as read} from 'node:fs'
import {createHash} from 'node:crypto'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
const folder=process.argv[2]??'.cache/strong-town'
const g=createCanvas(256,256).getContext('2d')
const mean=a=>a.reduce((a,b)=>a+b,0)/a.length
for(let tile of site.source.aerial.stripes){
 const src=read(join(folder,tile.column+'-193876.jpg'))
 assert.equal(createHash('sha256').update(src).digest('hex'),tile.sha256)
 const image=await loadImage(src)
 assert(image.width===256&&image.height===256)
 g.drawImage(image,0,0)
 const frame=g.getImageData(0,0,256,256).data
 const light=(x,y)=>{
   const k=(y*256+x)*4
   return .2126*frame[k]+.7152*frame[k+1]+.0722*frame[k+2]
 }
 const X=[],Z=[],line=[],other=[]
 for(let [x,a,b] of tile.pixelRuns)for(let y=a;y<=b;y++){
   X.push(((tile.column+(x+.5)/256)/524288*360-180+72.515)*82350)
   Z.push((42.39-Math.atan(Math.sinh(Math.PI*(1-2*(193876+(y+.5)/256)/524288)))*180/Math.PI)*111090)
   line.push(light(x,y))
   other.push(mean([-4,4].map(dx=>light(x+dx,y))))
 }
 const center=[mean(X),mean(Z)],delta=mean(line)-mean(other)
 assert(center.every((x,i)=>Math.abs(x-tile.approximateCenter[i])<.2))
 assert(delta>18)
 console.log(tile.column,'column, bright run',X.length,'px, center',center.map(x=>x.toFixed(2)), 'luma above ±4px samples',delta.toFixed(1))
}
