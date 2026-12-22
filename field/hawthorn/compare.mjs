// Matched frames from the actual Gables and Hawthorn Mac applications.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const w=832,h=468,m=46,gap=16,top=180
const canvas=createCanvas(2*m+2*w+gap,top+2*h+gap+94),ctx=canvas.getContext('2d')
const ink='#162f29',soft='#455f56',green='#1b644b',paper='#f6f4ed'
function label(t,x,y,size,weight='normal',color=ink){
 ctx.fillStyle=color
 ctx.font=weight+' '+size+'px Helvetica Neue, Helvetica, Arial, sans-serif'
 assert(ctx.measureText(t).width<canvas.width-x-12,t)
 ctx.fillText(t,x,y)
}
ctx.fillStyle=paper;ctx.fillRect(0,0,canvas.width,canvas.height)
label('THE LONG WAY HOME     /     AMHERST, MASSACHUSETTS',m,47,21,'bold',green)
label('Cherry Lane, across the bend',m,107,47,'bold')
label('Same two cameras   ·   Mac gameplay',canvas.width-491,104,24,'normal',soft)
ctx.imageSmoothingEnabled=true
ctx.imageSmoothingQuality='high'
for(const [i,[tag,app,desc]] of [['before','Gables','Earlier model'],['release','Hawthorn','Rebuilt from the town outline and lidar']].entries()){
 const x=m+i*(w+gap)
 const dir='output/hawthorn-'+tag+'-homes'
 const log=read(dir+'/game.log','utf8')
 assert(log.includes('/Amherst '+app+'.app/Contents/Resources/Data/Managed'))
 assert(/AMHERST device .* Metal 1920x1080 offscreen=True/.test(log))
 label(app+'   /   '+desc,x,158,26,'bold',i?green:ink)
 for(const [row,[key,sx,sy,sw]] of [['bend-turn-1090',144,84,1344],['bend-eye-2454',0,0,1920]].entries()){
  const shot=await loadImage(read(dir+'/'+key+'.png'))
  assert.deepEqual([shot.width,shot.height],[1920,1080])
  ctx.drawImage(shot,sx,sy,sw,sw*9/16,x,top+row*(h+gap),w,h)
 }
}
label('The 2009 footprint and 2015 roof survey guide the shape. Window placement, paint and trim are estimates.',m,canvas.height-38,25,'normal',soft)
mkdirSync('output/hawthorn-review',{recursive:true})
write(process.argv[2]||'output/hawthorn-review/house.png',canvas.toBuffer('image/png'),{flag:'wx'})
