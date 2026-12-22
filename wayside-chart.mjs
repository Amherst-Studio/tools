// Each pair uses one native camera and both complete 16:9 frames.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const pairs=[
  ['Belchertown Road','The wires follow the street past the houses and across the hill.',
    'Sidewalks','before/belchertownreturn','Wayside','v3/belchertownreturn'],
  ['South East Street','The trees grow away from the wires along the wooded slope.',
    'Sidewalks','south-before/drive','Wayside','south-after/drive'],
  ['East Pleasant Street','The streetlight lens warms as the daylight fades.',
    'Wayside    /    Day','v3/pleasantlamp','Wayside    /    Sunset','v3/lamp-evening']
]
const w=864,h=486,margin=54,gap=24,header=141,row=h+133
const canvas=createCanvas(2*(margin+w)+gap,header+row*pairs.length+4)
const g=canvas.getContext('2d'),ink='#20392e',secondary='#536c5e',accent='#9e4228'
g.fillStyle='#f7f5ec'
g.fillRect(0,0,canvas.width,canvas.height)
function label(str,x,y,size,bold=false,color=ink,end=canvas.width-margin){
  g.font=(bold?'bold ':'')+size+'px "Helvetica Neue", Arial, sans-serif'
  assert(g.measureText(str).width+x<=end)
  g.fillStyle=color
  g.fillText(str,x,y)
}
label('THE LONG WAY HOME     /     AMHERST, MASSACHUSETTS',margin,46,19,true,secondary)
label('Along the roadside',margin,111,57,true)
label('Mac game captures     /     1920 × 1080',1392,104,22,false,secondary)
for (const [i,[road,description,...sides]] of pairs.entries()){
  const y=header+row*i
  g.fillStyle='#c7d0c4'
  g.fillRect(margin,y,canvas.width-2*margin,2)
  label(road,margin,y+45,32,true,ink,margin+338)
  label(description,margin+338,y+44,24)
  for(let j=0;j<2;j++){
    const x=margin+j*(w+gap)
    label(sides[2*j],x,y+84,22,true,j===0?secondary:accent)
    const image=await loadImage('output/wayside-'+sides[2*j+1]+'.png')
    assert(image.width===1920&&image.height===1080)
    g.drawImage(image,x,y+100,w,h)
  }
}
writeFileSync('output/wayside-study/compare.png',canvas.toBuffer('image/png'))
