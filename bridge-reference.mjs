// Render two registered aerial detail windows and the road center profiles
// from the signed build. Display heights in metres above the game datum.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {existsSync,mkdirSync} from 'node:fs'
const dir='output/gradecurve/'
const file=JSON.parse(read(dir+'heights.json')).reverse()
const C=createCanvas(1830,1160),g=C.getContext('2d')
const ink='#f8f5e9',sub='#b4c7c4',jade='#73dfbd',gold='#ffb87a',slate='#243e42',bg='#10262b'
function type(s,x,y,size,col=ink,bold=false){
 g.fillStyle=col;g.font=(bold?'bold ':'')+size+'px Helvetica Neue, Arial';g.fillText(s,x,y)
}
function line(x,y,a,b,c,w=1){
 g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.lineWidth=w;g.strokeStyle=c;g.stroke()
}
g.fillStyle=bg;g.fillRect(0,0,C.width,C.height)
type('THE LONG WAY HOME    /    HADLEY, MASSACHUSETTS',52,50,20,jade,true)
type('Two roads above Route 116',50,112,53,ink,true)
type('Spring 2025    /    North ↑',54,167,23,sub)
type('Road height from west to east',610,167,23,sub)
line(1160,157,1223,157,jade,6);type('New crossing',1236,166,22)
g.setLineDash([11,6]);line(1455,157,1515,157,gold,5);g.setLineDash([]);type('Previous build',1530,166,22)
mkdirSync('.cache/road-survey',{recursive:true})
if(!existsSync('.cache/mass-ortho.json'))
 execFileSync('curl',['-fsSL','--max-time','40','https://www.arcgis.com/sharing/rest/content/items/a3bbd504c80746ac9aedc7b5ca4e0d00?f=json','-o','.cache/mass-ortho.json'])
const layer=JSON.parse(read('.cache/mass-ortho.json'))
const pixel=(x,z)=>[(x/82350+107.485)/360*2**27,(1-Math.asinh(Math.tan((42.39-z/111090)*Math.PI/180))/Math.PI)*2**26]
for(const [k,o] of file.entries()){
 let base=205+441*k
 const [x,z]=k===0?[-2129,630]:[-2240,1822]
 const [cx,cy]=pixel(x,z),sx=pixel(x+1,z)[0]-cx,sy=pixel(x,z+1)[1]-cy
 const r=3.93
 g.save();g.beginPath();g.rect(52,base,510,388);g.clip()
 for(let a=Math.floor((cx-255*sx/r)/256);a<=(cx+255*sx/r)/256;a++)
 for(let b=Math.floor((cy-194*sy/r)/256);b<=(cy+194*sy/r)/256;b++){
   let path='.cache/road-survey/'+a+'-'+b+'.jpg'
   if(!existsSync(path)&&layer.url.startsWith('https://tiles.arcgis.com/'))
       execFileSync('curl',['-fsSL','--max-time','30',layer.url+'/tile/19/'+b+'/'+a,'-o',path])
   g.drawImage(await loadImage(path),307+(a*256-cx)*r/sx,base+194+(b*256-cy)*r/sy,256*r/sx+.15,256*r/sy+.15)
 }
 g.restore()
 type(o.name,610,base+32,35,ink,true)
 type(o.length.toFixed(1)+' m long     /     '+o.width.toFixed(1)+' m wide',1412,base+30,23,sub)
 const X=d=>1214+d*7.32,Y=h=>base+68+(53-h-95)*30
 for(let i of [44,46,48,50,52]){
   line(X(-75),Y(i-95),X(75),Y(i-95),slate,1.4)
   type(i+' m',601,Y(i-95)+6,19,sub)
 }
 for(let v of o.roads){
   g.fillStyle='#243e42';g.fillRect(X(v-4.8),base+65,9.6*7.32,248)
 }
 for(let i of [1,2]){
   g.beginPath();for(let p of o.profile)g.lineTo(X(p[0]),Y(p[i]))
   g.strokeStyle=i===1?gold:jade;g.lineWidth=5.6;g.setLineDash(i===1?[12,7]:[]);g.stroke()
 }
 g.setLineDash([])
 const mid=o.profile[150]
 for(let t of [-75,-50,-25,0,25,50,75])type(t===0?'Centre':(t<0?'−':'')+Math.abs(t)+' m',X(t)-27,base+386,20,sub)
 const left=X(0)-1
 line(left,Y(mid[1])-12,left,Y(mid[2])+10,ink,2)
 const diff=mid[2]-mid[1]
 type('+'+diff.toFixed(1)+' m',left+28,(Y(mid[2])+Y(mid[1]))/2,23,ink,true)
 type('Route 116 below',X(0)-88,base+344,19,ink)
}
type('Aerials © Commonwealth of Massachusetts, MassGIS 2025     /     Deck dimensions from the FHWA National Bridge Inventory',52,1101,21,ink)
type('The vertical scale is exaggerated. The two shaded bands mark the bypass. Heights are modeled using USGS elevations and © OpenStreetMap contributors.',52,1138,19,sub)
write(dir+'crossings.jpg',C.toBuffer('image/jpeg',94))
