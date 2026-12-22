// Diagnostic only. No ortho photography ships in the game.
import fs from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {execFileSync} from 'node:child_process'
const dir='.cache/vertical/',scale=5,extent=225,left=-1320,north=-246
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
fs.writeFileSync(dir+'garage.jpg',canvas.toBuffer('image/jpeg',95))

// A local visual check in map coordinates, north up. Never part of the player.
import map from './map-native.mjs'
import {height} from './graded-height.mjs'
import {world,deck} from './garage-bed.mjs'
import {GlobalFonts} from '@napi-rs/canvas'
GlobalFonts.registerFromPath('native/barlow600.ttf','Barlow')
GlobalFonts.registerFromPath('native/barlow800.ttf','Barlow Heavy')
const page=createCanvas(1776,1060),ctx=page.getContext('2d'),roads=map.roads.filter(r=>r[1]>=0)
const blue='#57d1ef',amber='#ffc464',ink='#10252d',white='#fffdf8',fog='#bacfd1'
function caption(x,y,label,px=26,c=white,bold=false){
 ctx.fillStyle=c;ctx.font=px+'px "'+(bold?'Barlow Heavy':'Barlow')+'"';ctx.fillText(label,x,y)
}
function path(pts,color,width,dash=false){
 ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round'
 ctx.setLineDash(dash?[12,9]:[])
 ctx.beginPath();pts.forEach(([x,y],i)=>{if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)})
 ctx.stroke();ctx.setLineDash([])
}
ctx.fillStyle=ink;ctx.fillRect(0,0,page.width,page.height)
caption(52,58,'UMASS AMHERST     /     CAMPUS CENTER WAY',22,amber,true)
caption(50,125,'Two approaches to the garage',60,white,true)
const side=788,at=(x,z)=>[52+(x-left)*side/extent,172+(z-north)*side/extent]
ctx.drawImage(canvas,52,172,side,side)
ctx.fillStyle='rgba(14,32,44,.27)';ctx.fillRect(52,172,side,side)
ctx.save();ctx.beginPath();ctx.rect(52,172,side,side);ctx.clip()
const outline=[[-37,-28],[37,-28],[37,28],[-37,28],[-37,-28]].map(q=>at(...world(...q)))
path(outline,white,3,true)
function line(i){
 const p=roads[i][2],pts=[]
 for(let k=0;k<p.length;k+=2)pts.push([p[k],p[k+1]])
 return pts
}
for(const id of [919,2682,888,5060]){
 const pts=line(id).map(q=>at(...q));path(pts,ink,10);path(pts,id===919||id===2682?amber:blue,5)
}
ctx.restore()
const A=[-1201,-166],B=[-1200,-105.8],high=height(...A),low=height(...B)
for(const [pt,hue,key] of [[A,amber,'A'],[B,blue,'B']]){
 const [x,y]=at(...pt);ctx.beginPath();ctx.arc(x,y,21,0,Math.PI*2);ctx.fillStyle=hue;ctx.fill();ctx.lineWidth=4;ctx.strokeStyle=ink;ctx.stroke()
 caption(x-9,y+10,key,29,ink,true)
}
caption(884,207,'A     CAMPUS CENTER WAY',25,amber,true)
caption(884,252,'Upper approach beside the marked crossing',31)
caption(884,325,'B     POWER PLANT ROAD',25,blue,true)
caption(884,370,'Lower service lane beside the retaining walls',31)
caption(884,468,(high-low).toFixed(2)+' m',71,white,true)
caption(1168,465,'difference at the two pins',30,fog)
const elev=y=>530+(deck-y)*16
const fmt=y=>(95+y).toFixed(1)+' m'
for(const [label,y,c] of [['Parking deck',deck,white],['A    Upper lane',high,amber],['B    Lower lane',low,blue]]){
 const v=elev(y)
 path([[886,v],[1716,v]],c,3)
 caption(896,v+39,label,27,c,true);caption(1605,v+39,fmt(y),27,c)
}
caption(883,939,'Game elevations in meters, using the local survey datum.',25,fog)
caption(52,1016,'MassGIS 2025 orthophoto     /     © OpenStreetMap contributors, ODbL     /     USGS 3DEP lidar     /     North is up',23,fog)
fs.mkdirSync('output/roadbed',{recursive:true})
fs.writeFileSync('output/roadbed/reference.jpg',page.toBuffer('image/jpeg',95))
