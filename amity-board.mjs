// Expose the rendered player output at matching lenses and positions.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFileSync as write,readFileSync as read} from 'node:fs'
import assert from 'node:assert/strict'
const report=JSON.parse(read('output/amity-study/fit.json'))
const width=1772,w=832,h=468,front=54
const c=createCanvas(width,1860),g=c.getContext('2d')
const parchment='#f7f2e6',blue='#102d32',green='#92dec2',hint='#b2c9c6',warm='#efc389'
g.fillStyle=blue
g.fillRect(0,0,c.width,c.height)
function label(t,x,y,n,color=parchment,bold=false,max=width-x-42){
 g.font=(bold?'bold ':'')+n+'px "Helvetica Neue", Arial, sans-serif'
 assert(g.measureText(t).width<max,t)
 g.fillStyle=color
 g.fillText(t,x,y)
}
label('THE LONG WAY HOME     /     AMHERST, MASSACHUSETTS',front,51,19,warm,true)
label('Jones Library',front,123,57,parchment,true)
label('43 Amity Street     /     Before the expansion',1110,118,28,hint)
label('Rooflines     /     Previous build',front,189,24,hint,true)
label('Amity Street     /     New build',front+w+16,189,24,green,true)
for(const [i,frame] of ['front','entrance','roof'].entries()){
 const top=214+502*i
 for(const [j,dir] of ['amity-original','amity-district'].entries()){
  const asset=await loadImage('output/'+dir+'/'+frame+'.png')
  assert(asset.width===1920&&asset.height===1080)
  g.drawImage(asset,front+(w+16)*j,top,w,h)
 }
}
label('Roof height   /   '+report.previous.median_m.toFixed(2)+' m → '+report.near.median_m.toFixed(2)+' m median error',front,1765,32,green,true)
label('Compared with '+report.usable_cells.toLocaleString('en-US')+' one-metre cells from the 2015 USGS lidar used for the model. All six views are from the Mac player at 1920 × 1080.',front,1813,22,hint)
write('output/amity-study/compare.jpg',c.toBuffer('image/jpeg',95))
