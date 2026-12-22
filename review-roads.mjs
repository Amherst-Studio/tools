// Optional offline inspection of the longest historical offsets from
// road-baseline.py. Compare images with and without the same centerline.
// No aerial data or unreviewed corrections are placed in the game.
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const dir=process.argv.includes('--pine')?'output/pine-study/':process.argv.includes('--schoolway')?'output/chestnut-study/':'output/alignment-study/'
const {review,routes_sha256}=JSON.parse(fs.readFileSync(dir+'road-baseline.json'))
const pack=fs.readFileSync('Amherst.app/Contents/Resources/Data/StreamingAssets/Amherst/routes.bin')
assert.equal(createHash('sha256').update(pack).digest('hex'),routes_sha256)
const {roads}=JSON.parse(pack)
const page=Number(process.argv.slice(2).find(a=>!a.startsWith('--'))||0)
assert(Number.isInteger(page)&&page>=0,'Use a positive page number')
const selected=[],seen=new Set()
for(const row of review){
 if(!seen.has(row.street)&&selected.length<6){selected.push(row);seen.add(row.street)}
}
if(page)selected.splice(0,selected.length,...review.slice((page-1)*6,page*6))
if(!selected.length){console.log('No areas over threshold');process.exit(0)}
const url=JSON.parse(fs.readFileSync('.cache/mass-ortho.json')).url
if(!url.startsWith('https://tiles.arcgis.com/'))throw Error('Review MassGIS aerial service')
fs.mkdirSync('.cache/road-survey',{recursive:true})
const tile=(x,z)=>{
 const lat=(42.39-z/111090)*Math.PI/180
 return [(x/82350-72.515+180)/360*524288,(1-Math.asinh(Math.tan(lat))/Math.PI)/2*524288]
}
const size=410,span=70,scale=size/span
const canvas=createCanvas(2*size+60,selected.length*(size+78)+161),g=canvas.getContext('2d')
g.fillStyle='#102624';g.fillRect(0,0,canvas.width,canvas.height)
function text(msg,x,y,font='bold 17px Arial',color='#fbf3df'){
 g.fillStyle=color;g.font=font;g.fillText(msg,x,y)
}
text('Amherst    /    Pavement checks',20,39,'bold 28px Arial')
text('Spring 2025 aerial',20,74)
text('Same aerial with the game centerline',40+size,74)
for(let [index,row] of selected.entries()){
 const {x,z,id,street,length,median}=row
 const left=x-span*.5,top=z-span*.5
 const [u,v]=tile(left,top),S=360*82350/524288,T=1/(tile(left,top+1)[1]-v)
 const small=createCanvas(size,size),c=small.getContext('2d')
 c.scale(scale,scale)
 for(let i=Math.floor(u);i<u+span/S;i++)for(let j=Math.floor(v);j<v+span/T;j++){
    const path='.cache/road-survey/'+i+'-'+j+'.jpg'
    if(!fs.existsSync(path))execFileSync('curl',['-fsSL','--max-time','20','--retry','2',url+'/tile/19/'+j+'/'+i,'-o',path])
    c.drawImage(await loadImage(path),(i-u)*S,(j-v)*T,S+.05,T+.05)
 }
 const dy=95+(size+78)*index
 g.drawImage(small,20,dy)
 c.translate(-left,-top)
 const p=roads[id][2]
 c.beginPath()
 for(let k=0;k<p.length;k+=2)c.lineTo(p[k],p[k+1])
 c.strokeStyle='#113030';c.lineWidth=.58;c.stroke()
 c.strokeStyle='#8bffeb';c.lineWidth=.32;c.stroke()
 c.fillStyle='#fed587';c.beginPath();c.arc(x,z,.69,0,Math.PI*2);c.fill()
 g.drawImage(small,40+size,dy)
 text(street,20,dy+size+24,'bold 19px Arial','#ffcc7e')
 text('Review '+length+' m    ·    Median offset from 2009 pavement midpoint  '+median.toFixed(2)+' m    ·    Each panel spans 70 m',20,dy+size+47,'15px Arial','#cedecc')
}
text('Aerials © MassGIS, Commonwealth of Massachusetts    ·    Roads © OpenStreetMap contributors, ODbL 1.0',20,canvas.height-38,'14px Arial','#cedecc')
text('2009 Basemap  ·  Town of Amherst, University of Massachusetts Amherst, Infotech Enterprises Ltd.  ·  CC BY 4.0',20,canvas.height-17,'14px Arial','#cedecc')
fs.writeFileSync(dir+'aerial-review'+(page?'-'+page:'')+'.jpg',canvas.toBuffer('image/jpeg',94))
console.log('Compared',selected.length,'street sections')
