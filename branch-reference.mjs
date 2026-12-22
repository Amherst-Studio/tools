// Offline comparisons only. Source pixels are never bundled into the Mac game.
import fs from 'node:fs'
import {inflateSync} from 'node:zlib'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {execFileSync} from 'node:child_process'
import {returns} from './cherry-corners.mjs'
import rails from '../src/cherry-rails.json' with {type:'json'}
import plan from '../src/lane-fronts.json' with {type:'json'}
import raw from '../src/map.json' with {type:'json'}
const old=raw.roads.filter(r=>r[1]>=0)
const dir='output/alignment-study/',root='Unity/Assets/StreamingAssets/Amherst/'
const {roads}=JSON.parse(fs.readFileSync(root+'routes.bin'))
const idx=JSON.parse(fs.readFileSync(root+'index.bin')),world=fs.readFileSync(root+'world.bin')
const {signs}=JSON.parse(fs.readFileSync('Unity/Assets/Resources/RoadRules.json'))
const cache=new Map()
function road(x,z){
 const i=Math.floor(x/144),j=Math.floor(z/144),key=i+','+j
 if(!cache.has(key)){
   const [a,l]=idx[key],b=inflateSync(world.subarray(a,a+l))
   cache.set(key,b.subarray(b.readUInt32LE()+4))
 }
 const p=cache.get(key),k=4*(Math.floor((x-i*144)*2)+288*Math.floor((z-j*144)*2))
 return p[k+1]===86&&p[k+2]===101&&p[k]>=79&&p[k]<=89
}
const tile=(x,z)=>{
 const lat=(42.39-z/111090)*Math.PI/180
 return [(x/82350-72.515+180)/360*524288,(1-Math.asinh(Math.tan(lat))/Math.PI)/2*524288]
}
const url=JSON.parse(fs.readFileSync('.cache/mass-ortho.json')).url
if(!url.startsWith('https://tiles.arcgis.com/'))throw Error('Review MassGIS aerial service')
fs.mkdirSync(dir,{recursive:true})
for(const [k,name]of ['weaver','emily','sheerman','rails'].entries()){
 const bend=name==='rails',span=bend?80:52,scale=832/span
 const corners=returns.slice(2*k,2*k+2),[x,z]=bend?[319,-1408]:corners[0].node
 const canvas=createCanvas(span*scale,span*scale),g=canvas.getContext('2d')
 g.scale(scale,scale)
 const left=x-span/2,north=z-span/2
 const [u,v]=tile(left,north),S=360*82350/524288,T=1/(tile(left,north+1)[1]-v)
 for(let i=Math.floor(u);i<u+span/S;i++)for(let j=Math.floor(v);j<v+span/T;j++){
    const path='.cache/road-survey/'+i+'-'+j+'.jpg'
    if(!fs.existsSync(path))execFileSync('curl',['-fsSL','--max-time','24','--retry','2',url+'/tile/19/'+j+'/'+i,'-o',path])
    g.drawImage(await loadImage(path),(i-u)*S,(j-v)*T,S+.06,T+.06)
 }
 fs.writeFileSync(dir+name+'.png',canvas.toBuffer('image/png'))
 g.clearRect(0,0,span,span)
 g.translate(-left,-north)
 g.fillStyle='#1eaea64a';g.strokeStyle='#8bffeb';g.lineWidth=.08
 g.beginPath()
 for(let j=Math.floor(north*2)/2;j<north+span;j+=.5)
 for(let i=Math.floor(left*2)/2;i<left+span;i+=.5){
    if(!road(i+.25,j+.25))continue
    g.fillRect(i,j,.5,.5)
    for(let [a,b] of [[0,1],[0,-1],[1,0],[-1,0]]){
       if(road(i+.25+.5*a,j+.25+.5*b))continue
       g.moveTo(i+.25*(1+a+b),j+.25*(1+b-a))
       g.lineTo(i+.25*(1+a-b),j+.25*(1+b+a))
    }
 }
 g.stroke()
 for(const [,ring] of plan.walks){
    g.beginPath()
    for(const p of ring)g.lineTo(...p)
    g.fillStyle='#c9bcffa6';g.strokeStyle='#dfceff';g.lineWidth=.1
    g.fill();g.stroke()
 }
 for(const c of corners){
   g.beginPath()
   for(const p of c.path)g.lineTo(...p)
   g.strokeStyle='#49341f';g.lineWidth=.39;g.stroke()
   g.strokeStyle='#ffd583';g.lineWidth=.23;g.stroke()
 }
 if(bend)for(const [,kind,line]of rails.lines){
   g.beginPath()
   for(const p of line)g.lineTo(...p)
   g.strokeStyle='#212522';g.lineWidth=.54;g.stroke()
   g.strokeStyle=kind==='RETWALL'?'#fff':'#ffd583';g.lineWidth=.29;g.stroke()
 }
 for(const [a,b]of signs)if(Math.hypot(a-x,b-z)<14){
   g.beginPath();g.arc(a,b,.48,0,2*Math.PI);g.fillStyle='#fff';g.fill()
   g.strokeStyle='#233537';g.lineWidth=.18;g.stroke()
 }
 fs.writeFileSync(dir+name+'-pack.png',canvas.toBuffer('image/png'))
 g.clearRect(left,north,span,span)
 g.lineCap='round'
 for(const line of [old,roads]){
    const earlier=line===old
    g.setLineDash(earlier?[.64,.51]:[])
    for(const id of bend?[717]:[corners[0].main,corners[0].branch]){
       const p=line[id][2]
       g.beginPath()
       for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1])
       g.strokeStyle='#091f27bb';g.lineWidth=.36;g.stroke()
       g.strokeStyle=earlier?'#ff956d':'#b2fff5';g.lineWidth=.19;g.stroke()
    }
 }
 fs.writeFileSync(dir+name+'-align.png',canvas.toBuffer('image/png'))
}
