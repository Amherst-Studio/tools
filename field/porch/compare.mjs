// Pair the lossless player frames without resampling. The cameras and exposure
// match, so a reviewer can inspect one property at both sides of the cutoff.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
const out=process.argv[2]
assert(out&&/^output\/[a-z0-9-]+$/.test(out))
mkdirSync(out)
for(const end of ['north','east']){
 const frames=[]
 for(const set of ['before','release']){
  const src='output/porchlight-'+set+'-loop'
  assert(readFileSync(src+'/game.log','utf8').includes(set==='before'?'Amherst Eastbank.app/':'Amherst Porchlight.app/'))
  for(const side of ['in','out']){
   const img=await loadImage(readFileSync(src+'/lane-loop-'+side+'-'+end+'.png'))
   assert(img.width===1920&&img.height===1080)
   frames.push(img)
  }
 }
 const [x,y,w,h]=end==='north'?[486,126,890,774]:[239,60,1152,952]
 const canvas=createCanvas(2*w+76,2*h+272),p=canvas.getContext('2d')
 p.fillStyle='#102826';p.fillRect(0,0,canvas.width,canvas.height)
 p.fillStyle='#fffdf1';p.font='bold 44px "Helvetica Neue", sans-serif'
 p.fillText('175 Cherry Lane',32,65)
 p.textAlign='right';p.fillStyle='#ccdbcc';p.font='28px "Helvetica Neue", sans-serif'
 p.fillText('20 cm across the draw distance   /   From the '+end,canvas.width-32,62)
 p.textAlign='left'
 for(const [i,img] of frames.entries()){
   const col=i%2,row=Math.floor(i/2)
   const left=32+col*(w+12),top=164+row*(h+76)
   p.drawImage(img,x,y,w,h,left,top,w,h)
   p.fillStyle=row?'#99e8cd':'#fcd09c';p.font='bold 29px "Helvetica Neue", sans-serif'
   p.fillText(row?'Porchlight':'Eastbank',left,top-20)
   p.fillStyle='#f4f6ef';p.textAlign='right';p.font='27px "Helvetica Neue", sans-serif'
   p.fillText(col?'795.1 m':'794.9 m',left+w,top-20);p.textAlign='left'
   const ref=createCanvas(w,h).getContext('2d')
   ref.drawImage(img,-x,-y)
   assert(Buffer.from(ref.getImageData(0,0,w,h).data).equals(Buffer.from(p.getImageData(left,top,w,h).data)))
 }
 writeFileSync(out+'/'+end+'.png',canvas.toBuffer('image/png'),{flag:'wx'})
}
