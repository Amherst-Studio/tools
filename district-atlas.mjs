// Original painted name boards. The baked atlas contains no photographic
// textures, commercial logos or downloaded shop graphics.
import {writeFileSync} from 'node:fs'
import {createCanvas,GlobalFonts} from '@napi-rs/canvas'
import {signs,swatch} from './district-plan.mjs'
import {random} from '../src/geo.js'
const dst='Unity/Assets/Resources/'
GlobalFonts.registerFromPath(dst+'barlow800.ttf','Valley')
GlobalFonts.registerFromPath(dst+'yellowtail400.ttf','Script')
const rng=random(1901)
function stipple(g,amount){
 const frame=g.getImageData(0,0,g.canvas.width,g.canvas.height),a=frame.data
 for(let i=0;i<a.length;i+=4){
   let noise=(rng()+rng()-1)*amount
   for(let j=i;j<i+3;j++)a[j]+=noise
 }
 g.putImageData(frame,0,0)
}
const c=createCanvas(2048,2048),g=c.getContext('2d')
g.fillStyle='#544037';g.fillRect(0,0,2048,2048)
if(signs.length>69)throw Error('District needs more sign space')
for(const name of signs){
 const {index,f,letter,background}=swatch(name)
 g.save()
 g.translate(index%4*512,Math.floor(index/4)*100)
 if(name==='CVS Pharmacy'){
   // Typeset only this board. No photograph or downloaded artwork.
   g.fillStyle='#eee8d5';g.fillRect(0,0,512,100)
   g.fillStyle='#b12630'
   g.font='800 84px Valley';g.fillText('CVS',19,74,145)
   g.font='64px sans-serif';g.fillText('/pharmacy',162,70,330)
   g.restore();continue
 }
 g.fillStyle=background;g.fillRect(0,0,512,100)
 g.lineWidth=f===0?1.5:2.5;g.strokeStyle=letter
 g.globalAlpha=.72;g.strokeRect(14,12,484,76)
 if(f===0){g.globalAlpha=.42;g.strokeRect(18,16,476,68)}
 g.globalAlpha=1
 const title=f===1?name.toUpperCase():name
 g.font=['bold 56px Georgia','800 70px Valley','61px Script'][f]
 const metrics=g.measureText(title)
 const sx=Math.min(439/metrics.width,1.9)
 const scaleY=Math.min((f===0?48:56)/(metrics.actualBoundingBoxAscent+metrics.actualBoundingBoxDescent),1.23)
 g.translate(256,50);g.scale(sx,scaleY)
 const lx=-metrics.width/2,ly=.5*(metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent)
 g.fillStyle='rgba(0,0,0,.55)';g.fillText(title,lx+1,ly+2)
 g.fillStyle=letter;g.fillText(title,lx,ly)
 g.restore()
}
// The two sign lines and the shingles reuse the three remaining slots.
for(const [n,title] of ['NORTH AMHERST','PUBLIC LIBRARY'].entries()){
 g.save();g.translate((n+1)*512,1700)
 g.fillStyle='#415847';g.fillRect(0,0,512,100)
 g.font='800 82px Valley'
 const m=g.measureText(title)
 g.translate(256,50);g.scale(453/m.width,59/(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent))
 const x=-m.width/2,y=(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)*.5
 g.fillStyle='#1d2d25';g.fillText(title,x+1,y+2)
 g.fillStyle='#f6df9d';g.fillText(title,x,y);g.restore()
}
const cedar=random(5306)
g.save();g.translate(1536,1700)
g.beginPath();g.rect(0,0,512,100);g.clip()
g.fillStyle='#62361f';g.fillRect(0,0,512,100)
for(let y=-11;y<100;y+=24.4)for(let x=-cedar()*20;x<512;){
 const w=12+Math.floor(cedar()*22),d=cedar()*34-17
 g.fillStyle='rgb('+[174,111,71].map(v=>Math.round(v+d)).join(',')+')'
 g.fillRect(x,y,w-.8,23.1)
 for(let i=1;i<w-1;i++){
   g.fillStyle=cedar()<.42?'#f9e9ae21':'#2214001b'
   g.fillRect(x+i,y+cedar()*6,.7,15+cedar()*3)
 }
 g.fillStyle='#f7c78350';g.fillRect(x,y+22,w-1,1)
 x+=w
}
g.restore()
// Last 248 rows are reserved for the Pine Street storefront.
import {marketArt} from './village-art.mjs'
marketArt(g,random(491))
stipple(g,9)
writeFileSync(dst+'DistrictSigns.png',c.toBuffer('image/png'))
const d=createCanvas(1024,1024),h=d.getContext('2d')
h.fillStyle='#9e9486';h.fillRect(0,0,1024,1024)
for(let j=0;j<32;j++)for(let i=0;i<=8;i++){
 const x=128*i-j%2*64+1,y=j*32+1,v=Math.floor(202+rng()*23)
 h.fillStyle='rgb('+v+','+(v-6)+','+(v-21)+')';h.fillRect(x,y,126,30)
 h.fillStyle='#eee7ce';h.fillRect(x,y,125,1.6)
 h.fillStyle='#b4a892';h.fillRect(x,y+28,125,2)
 for(let k=0;k<9;k++){
  h.fillStyle='rgba(105,85,58,.08)'
  h.fillRect(x+rng()*110,y+rng()*29,2+rng()*14,rng()*2)
 }
}
stipple(h,23)
writeFileSync(dst+'DistrictBrick.png',d.toBuffer('image/png'))
console.log(signs.length,'painted boards and whitewashed brick')
