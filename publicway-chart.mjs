// Matched native cameras. The original full frames remain in output/.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFileSync as write} from 'node:fs'
import assert from 'node:assert/strict'
const w=864,h=486,x=50,gutter=24,top=178,space=64
const views=[
  ['eastLanding','Montague Road','The ladder crossing meets the library path. Paint stops at the crosswalk.'],
  ['lincoln','Lincoln Avenue','A narrower blacktop path follows the lawns and driveways.'],
  ['thatcher','Thatcher Road','Concrete walks turn into the side street.']
]
const canvas=createCanvas(2*(w+x)+gutter,top+views.length*(h+space)+12),g=canvas.getContext('2d')
g.fillStyle='#f6f5ee';g.fillRect(0,0,canvas.width,canvas.height)
function label(s,u,v,size,heavy=false,tint='#1b342d'){
  g.font=(heavy?'bold ':'')+size+'px "Helvetica Neue", Arial, sans-serif'
  g.fillStyle=tint;assert(g.measureText(s).width+u<=canvas.width-x);g.fillText(s,u,v)
}
label('THE LONG WAY HOME     /     AMHERST, MASSACHUSETTS',x,43,19,true,'#526f63')
label('Sidewalks and crossings',x,105,54,true)
label('Previous build    /    Branch',x,top-19,26,true)
label('New build    /    Sidewalks',x+w+gutter,top-19,26,true)
for(const [i,[name,place,description]] of views.entries()){
 const y=top+i*(h+space)
 for(const [j,folder] of [i===0?'close-before':'before','v3'].entries()){
   const image=await loadImage('output/publicways-'+folder+'/'+name+'.png')
   assert(image.width===1920&&image.height===1080)
   g.drawImage(image,x+j*(w+gutter),y,w,h)
 }
 label(place,x,y+h+37,24,true);label(description,x+251,y+h+37,23)
}
write('output/publicways-study/compare.png',canvas.toBuffer('image/png'))
