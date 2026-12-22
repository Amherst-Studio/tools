// Offline review only. No aerial pixel goes into the player.
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {homeAt} from './house-sites.mjs'
import yards from '../src/gable-yards.json' with {type:'json'}
const url=JSON.parse(fs.readFileSync('.cache/mass-ortho.json')).url
if(!url.startsWith('https://tiles.arcgis.com/'))throw Error('Review the MassGIS imagery service')
const district=process.argv.includes('--district')
const out=district?'output/cushman-study/':'output/gable-study/'
fs.mkdirSync(out,{recursive:true})
const homes=[...homeAt.values()].filter(h=>h.infill)
const pixel=(x,z)=>[(x/82350+107.485)/360*2**27,(1-Math.asinh(Math.tan((42.39-z/111090)*Math.PI/180))/Math.PI)*2**26]
const shots=fs.readFileSync('scripts/'+(district?'cushman':'gable')+'-views.csv','utf8').trim().split('\n').map(row=>row.split(','))
const targets=district?JSON.parse(fs.readFileSync(out+'views.json')):[]
const margin=32,W=632,H=569
const wanted=process.argv.find(s=>s.startsWith('--only='))?.slice(7).split(',')
let count=0
for(const [name,X,Z]of shots){
 if(wanted&&!wanted.includes(name))continue
 count++
 const h=district?homes.find(h=>h.record===targets.find(t=>t.key===name).record):homes[Number(name.slice(5))]
 const c=createCanvas(W*2+margin*3,H+236),g=c.getContext('2d')
 g.fillStyle='#102726';g.fillRect(0,0,c.width,c.height)
 function label(str,x,y,font=19,color='#faf5df'){
   g.font=font+'px Arial';g.fillStyle=color;g.fillText(str,x,y)
 }
 label('AMHERST     /     ROOF SURVEY                                      ',margin,36,16,'#b6d5c4')
 label(h.road,margin,84,36)
 label('MassGIS   ·   Spring 2025',margin,128,20)
 const ox=2*margin+W,oy=147
 label('Game geometry',ox,128,20)
 const s=9,left=margin,px=.82*h.x+.18*Number(X),pz=.82*h.z+.18*Number(Z)
 const [cx,cy]=pixel(px,pz),dx=pixel(px+1,pz)[0]-cx,dy=pixel(px,pz+1)[1]-cy
 const p=(x,z)=>[(x-px)*s+W*.5,(z-pz)*s+H*.5]
 g.save();g.translate(left,oy);g.beginPath();g.rect(0,0,W,H);g.clip()
 for(let i=Math.floor((cx-W*.5*dx/s)/256);i<=(cx+W*.5*dx/s)/256;i++)
 for(let j=Math.floor((cy-H*.5*dy/s)/256);j<=(cy+H*.5*dy/s)/256;j++){
   const path='.cache/road-survey/'+i+'-'+j+'.jpg'
   if(!fs.existsSync(path))execFileSync('curl',['-fsSL','--max-time','25','--retry','2',url+'/tile/19/'+j+'/'+i,'-o',path])
   g.drawImage(await loadImage(path),W*.5+(i*256-cx)*s/dx,H*.5+(j*256-cy)*s/dy,256*s/dx+.25,256*s/dy+.25)
 }
 g.restore()
 g.drawImage(c,left,oy,W,H,ox,oy,W,H)
 g.fillStyle='#08171172';g.fillRect(ox,oy,W,H)
 g.save();g.translate(ox,oy);g.beginPath();g.rect(0,0,W,H);g.clip()
 function path(q,color,w=1.7,fill=null){
   g.beginPath();for(const v of q)g.lineTo(...p(...v))
   if(fill){g.closePath();g.fillStyle=fill;g.fill()}
   if(color){g.strokeStyle=color;g.lineWidth=w;g.stroke()}
 }
 for(const [,kind,tri]of yards.surfaces)for(const t of tri){
   if(Math.abs(t[0][0]-px)>72||Math.abs(t[0][1]-pz)>72)continue
   path(t,null,1,kind==='JOIN'?'#ffc05bde':kind.startsWith('DRIVE')?'#e8ddaf78':'#fff6daac')
 }
 for(const site of homes){
   if(Math.abs(site.x-px)>62||Math.abs(site.z-pz)>62)continue
   const q=site===h?'#86ffdb':'#86ffdb89'
   for(const [l,t,r,b,a,m] of site.parts){
     path([[l,t],[r,t],[r,b],[l,b]].map(v=>site.world(...v)),q,2,'#20c19b38')
     path((a?[[m,t],[m,b]]:[[l,m],[r,m]]).map(v=>site.world(...v)),q,1.3)
   }
 }
 const [x,z]=p(Number(X),Number(Z))
 g.fillStyle='#ffcf68';g.beginPath();g.arc(x,z,6,0,2*Math.PI);g.fill()
 g.restore()
 label('North up   ·   10 m',margin,oy+H+37,17)
 g.fillStyle='#b6d5c4';g.fillRect(margin+164,oy+H+29,10*s,4)
 label('Roofs and ridges',ox,oy+H+37,18,'#86ffdb')
 label('Yard paving',ox+183,oy+H+37,18)
 label('Camera and added links',ox+334,oy+H+37,18,'#ffcf68')
 label('MassGIS, Commonwealth of Massachusetts    /    USGS 3DEP    /    Town of Amherst, UMass Amherst and Infotech Enterprises Ltd.   CC BY 4.0',margin,c.height-17,15,'#aacec3')
 fs.writeFileSync(out+name+'.png',c.toBuffer('image/png'))
}
console.log('Site comparisons',count)
