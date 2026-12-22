// Render the same projected land cover used in GroundMix onto the 2025
// MassGIS photography. Orthophotos stay outside the player.
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {inflateRawSync} from 'node:zlib'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
import map from './map-native.mjs'
import survey from '../src/road-survey.json' with {type:'json'}
import site from '../src/pond-shore.json' with {type:'json'}
const folder='output/pond-study/',cache='.cache/road-survey/',root='Unity/Assets/Resources/'
fs.mkdirSync(folder,{recursive:true});fs.mkdirSync(cache,{recursive:true})
if(!fs.existsSync('.cache/mass-ortho.json'))
 execFileSync('curl',['-fsSL','--max-time','40','https://www.arcgis.com/sharing/rest/content/items/a3bbd504c80746ac9aedc7b5ca4e0d00?f=json','-o','.cache/mass-ortho.json'])
const url=JSON.parse(fs.readFileSync('.cache/mass-ortho.json')).url
assert(url.startsWith('https://tiles.arcgis.com/'))
const src=fs.readFileSync(root+'PondWorks.bytes')
const {trail,south,spur,deck,cars,barriers}=JSON.parse(src.subarray(4,4+src.readUInt32LE()))
const mask=inflateRawSync(fs.readFileSync(root+'PondLand.bytes'))
const drive=map.roads.filter(a=>a[1]>=0)[survey.wayIds.indexOf(site.entry.way)][2]
const aisle=Array.from({length:drive.length/2},(_,i)=>drive.slice(i*2,i*2+2))
const N=1024
function tile(x,z){
 const lat=(42.39-z/111090)*Math.PI/180
 return [(x/82350-72.515+180)/360*524288,(1-Math.asinh(Math.tan(lat))/Math.PI)/2*524288]
}
const views={northbeach:[-408,-2982,160],jackson:[-239,-3009,438],lookout:[-129,-2944,161]}
for(let [key,[x,z,span]] of Object.entries(views)){
 const canvas=createCanvas(N,N),g=canvas.getContext('2d'),ink=createCanvas(N,N),m=ink.getContext('2d')
 const scale=N/span,[u,v]=tile(x-span/2,z-span/2)
 const W=scale*360*82350/524288,H=scale/(tile(x-span/2,z-span/2+1)[1]-v)
 const X=p=>N/2+(p-x)*scale,Z=p=>N/2+(p-z)*scale
 for(let i=Math.floor(u);i<u+N/W;i++)for(let j=Math.floor(v);j<v+N/H;j++){
  const path=cache+i+'-'+j+'.jpg'
  if(!fs.existsSync(path))execFileSync('curl',['-fsSL','--max-time','24','--retry','2',url+'/tile/19/'+j+'/'+i,'-o',path])
  g.drawImage(await loadImage(path),(i-u)*W,(j-v)*H,W+.15,H+.15)
 }
 const pixels=m.createImageData(N,N),rgb=[[58,243,218],[255,207,86],[100,181,255],[173,224,86]]
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const a=Math.floor(2*(x+480+(i+.5-N/2)/scale)),b=Math.floor(2*(z+3264+(j+.5-N/2)/scale))
    if(a<0||a>=1024||b<0||b>=1024)continue
    for(let k=0;k<4;k++){
       const value=mask[4*(b*1024+a)+k]
       if(value>36)pixels.data.set([...rgb[k],Math.round(value*.52)],4*(j*N+i))
    }
 }
 m.putImageData(pixels,0,0);m.lineJoin='round';m.lineCap='round'
 function outline(line,color,closed=false){
    m.beginPath();for(const [e,s] of line)m.lineTo(X(e),Z(s))
    if(closed)m.closePath()
    m.lineWidth=4.25;m.strokeStyle='#10212aac';m.stroke()
    m.lineWidth=2.3;m.strokeStyle=color;m.stroke()
 }
 outline(aisle,'#acdfff')
 for(const p of [trail,south,spur])outline(p,'#6dfff4')
 outline(deck,'#fff5c7',true)
 function footprint([a,b,t],w,d,fill){
   m.save();m.translate(X(a),Z(b));m.rotate(t)
   m.fillStyle=fill;m.fillRect(-w*scale/2,-d*scale/2,w*scale,d*scale)
   m.restore()
 }
 for(const p of cars)footprint(p,2,4.86,'#bfe2ffdf')
 for(const p of barriers)footprint(p,Math.max(.72,p[3]),Math.max(.48,p[4]),'#fff8de')
 fs.writeFileSync(folder+key+'.png',canvas.toBuffer('image/png'))
 fs.writeFileSync(folder+key+'-paint.png',ink.toBuffer('image/png'))
 console.log(key,span,'m')
}
fs.writeFileSync(folder+'proof.json',JSON.stringify(views,null,2)+'\n')
