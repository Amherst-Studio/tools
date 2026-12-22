// Map only. Inspect the native player packets at the ortho's projected
// coordinates. No photography goes into the game.
import {readFileSync as read,writeFileSync as write,existsSync as exists,mkdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {inflateSync} from 'node:zlib'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import records from '../src/town-records.json' with {type:'json'}
const base=process.argv.includes('--old'),stem=base?'.cache/main/old/':'Unity/Assets/StreamingAssets/Amherst/'
const {index}=JSON.parse(read((base?stem:'Unity/Assets/Resources/')+'RoadRules.json'))
const packed=read(stem+'paint.bin'),world=read(stem+'world.bin'),tiles=JSON.parse(read(stem+'index.bin'))
const url=JSON.parse(read('.cache/mass-ortho.json')).url
const proj=(x,z)=>[(x/82350-72.515+180)/360*524288,(1-Math.asinh(Math.tan((42.39-z/111090)*Math.PI/180))/Math.PI)/2*524288]
const root='output/main-study/'
mkdirSync(root,{recursive:true})
for(const [name,x,z,m,n]of [['corner',-390,1570,85,40],['walk',-310,1557,95,46],['hill',-220,1555,83,42]]){
 const k=14,w=k*m,h=k*n,[u,v]=proj(x,z),sx=k*360*82350/524288,sy=k/(proj(x,z+1)[1]-v)
 const c=createCanvas(w,2*h+35),g=c.getContext('2d')
 g.fillStyle='#173234';g.fillRect(0,0,w,h*2+35)
 for(let i=Math.floor(u);i<=Math.floor(u+w/sx);i++)
 for(let j=Math.floor(v);j<=Math.floor(v+h/sy);j++){
   const file='.cache/road-survey/'+i+'-'+j+'.jpg'
   if(!exists(file)&&process.argv.includes('--fetch')){
     if(!url.startsWith('https://tiles.arcgis.com/'))throw Error('Provider')
     execFileSync('curl',['-fsSL','--max-time','25',url+'/tile/19/'+j+'/'+i,'-o',file])
   }
   if(!exists(file))throw Error('Missing '+file)
   const img=await loadImage(file)
   for(const r of [0,h]){g.save();g.beginPath();g.rect(0,r,w,h);g.clip();g.drawImage(img,(i-u)*sx,r+(j-v)*sy,sx+.32,sy+.32);g.restore()}
 }
 g.font='bold 12px Arial'
 for(let i=0;i<m;i+=5)for(let j=0;j<n;j+=5){
    g.fillStyle='#ffea61';g.fillRect(i*k-1,j*k-1,2,2)
    if(i===0||j===0){g.fillStyle='#183136b5';g.fillRect(i*k,j*k,40,19);g.fillStyle='#ffea61';g.fillText(i===0?z+j:x+i,i*k+3,j*k+14)}
 }
 g.save();g.translate(-x*k,h-z*k);g.scale(k,k)
 g.beginPath();g.rect(x,z,m,n);g.clip()
 const near=(a,b)=>a*144<=x+m+22&&(a+1)*144>=x-22&&b*144<=z+n+22&&(b+1)*144>=z-22
 for(let [key,[offset,len]]of Object.entries(tiles)){
  if(!near(...key.split(',').map(Number)))continue
  const raw=inflateSync(world.subarray(offset,offset+len))
  const f=raw.subarray(4+raw.readUInt32LE()+288*288*4)
  g.beginPath()
  for(let i=0;i<f.length/2;i+=36){
    if(![-6,-17,-18,-26,-28,-30].includes(f.readFloatLE(i+f.length/2)))continue
    for(let d=0;d<36;d+=12)g[d?'lineTo':'moveTo'](f.readFloatLE(i+d),f.readFloatLE(i+d+8))
    g.closePath()
  }
  g.fillStyle='#4070c082';g.fill()
 }
 for(let [i,j,a,d]of index){
   if(!near(i,j))continue
   for(let p=a;p<a+d;p+=13){
     if(packed[p]>1)continue
     g.beginPath();for(let t=1;t<13;t+=4)g[t===1?'moveTo':'lineTo'](i*144-4+packed.readUInt16LE(p+t)/400,j*144-4+packed.readUInt16LE(p+t+2)/400)
     g.closePath();g.fillStyle=packed[p]?'#ffcd24':'#35effb';g.fill()
   }
 }
 for(let [,a,b]of records.parking){
   if(a<x||a>x+m||b<z||b>z+n)continue
   g.beginPath();g.arc(a,b,.34,0,6.283);g.strokeStyle='#ff9073';g.lineWidth=.135;g.stroke()
 }
 g.restore()
 g.fillStyle='#173234';g.fillRect(0,h*2,w,35);g.fillStyle='#eeeae0';g.font='15px Arial'
 g.fillText('MassGIS 2025  •  5 m grid     /     '+(base?'Arcade':'Main Street')+'     /     Native paint and walks  •  © OpenStreetMap contributors, ODbL     /     Coral rings  •  Town parking inventory',10,h*2+22)
 write(root+name+(base?'-before':'')+'.jpg',c.toBuffer('image/jpeg',96))
}
