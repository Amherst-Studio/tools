// Alignment reference for the viewer only. Horizontal axes follow the
// streets and use game distances. The cyan line is the driving graph.
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import data from '../src/rail.json' with {type:'json'}
import {line} from './road-samples.mjs'
const url=JSON.parse(fs.readFileSync('.cache/mass-ortho.json')).url
if(!url.startsWith('https://tiles.arcgis.com/'))throw Error('check imagery')
const pixel=(x,z)=>[(x/82350+107.485)/360*2**27,(1-Math.asinh(Math.tan((42.39-z/111090)*Math.PI/180))/Math.PI)*2**26]
const {roads}=JSON.parse(fs.readFileSync('Unity/Assets/StreamingAssets/Amherst/routes.bin'))
const c=createCanvas(1240,9*150+76),g=c.getContext('2d')
for(const [j,h] of data.crossings.entries()){
 const {x,z,road,name}=h
 const p=line(roads[road][2]),t=p.locate(x,z).s
 const a=p.at(t-2),b=p.at(t+2),ang=Math.atan2(b[1]-a[1],b[0]-a[0])
 const [cx,cz]=pixel(x,z),dx=pixel(x+1,z)[0]-cx,dy=pixel(x,z+1)[1]-cz
 g.save();g.beginPath();g.rect(0,j*150,1240,150);g.clip()
 g.translate(620,j*150+77);g.rotate(-ang);g.scale(7/dx,7/dy)
 const w=50+410*Math.abs(Math.cos(ang)),H=50+410*Math.abs(Math.sin(ang))
 for(let i=Math.floor((cx-w)/256);i<=(cx+w)/256;i++)for(let m=Math.floor((cz-H)/256);m<=(cz+H)/256;m++){
 const path='.cache/road-survey/'+i+'-'+m+'.jpg'
 if(!fs.existsSync(path))execFileSync('curl',['-fsSL','--max-time','16','--retry','2',url+'/tile/19/'+m+'/'+i,'-o',path])
 g.drawImage(await loadImage(path),i*256-cx,m*256-cz,256.1,256.1)
 }
 g.restore();g.save();g.translate(620,j*150+77)
 g.fillStyle='#0c1921';g.fillRect(-620,-77,1240,19);g.fillStyle='#fee08b';g.font='13px Arial';g.fillText(name,-616,-63)
 for(let i=-85;i<=85;i+=5){
   g.fillStyle=i%10?'#fdd7a8':'#69fff6'
   if(i%10===0&&i>=-70)g.fillText(i,i*7-7,-63)
   g.fillRect(i*7,-58,1,19);g.fillRect(i*7,44,1,28)
 }
 g.beginPath();for(let i=-87;i<=87;i++){
 let [u,v]=p.at(t+i);g.lineTo(((u-x)*Math.cos(ang)+(v-z)*Math.sin(ang))*7,((v-z)*Math.cos(ang)-(u-x)*Math.sin(ang))*7)
 }
 g.strokeStyle='#00d7ff7d';g.lineWidth=1;g.stroke();g.restore()
}
g.fillStyle='#0c1921';g.fillRect(0,1350,1240,76)
g.fillStyle='#fbefd8';g.font='17px Arial'
g.fillText('Spring 2025   ·   MassGIS, Commonwealth of Massachusetts    /    Roads © OpenStreetMap contributors, ODbL 1.0',16,1380)
g.fillText('Scale in metres from the rail crossing. Cyan shows the road centerline. State and College pass under bridges.',16,1407)
fs.writeFileSync('output/gable-study/crossings.png',c.toBuffer('image/png'))
