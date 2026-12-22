// Side by side with the local ground plan for review only. None of the
// 2025 orthophotography is embedded in the native player's textures.
import {readFileSync as read,writeFileSync as write,existsSync as exists,mkdirSync} from 'node:fs'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {createCanvas,loadImage} from '@napi-rs/canvas'

const folder='.cache/farmroad/',out='output/farmroad-study/'
async function aerial(name,left,north,extent,zoom){
 if(exists(folder+name+'.jpg'))return loadImage(folder+name+'.jpg')
 const service=JSON.parse(read('.cache/mass-ortho.json')).url
 if(!service.startsWith('https://tiles.arcgis.com/'))throw Error('Review aerial source')
 const canvas=createCanvas(extent*3,extent*3),g=canvas.getContext('2d')
 g.scale(3,3)
 const n=2**zoom,tile=(x,z)=>[(x/82350-72.515+180)/360*n,(1-Math.asinh(Math.tan((42.39-z/111090)*Math.PI/180))/Math.PI)*.5*n]
 const [u,v]=tile(left,north),S=360*82350/n,T=extent/(tile(left,north+extent)[1]-v)
 for(let i=Math.floor(u);i<u+extent/S;i++)for(let j=Math.floor(v);j<v+extent/T;j++){
  const file=zoom===19?'.cache/road-survey/'+i+'-'+j+'.jpg':folder+zoom+'-'+i+'-'+j+'.jpg'
  if(!exists(file))await promisify(execFile)('curl',['-fsSL','--max-time','24','--retry','2',service+'/tile/'+zoom+'/'+j+'/'+i,'-o',file])
  g.drawImage(await loadImage(file),(i-u)*S,(j-v)*T,S+.1,T+.1)
 }
 write(folder+name+'.jpg',canvas.toBuffer('image/jpeg',94))
 return loadImage(folder+name+'.jpg')
}
import {route} from './schoolpath-plan.mjs'
mkdirSync(folder,{recursive:true});mkdirSync(out,{recursive:true})
const photo=await aerial('campus',-48,108,704,19)
const canvas=createCanvas(1554,2298),g=canvas.getContext('2d')
const X=x=>3*(x+33),Y=z=>3*(z-138)+194
const ink='#112929',paper='#fffaf0',gold='#ffcd58'
g.fillStyle=ink;g.fillRect(0,0,1554,2298)
function print(s,x,y,size,color=paper,font='Helvetica Neue',weight=500){
 g.fillStyle=color;g.font=weight+' '+size+'px "'+font+'"';g.fillText(s,x,y)
}
print('AMHERST    /    THE LONG WAY HOME',58,65,29,gold)
print('The walk between schools',52,149,76,paper,'Georgia')
print('806 m',1289,141,49)
g.drawImage(photo,45,90,1554,1974,0,194,1554,1974)
g.fillStyle='#0b211f42';g.fillRect(0,194,1554,1974)
g.lineJoin=g.lineCap='round'
function stroke(color,size){g.strokeStyle=color;g.lineWidth=size;g.stroke()}
g.beginPath()
for(const [x,z]of route)g.lineTo(X(x),Y(z))
stroke('#0d2626ef',19);stroke(gold,10)
function spot(idx,label,dx,dy){
 const [u,v]=route.at(idx),x=X(u),y=Y(v),tx=x+dx,ty=y+dy
 g.font='600 35px "Helvetica Neue"'
 const w=g.measureText(label).width+46
 g.beginPath();g.moveTo(x,y);g.lineTo(tx,ty)
 stroke(ink,9);stroke(paper,4)
 g.fillStyle=ink;g.beginPath();g.roundRect(tx+(dx<0?-w:0),ty-37,w,73,12);g.fill()
 print(label,tx+(dx<0?-w:0)+23,ty+12,35,paper,'Helvetica Neue',600)
 g.fillStyle=gold;g.beginPath();g.arc(x,y,14,0,Math.PI*2);g.fill();stroke(ink,6)
}
spot(0,'Strong Street',119,-93)
spot(13,'Wildwood Elementary',505,-75)
spot(35,'Tennis courts',-118,40)
spot(50,'Bus loop',-125,130)
spot(58,'Regional Middle School',-240,75)
spot(-1,'Chestnut Street',-240,-55)
g.fillStyle=ink;g.fillRect(47,2021,355,108)
print('100 m',77,2070,32)
g.fillStyle=paper;g.fillRect(76,2092,300,7)
print('N ↑',1326,2075,40)
print('Gold shows the route tested in the game.   •   North is up.',54,2220,30)
print('MassGIS 2025 aerial imagery    /    MassDOT 606229    /    © OpenStreetMap contributors',54,2265,26,'#abc7bf')
write(out+'route.jpg',canvas.toBuffer('image/jpeg',95))
