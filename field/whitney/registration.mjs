// Called in memory by registration.py. Local cache only.
import assert from 'node:assert/strict'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'

const expected=JSON.parse(readFileSync(new URL('registration.json',import.meta.url))).source.ortho.sha256
const canvas=createCanvas(512,256).getContext('2d')
for(let i=0;i<2;i++){
   const name=(156546+i)+'-193876.jpg'
   const bytes=readFileSync('.cache/strong-town/'+name)
   assert.equal(createHash('sha256').update(bytes).digest('hex'),expected[name],name)
   const im=await loadImage(bytes)
   assert.equal(im.width,256)
   assert.equal(im.height,256)
   canvas.drawImage(im,i*256,0)
}
const x=Array.from({length:512},(_,i)=>((156546+(i+.5)/256)/524288*360-180+72.515)*82350)
const z=Array.from({length:256},(_,j)=>(42.39-Math.atan(Math.sinh(Math.PI*(1-2*(193876+(j+.5)/256)/524288)))*180/Math.PI)*111090)
const rgba=canvas.getImageData(0,0,512,256).data
const contrast=Array.from({length:512*256},(_,i)=>rgba[4*i]-rgba[4*i+2])
process.stdout.write(JSON.stringify({x,z,contrast}))
