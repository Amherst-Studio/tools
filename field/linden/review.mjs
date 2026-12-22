// Four uncropped 1080p frames, reduced equally. No color or camera edits.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const w=880,h=495,m=42,g=16,top=140
const canvas=createCanvas(2*m+2*w+g,top+2*h+2*76+16)
const ctx=canvas.getContext('2d')
ctx.imageSmoothingEnabled=true
ctx.imageSmoothingQuality='high'
ctx.fillStyle='#f6f4ed'
ctx.fillRect(0,0,canvas.width,canvas.height)
function type(s,x,y,size,weight='normal',color='#1d3930'){
 ctx.font=weight+' '+size+'px Helvetica Neue, Helvetica, Arial, sans-serif'
 ctx.fillStyle=color
 assert(ctx.measureText(s).width<canvas.width-x-20)
 ctx.fillText(s,x,y)
}
type('THE LONG WAY HOME    /    AMHERST, MASSACHUSETTS',m,46,21,'bold','#266149')
type('From Cherry Lane to Puffer’s Pond',m,106,47,'bold')
type('Mac gameplay    /    Linden + LindenPond',canvas.width-488,103,23,'normal','#4d655d')
const rows=[
 ['release-cast','rear-coupe','01','The coupe on Cherry Lane'],
 ['release-stairs','hawthorn-front-161','02','Back from the front steps'],
 ['release-cast','run1','03','On foot, past the driveway'],
 ['pond-pond','skip-south','04','Skipping stones at South Beach']
]
for(const [i,[key,name,id,desc]] of rows.entries()){
 const x=m+(i%2)*(w+g),y=top+Math.floor(i/2)*(h+76)
 const dir='output/linden-'+key
 const log=read(dir+'/game.log','utf8')
 assert(log.includes('/Amherst '+(i===3?'LindenPond':'Linden')+'.app/Contents/'))
 assert(log.includes('Metal 1920x1080 offscreen='+(i===3?'False':'True')))
 const frame=await loadImage(read(dir+'/'+name+'.png'))
 assert.deepEqual([frame.width,frame.height],[1920,1080])
 ctx.drawImage(frame,x,y,w,h)
 type(id,x,y+h+42,20,'bold','#267555')
 type(desc,x+54,y+h+43,25,'bold')
}
mkdirSync('output/linden-review',{recursive:true})
write(process.argv[2]||'output/linden-review/on-the-way.jpg',canvas.toBuffer('image/jpeg',95),{flag:'wx'})
