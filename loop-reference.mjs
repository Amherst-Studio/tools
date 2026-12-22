// Aerial on a separate diagnostic page only. Independent overlay reads the
// actual packed triangles so that offsets in either layer remain visible.
import fs from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {execFileSync} from 'node:child_process'
import roads from './map-native.mjs'
import {cherryWidth} from './widths.mjs'
import {planFor} from './home-plan.mjs'
import {loopSites} from './loop-sites.mjs'
const dir='output/road-reference/',scale=5,extent=218,left=555,north=-1186
const canvas=createCanvas(extent*scale,extent*scale),g=canvas.getContext('2d')
g.scale(scale,scale)
const tile=(x,z)=>{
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
if(!fs.existsSync(dir+'green.png'))fs.writeFileSync(dir+'green.png',canvas.toBuffer('image/png'))
g.clearRect(0,0,extent,extent)
g.translate(-left,-north)
const mesh=fs.readFileSync('Unity/Assets/Resources/Cherry.bytes')
const half=(mesh.length-76)/2
g.lineJoin='round'
for(const [name,,pts] of roads.roads){
 if(name!=='Cherry Lane')continue
 g.beginPath()
 for(let j=0;j<pts.length;j+=2)g.lineTo(pts[j],pts[j+1])
 g.lineWidth=cherryWidth;g.strokeStyle='rgba(53,238,249,.33)';g.stroke()
 g.lineWidth=.26;g.strokeStyle='#72f4ff';g.stroke()
}
for(const [surface,color] of [[-2,'rgba(255,193,88,.77)'],[-17,'#ff8cbf']]){
 g.beginPath()
 for(let i=76;i<half+76;i+=36){
  if(mesh.readFloatLE(i+half)!==surface)continue
  for(let k=0;k<36;k+=12){
   const pt=[mesh.readFloatLE(i+k),mesh.readFloatLE(i+k+8)]
   if(k===0)g.moveTo(...pt);else g.lineTo(...pt)
  }
  g.closePath()
 }
 g.fillStyle=color
 g.fill()
}
for(const h of loopSites.values()){
 g.save()
 g.translate(h.x,h.z);g.rotate(h.x===662?-2.851:h.yaw)
 g.lineWidth=.33;g.strokeStyle='#c0ffa0';g.fillStyle='rgba(144,243,118,.38)'
 let blocks=h.parts
 if(h.x===662){
   const {edge,left,right,back,front,porch,outer,inner,rear,garage}=planFor(h.x,h.z,-2.851)
   blocks=[[left,back,right,front],[edge,garage,left,front],[edge,front,right,porch],
           [outer,rear,inner,garage],[left+1.03,back-3.37,right-.15,back]]
 }
 for(const [l,t,r,b] of blocks){
  g.fillRect(l,t,r-l,b-t);g.strokeRect(l,t,r-l,b-t)
 }
 g.restore()
}
const {crowns,orchard}=JSON.parse(fs.readFileSync('Unity/Assets/Resources/LoopPlants.json'))
for(const [x,z,h] of [...crowns,...orchard]){
 g.beginPath();g.arc(x,z,.46+.022*h,0,Math.PI*2)
 g.fillStyle='#fff6e9';g.fill()
}
fs.writeFileSync(dir+'green-player.png',canvas.toBuffer('image/png'))
