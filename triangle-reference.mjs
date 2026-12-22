// Local QA only. The player uses authored shapes, never ortho pixels.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {at,corners,islands,hub,apronRadius,coreRadius} from './triangle-plan.mjs'
import rules from '../Unity/Assets/Resources/RoadRules.json' with {type:'json'}
const dest='output/stripe-study/',W=900
// Same Mercator registration as the road reference sheets.
const cx=at([560,560])
const pixel=(x,z)=>[(x/82350+107.485)/360*2**27,(1-Math.asinh(Math.tan((42.39-z/111090)*Math.PI/180))/Math.PI)*2**26]
const [u,v]=pixel(...cx),sx=pixel(cx[0]+1,cx[1])[0]-u,sy=pixel(cx[0],cx[1]+1)[1]-v
const canvas=createCanvas(1920,1184),g=canvas.getContext('2d')
const paper='#f2f2e8',blue='#67dbd3',gold='#f4b648'
function type(t,x,y,size,color=paper,bold=true){
 g.font=(bold?'bold ':'')+size+'px Helvetica Neue, Arial'
 g.fillStyle=color;g.fillText(t,x,y)
}
g.fillStyle='#142528';g.fillRect(0,0,1920,1184)
type('AMHERST   /   KENDRICK PARK',40,51,19,blue)
type('East Pleasant Street at Triangle Street',38,113,48)
type('N ↑',1820,99,26)
type('Spring 2025 aerial',40,167,25)
type('Curbs, islands and in-game markings',980,167,25)
const size=1120/11,ratio=W/size
function select(x){
 g.save();g.beginPath();g.rect(x,190,W,W);g.clip()
 g.translate(x+W/2,190+W/2);g.scale(ratio,ratio);g.translate(-cx[0],-cx[1])
}
select(40)
for(let i=Math.floor((u-size*sx/2)/256);i<=Math.floor((u+size*sx/2)/256);i++)
 for(let j=Math.floor((v-size*sy/2)/256);j<=Math.floor((v+size*sy/2)/256);j++){
    const file='.cache/road-survey/'+i+'-'+j+'.jpg'
    g.drawImage(await loadImage(file),cx[0]+(i*256-u)/sx,cx[1]+(j*256-v)/sy,256/sx+.04,256/sy+.04)
 }
g.restore()
g.drawImage(canvas,40,190,W,W,980,190,W,W)
g.fillStyle='#0a242898';g.fillRect(980,190,W,W)
select(980)
function path(p,stroke,fill,width=.205){
 g.beginPath()
 for(const [x,z]of p)g.lineTo(x,z)
 if(fill){g.closePath();g.fillStyle=fill;g.fill()}
 if(stroke){g.lineWidth=width;g.strokeStyle=stroke;g.stroke()}
}
for(const p of corners)path(p,blue)
for(const p of islands)path(p,blue,'#88d0c373')
for(const r of [apronRadius,coreRadius]){
 g.beginPath();g.arc(...hub,r,0,2*Math.PI)
 g.fillStyle=r===coreRadius?'#5a9a65aa':'#c8846877';g.fill()
 g.lineWidth=.19;g.strokeStyle=blue;g.stroke()
}
const pack=read('Amherst.app/Contents/Resources/Data/StreamingAssets/Amherst/paint.bin')
const [,,start,bytes]=rules.index.find(([i,j])=>i===-3&&j===6)
for(let i=start;i<start+bytes;i+=13){
 const p=[]
 for(let k=1;k<13;k+=4)p.push([pack.readUInt16LE(i+k)/400-436,pack.readUInt16LE(i+k+2)/400+860])
 const c=pack[i]===1?gold:'#ffffff'
 path(p,c,c,.045)
}
for(const [x,z,u,v,,,,,,id,h,,d,...q] of rules.bars)if(id<=-11&&id>=-15)for(const p of [[x+u*h-v*d,z+v*h+u*d],...(q.length?[q]:[])]){
 g.beginPath();g.arc(...p,.59,0,Math.PI*2);g.fillStyle='#ff7158';g.fill()
 g.strokeStyle=paper;g.lineWidth=.17;g.stroke()
}
g.restore()
type('MassGIS, Commonwealth of Massachusetts   ·   © OpenStreetMap contributors',40,1136,18,paper,false)
type('Each panel is 102 m across. Estimated geometry for gameplay.',40,1164,17,'#afc5c1',false)
type('Curbs & islands',980,1137,19,blue)
type('White paint',1162,1137,19)
type('Yellow paint',1307,1137,19,gold)
type('Yield signs',1456,1137,19,'#ff8b72')
g.fillStyle=paper;g.fillRect(1779,1131,ratio*10,4)
type('10 m',1798,1122,17)
write(dest+'reference.jpg',canvas.toBuffer('image/jpeg',94))
