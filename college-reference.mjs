// Diagnostic only. No ortho photography ships in the game.
import fs from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {execFileSync} from 'node:child_process'
const dir='output/college-study/',scale=3,extent=400,left=-1180,north=-120
fs.mkdirSync(dir,{recursive:true})
fs.mkdirSync('.cache/road-survey',{recursive:true})
const canvas=createCanvas(extent*scale,extent*scale),g=canvas.getContext('2d')
g.scale(scale,scale)
function tile(x,z){
 const lat=(42.39-z/111090)*Math.PI/180
 return [(x/82350-72.515+180)/360*524288,(1-Math.asinh(Math.tan(lat))/Math.PI)/2*524288]
}
const [u,v]=tile(left,north),S=360*82350/524288,T=1/(tile(left,north+1)[1]-v)
if(!fs.existsSync('.cache/mass-ortho.json'))
 execFileSync('curl',['-fsSL','--max-time','40','https://www.arcgis.com/sharing/rest/content/items/a3bbd504c80746ac9aedc7b5ca4e0d00?f=json','-o','.cache/mass-ortho.json'])
const url=JSON.parse(fs.readFileSync('.cache/mass-ortho.json')).url
if(!url.startsWith('https://tiles.arcgis.com/'))throw Error('Review MassGIS aerial service')
for(let i=Math.floor(u);i<u+extent/S;i++)for(let j=Math.floor(v);j<v+extent/T;j++){
 const path='.cache/road-survey/'+i+'-'+j+'.jpg'
 if(!fs.existsSync(path))execFileSync('curl',['-fsSL','--max-time','24','--retry','2',url+'/tile/19/'+j+'/'+i,'-o',path])
 g.drawImage(await loadImage(path),(i-u)*S,(j-v)*T,S+.1,T+.1)
}
import {pond,chap,lib,tower,belfry,world,solids} from './college-site.mjs'
import paths from '../src/college-paths.json' with {type:'json'}
g.save()
g.translate(-left,-north)
const [coords,faces]=paths.walks
g.beginPath()
for(let i=0;i<faces.length;i+=3){
  let [a,b,c]=faces.slice(i,i+3).map(j=>j*2)
  g.moveTo(coords[a],coords[a+1]);g.lineTo(coords[b],coords[b+1]);g.lineTo(coords[c],coords[c+1]);g.closePath()
}
g.fillStyle='#fff5c897';g.fill()
g.lineWidth=.78;g.strokeStyle='#51eeff'
g.beginPath();for(let i=0;i<pond.length;i+=2)g.lineTo(pond[i],pond[i+1]);g.closePath();g.stroke()
g.fillStyle='#71ede955';g.fill()
import {footprints} from './bromery.mjs'
const {foot}=JSON.parse(fs.readFileSync('Unity/Assets/Resources/CollegeTrees.json'))
g.beginPath()
for(const pt of foot.bank)g.lineTo(...pt)
g.closePath();g.fillStyle='#82a552';g.fill()
for(const [x,z,,u,v,,w]of foot.links){
 g.beginPath();g.lineWidth=w*2;g.strokeStyle='#fff5c8';g.moveTo(x,z);g.lineTo(u,v);g.stroke()
}
for(let [x,z,w,d,angle,p]of [...solids,...footprints]){
 if(p.length){
   g.beginPath()
   for(let k=0;k<p.length;k+=2)g.lineTo(p[k],p[k+1])
   g.closePath();g.strokeStyle='#ffc856';g.lineWidth=.52;g.fillStyle='#f5bd5544';g.fill();g.stroke()
   continue
 }
 g.save();g.translate(x,z);g.rotate(angle);g.lineWidth=.52;g.strokeStyle='#ffc856';g.fillStyle='#F5BD5544'
 g.fillRect(-w/2,-d/2,w,d);g.strokeRect(-w/2,-d/2,w,d);g.restore()
}
const [x,z]=world(lib,...tower)
g.lineWidth=.64;g.strokeStyle='white';g.beginPath();g.moveTo(...lib);g.lineTo(x,z);g.stroke()
function pin(x,z,color){
 g.beginPath();g.arc(x,z,1.54,0,2*Math.PI);g.fillStyle=color;g.fill();g.strokeStyle='#172129';g.lineWidth=.39;g.stroke()
}
pin(...lib,'#fff');pin(x,z,'#ffb537');pin(...world(chap,...belfry),'#ffb537')
g.restore();g.resetTransform()
function label(x,y,title,sz=19){
 g.font='600 '+sz+'px Arial'
 const w=g.measureText(title).width+24
 g.fillStyle='#162a2ce8';g.fillRect(x,y-sz-8,w,sz+17)
 g.fillStyle='white';g.fillText(title,x+12,y)
}
label(32,58,'Campus Pond and the library plaza',30)
label(32,102,'Spring 2025 aerial   /   one pixel represents 33 cm',17)
label(29,382,'Library tower')
label(51,491,'Old center')
label(409,575,'Open court')
label(118,703,'Old Chapel')
label(706,524,'Campus Pond')
label(667,850,'Footbridges')
label(854,973,'Bromery Center')
label(32,1108,'Gold shows solid boundaries. Cream marks the paths. Blue follows the pond.',20)
label(32,1150,'Aerial © MassGIS, Commonwealth of Massachusetts    •    © OpenStreetMap contributors    •    USGS 3DEP',16)
fs.writeFileSync(dir+'overlay.png',canvas.toBuffer('image/png'))
