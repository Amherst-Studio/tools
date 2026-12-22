// Diagnostic only. No ortho photography ships in the game.
import fs from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {execFileSync} from 'node:child_process'
import sites from '../Unity/Assets/Resources/NorthSites.json' with {type:'json'}
import rules from '../Unity/Assets/Resources/RoadRules.json' with {type:'json'}
import map from './map-native.mjs'
const dir='output/road-reference/',scale=6,extent=212,left=40,north=-2170
const canvas=createCanvas(extent*scale,extent*scale),g=canvas.getContext('2d')
g.scale(scale,scale)
function tile(x,z){
 const lat=(42.39-z/111090)*Math.PI/180
 return [(x/82350-72.515+180)/360*524288,(1-Math.asinh(Math.tan(lat))/Math.PI)/2*524288]
}
const [u,v]=tile(left,north),S=360*82350/524288,T=1/(tile(left,north+1)[1]-v)
const url=JSON.parse(fs.readFileSync('.cache/mass-ortho.json')).url
if(!url.startsWith('https://tiles.arcgis.com/'))throw Error('Review MassGIS aerial service')
for(let i=Math.floor(u);i<u+extent/S;i++)for(let j=Math.floor(v);j<v+extent/T;j++){
 const path='.cache/road-survey/'+i+'-'+j+'.jpg'
 if(!fs.existsSync(path))execFileSync('curl',['-fsSL','--max-time','24','--retry','2',url+'/tile/19/'+j+'/'+i,'-o',path])
 g.drawImage(await loadImage(path),(i-u)*S,(j-v)*T,S+.1,T+.1)
}
fs.writeFileSync(dir+'north.png',canvas.toBuffer('image/png'))
g.clearRect(0,0,extent,extent)
g.translate(-left,-north)
const roads=map.roads.filter(r=>r[1]>=0)
g.lineJoin='round'
for(const id of [578,831,832,1978,871]){
 const p=roads[id][2]
 g.beginPath()
 for(let j=0;j<p.length;j+=2)g.lineTo(p[j],p[j+1])
 g.lineWidth=rules.profile[id][3][0];g.strokeStyle='rgba(21,211,242,.35)';g.stroke()
 g.lineWidth=.28;g.strokeStyle='#72f4ff';g.stroke()
}
for(const [,x,z,angle,w,h,d,anchor] of sites.plots){
  g.save();g.translate(x,z);g.rotate(angle)
  g.fillStyle=anchor?'#ffca60':'rgba(255,255,243,.76)'
  g.fillRect(-w*.66,-d*.94,w*1.32,1.88*d)
  g.restore()
}
for(const [x,z,angle,w,d] of sites.walls){
  g.save();g.translate(x,z);g.rotate(angle)
  g.fillStyle='#dbfebd'
  g.fillRect(-w,-Math.max(d,.214),2*w,Math.max(2*d,.428))
  g.restore()
}
for(const [x,z,h] of sites.trees){
 if(h<5)continue
 g.beginPath();g.arc(x,z,h*.215,0,Math.PI*2)
 g.lineWidth=.18;g.strokeStyle='#a7e4939c';g.stroke()
}
fs.writeFileSync(dir+'north-paint.png',canvas.toBuffer('image/png'))
