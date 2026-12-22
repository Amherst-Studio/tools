// Two matched pairs from the native HDRP player. Resize the complete frames
// uniformly, without altering colour, framing, exposure or sharpness.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'

const w=864,h=486,full=1856,canvas=createCanvas(full,1286),g=canvas.getContext('2d')
g.fillStyle='#f6f5ee'
g.fillRect(0,0,full,canvas.height)
function line(text,x,y,size,bold=false,color='#193731'){
  g.fillStyle=color
  g.font=(bold?'bold ':'')+size+'px "Helvetica Neue", Arial, sans-serif'
  assert.ok(g.measureText(text).width<full-x-30)
  g.fillText(text,x,y)
}
line('THE LONG WAY HOME     /     AMHERST, MASSACHUSETTS',52,46,19,true,'#536c5c')
line('North Amherst Library',50,110,56,true)
line('Previous build    /    Valley',52,163,26,true)
line('New build    /    Branch',940,163,26,true)
for(const [i,[key,label]] of [
  ['arch','From the green     /     The old entrance, paired windows and patterned slate roof face the fork in the road.'],
  ['entry','From the parking lot     /     The cedar addition has a second entrance, a bicycle rack and a bench.']
].entries()){
  const y=182+i*546
  for(const [j,build] of [process.argv[2]||'montague-before',process.argv[3]||'montague-v2'].entries()){
    const png=await loadImage('output/'+build+'/'+key+'.png')
    assert.equal(png.width,1920)
    assert.equal(png.height,1080)
    g.drawImage(png,52+j*888,y,w,h)
  }
  line(label,52,y+h+34,23)
}
mkdirSync('output/montague-study',{recursive:true})
writeFileSync('output/montague-study/compare.png',canvas.toBuffer('image/png'))
