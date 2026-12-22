// Reproduce the two school-edge findings without including aerials in the player.
// North up. Left column shows the unmarked aerial, right adds game geometry.
import {schoolFrame} from './school-sites.mjs'
import {highDivider} from './school-drives.mjs'
import {schoolStudy} from './chestnut-sites.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createCanvas,loadImage} from '@napi-rs/canvas'
const cache='.cache/road-survey/'
fs.mkdirSync(cache,{recursive:true})
if(!fs.existsSync('.cache/mass-ortho.json'))execFileSync('curl',['-fsSL','--max-time','35','--retry','2',
 'https://www.arcgis.com/sharing/rest/content/items/a3bbd504c80746ac9aedc7b5ca4e0d00?f=json','-o','.cache/mass-ortho.json'])
const url=JSON.parse(fs.readFileSync('.cache/mass-ortho.json')).url
if(!url.startsWith('https://tiles.arcgis.com/'))throw Error('Review the aerial service URL')
const pixel=(x,z)=>[(x/82350+107.485)/360*2**27,(1-Math.asinh(Math.tan((42.39-z/111090)*Math.PI/180))/Math.PI)*2**26]
const {roads}=JSON.parse(fs.readFileSync('Unity/Assets/StreamingAssets/Amherst/routes.bin'))

const report=JSON.parse(fs.readFileSync(schoolStudy+'pavement-edges.json'))
const targets=report.flags.filter(f=>f.grass).sort((a,b)=>a.id-b.id)
assert.deepEqual(targets.map(t=>t.id),[2286,3596])
const page=createCanvas(912,1024),ctx=page.getContext('2d')
ctx.fillStyle='#122629'
ctx.fillRect(0,0,page.width,page.height)
function label(x,y,size,color,value,bold=false){
 ctx.fillStyle=color;ctx.font=(bold?'bold ':'')+size+'px "Helvetica Neue", sans-serif'
 ctx.fillText(value,x,y)
}
const pale='#faf7ec',sub='#b9d0c9',route='#ffda61',verge='#87ff95',point='#29efff'
label(24,37,25,pale,'Where the school drives meet the grass',true)
label(24,66,15,sub,'Amherst   /   Spring 2025 aerials',true)
label(468,66,15,route,'Game route',true)
label(585,66,15,verge,'Lawn edge',true)
label(697,66,15,point,'Flagged sample',true)
for(const [idx,{id,at:[x,z],clearance}] of targets.entries()){
 const [cx,cz]=pixel(x,z)
 const c=createCanvas(420,350),g=c.getContext('2d')
 for(let i=Math.floor((cx-210)/256);i<=Math.floor((cx+210)/256);i++) for(let j=Math.floor((cz-175)/256);j<=Math.floor((cz+175)/256);j++){
   const path=cache+i+'-'+j+'.jpg'
   if(!fs.existsSync(path))execFileSync('curl',['-fsSL','--max-time','40','--retry','2',url+'/tile/19/'+j+'/'+i,'-o',path])
   g.drawImage(await loadImage(path),Math.round(i*256-cx+210),Math.round(j*256-cz+175))
 }

 const top=122+idx*420
 const hs=id===2286,frame=schoolFrame(hs?'high':'middle')
 const shape=hs?highDivider:[[0,0],[90,0],[90,4.8],[0,4.8]]
 label(24,top-12,18,pale,hs?'Regional High School   /   Drop-off island':'Regional Middle School   /   Service lane',true)
 label(468,top-12,15,sub,'Nearest lawn sample is '+clearance.toFixed(2)+' m from the route center.')
 ctx.drawImage(c,24,top)
 const p=roads[id][2]
 function line(path,color,loop){
   g.beginPath()
   for(let j=0;j<path.length;j+=2){const [u,v]=pixel(path[j],path[j+1]);g.lineTo(u-cx+210,v-cz+175)}
   if(loop)g.closePath()
   g.strokeStyle='rgba(0,0,0,.48)';g.lineWidth=4;g.stroke()
   g.strokeStyle=color;g.lineWidth=2;g.stroke()
 }
 line(shape.flatMap(pt=>frame.world(...pt)),verge,true)
 line(p,route,false)
 g.beginPath();g.arc(210,175,6,0,7);g.strokeStyle='#153339';g.lineWidth=5;g.stroke()
 g.strokeStyle=point;g.lineWidth=2.5;g.stroke()
 ctx.drawImage(c,468,top)
}
label(24,934,15,pale,'The width estimate overlaps a planted area at each site. Both lawns remain in the game.')
label(24,961,14,sub,'North is up. Each image covers about 93 × 77 m. The route is the game centerline, not a surveyed lane boundary.')
label(24,995,13,sub,'© MassGIS, Bureau of Geographic Information, Commonwealth of Massachusetts   /   © OpenStreetMap contributors')
fs.writeFileSync(schoolStudy+'school-edges.png',page.toBuffer('image/png'))
