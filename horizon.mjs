// A canopy and surface sample for every 12 m, aligned with 144 m cells.
// Keep the water mask in the same geometry as the close ground.
import {islandMask} from './water-tiles.mjs'
import fs from 'node:fs'
import {inflateSync} from 'node:zlib'
import {createCanvas} from '@napi-rs/canvas'
import map from '../src/map.json' with {type:'json'}
import {random} from '../src/geo.js'
const tiles=JSON.parse(fs.readFileSync('native/data/cover.json'))
const source=fs.readFileSync('native/data/cover.bin'),r=random(8719)
const w=218*12,h=150*12,colors=Buffer.alloc(w*h*4)
const lake=createCanvas(w,h).getContext('2d')
lake.scale(1/12,1/12);lake.translate(72*144,59*144)
for(const [kind,p] of map.areas)if(kind==='lake'){
 lake.beginPath()
 for(let i=0;i<p.length;i+=2)lake.lineTo(p[i],p[i+1])
 lake.fill()
}
lake.fillStyle="#ff0000"
islandMask(lake)
const water=lake.getImageData(0,0,w,h).data
const fields=[133,140,76],broadleaf=[66,89,45],needle=[44,73,47]
const palette={2:[122,117,109],5:fields,6:[156,143,84],7:[143,146,78],8:fields,9:broadleaf,10:needle,12:[87,109,51],13:[62,84,46],14:fields,15:fields,20:[161,148,114],21:[57,93,100],22:fields}
for(let j=0;j<150;j++)for(let i=0;i<218;i++){
 const ref=tiles[(i-72)+','+(j-59)]
 const a=ref&&inflateSync(source.subarray(ref[0],ref[0]+ref[1]))
 for(let v=0;v<12;v++)for(let u=0;u<12;u++){
   const at=((j*12+v)*w+i*12+u)*4
   let red=0,green=0,blue=0,height=0
   for(let b=1;b<12;b+=3)for(let d=1;d<12;d+=3){
     const k=water[at]>127?9:water[at+3]>127?21:a?.[(v*12+b)*144+u*12+d]||9
     const rgb=palette[k]||fields
     red+=rgb[0];green+=rgb[1];blue+=rgb[2]
     if(k===10)height+=17
     else if(k===9||k===13)height+=13
     else if(k===2)height+=2.5
   }
   const f=(.83+r()*.34)/16
   colors[at]=red*f;colors[at+1]=green*f;colors[at+2]=blue*f
   colors[at+3]=Math.round(height*(.79+r()*.37)*8/16)
 }
}
fs.writeFileSync('Unity/Assets/Resources/Horizon.bytes',colors)
console.log(w,h,colors.length)
