// Direct comparison from the offscreen Metal players. Each row has the
// same crop across all three native images. Only reduction for the plate.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import assert from 'node:assert/strict'
const w=560,h=376,m=44,gap=16,top=203
const canvas=createCanvas(2*m+w*3+2*gap,top+h*3+gap*2+82)
const g=canvas.getContext('2d')
const ink='#172e2c',sub='#4d6461',paper='#f6f4ed',accent='#1f6351'
g.fillStyle=paper;g.fillRect(0,0,canvas.width,canvas.height)
function label(t,x,y,size,weight='normal',color=ink){
 g.fillStyle=color
 g.font=weight+' '+size+'px Helvetica Neue, Helvetica, Arial, sans-serif'
 g.fillText(t,x,y)
}
label('THE LONG WAY HOME     /     CHERRY LANE',m,48,21,'bold',accent)
label('The same house on both sides of the cutoff',m,109,46,'bold')
label('Amherst, Massachusetts',canvas.width-m-311,107,26,'normal',sub)
const cols=[['before','Bend','in','Original house   ·   794.9 m'],['before','Bend','out','Before   ·   795.1 m'],['release','Gables','out','After   ·   795.1 m']]
const rows=[[4,'front',244,86],[6,'front',260,56],[7,'deck',260,97]]
g.imageSmoothingEnabled=true
g.imageSmoothingQuality='high'
for(const [i,[prefix,app,state,heading]]of cols.entries()){
 const x=m+i*(w+gap)
 if(i===2){g.fillStyle=accent;g.fillRect(x,144,w,47)}
 label(heading,x+(i===2?17:0),176,27,'bold',i===2?paper:ink)
 for(const [j,[n,tag,left,y]]of rows.entries()){
   const dir='output/gables-'+prefix+'-'+tag
   const log=read(dir+'/game.log','utf8')
   assert(log.includes('/Amherst '+app+'.app/Contents/Resources/Data/Managed')&&log.includes('Metal 1920x1080 offscreen=True'))
   const id='gables-'+n+'-'+tag+'-'+state
   const image=await loadImage(read(dir+'/'+id+'.png'))
   assert.deepEqual([image.width,image.height],[1920,1080])
   g.drawImage(image,left,y,w*2.5,h*2.5,x,top+j*(h+gap),w,h)
 }
}
label('Matched inspection views from the Mac players. The distance is measured from the center of the block. Some planting beds still disappear.',m,canvas.height-33,23,'normal',sub)
write(process.argv[2]||'output/gables-review/houses.png',canvas.toBuffer('image/png'),{flag:'wx'})
