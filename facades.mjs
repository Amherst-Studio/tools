// Siding and asphalt shingles for the sixteen modular houses. Use their
// original paint and roof colors so both editions share the same palette.
import {createCanvas} from '@napi-rs/canvas'
import fs from 'node:fs'
import {random} from '../src/geo.js'
const kit=fs.readFileSync('native/data/kit.bin'),draw=createCanvas(2048,2048),g=draw.getContext('2d')
const rand=random(371998),color=(rgb,shade)=>'rgb('+rgb.map(v=>Math.min(255,Math.round(v*shade))).join(',')+')'
for(let k=0,id=0;k<kit.length;id++){
 const size=kit.readUInt32LE(k);k+=4
 const raw=new Float32Array(kit.buffer,kit.byteOffset+k,size/4)
 k+=size
 if(id<24||id>=40)continue
 function rgb(vertex){
  let n=raw.length/2+vertex*3
  return Array.from(raw.slice(n,n+3)).map(v=>255*(1.055*v**(1/2.4)-.055))
 }
 const base=rgb(36),roof=rgb(75)
 g.save();g.translate((id%4)*512,Math.floor((id-24)/4)*512)
 g.beginPath();g.rect(0,0,512,512);g.clip()
 for(let i=0;i<52;i++){
   let y=i*5
   g.fillStyle=color(base,.92+.09*rand());g.fillRect(0,y,512,5)
   g.fillStyle='#190f1344';g.fillRect(0,y,512,1)
   g.fillStyle='#fff7d624';g.fillRect(0,y+4,512,1)
   for(let n=0;n<7;n++){
     g.fillStyle='#492a1818';g.fillRect(rand()*512,y+1+rand()*2,rand()*26,1)
   }
 }
 for(let j=0;j<43;j++){
   for(let i=-1;i<38;i++){
     let x=14*i+(j%2)*7,y=256+j*6
     g.fillStyle=color(roof,.71+rand()*.57);g.fillRect(x,y,14,6)
     g.fillStyle='#100f164e';g.fillRect(x,y,14,1);g.fillRect(x,y,1,6)
     g.fillStyle='#ffffff13';g.fillRect(x,y+5,14,1)
     for(let n=0;n<5;n++)g.fillRect(x+rand()*12,y+rand()*4,1,1)
   }
 }
 g.restore()
}
fs.writeFileSync('Unity/Assets/Resources/facades.png',draw.toBuffer('image/png'))
