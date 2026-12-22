// Pack gloss and micro normals following HDRP's R/G/B/A detail channel convention.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import fs from 'node:fs'
const size=2048,canvas=createCanvas(size,size),g=canvas.getContext('2d')
async function read(name){g.drawImage(await loadImage('.cache/art/'+name+'.jpg'),0,0,size,size);return g.getImageData(0,0,size,size)}
let base=await read('worn_asphalt_Diffuse'),normal=await read('worn_asphalt_nor_gl')
let avg=0
const b=base.data,n=normal.data
for(let i=0;i<b.length;i+=4)avg+=b[i+1]/(size*size)
for(let i=0;i<b.length;i+=4){
 let d=b[i+1]-avg
 b[i]=Math.max(2,Math.min(173,126+d*2.5));b[i+1]=n[i+1]
 b[i+2]=128-d*.47;b[i+3]=n[i]
}
g.putImageData(base,0,0)
fs.writeFileSync('Unity/Assets/Resources/PavementDetail.png',canvas.toBuffer('image/png'))
console.log('Mean intensity',avg)
