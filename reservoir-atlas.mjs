// Review overlays only. Game geometry is generated independently.
import {readFileSync as read,writeFileSync as write,existsSync as exists} from 'node:fs'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import source from '../src/reservoirs.json' with {type:'json'}
const folder='.cache/reservoirs/',out='output/waters-study/'
const road=read('Unity/Assets/Amherst/Winsor.cs','utf8').split('Vector2[] Line={')[1].split('};')[0]
const line=[...road.matchAll(/new\(([\d.]+)f?,([\d.]+)f?\)/g)].map(m=>[+m[1],+m[2]])
if(line.length!==31)throw Error('Review crest survey')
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
const maps=[
 ['atkins','Atkins Reservoir',2170,-4060,800,17,0],
 ['hawley','Hawley Reservoir',5760,1460,460,18,1],
 ['hill','Hill Reservoir',5950,775,430,18,2],
 ['winsor','Quabbin  /  East end',14140,11260,480,19,4],
 ['west','Quabbin  /  West end',13850,11590,628,19,4],
 ['intake','Pelham  /  Western pond',5010,980,294,18,3]
]
for(const [id,title,x,z,extent,zoom,feature]of maps){
 const image=await aerial(id,x,z,extent,zoom)
 const canvas=createCanvas(1320,1556),g=canvas.getContext('2d'),size=1240,s=size/extent
 g.fillStyle='#0e2626';g.fillRect(0,0,1320,1556)
 const text=(str,x,y,color,font)=>{g.fillStyle=color;g.font=font;g.fillText(str,x,y)}
 text('AMHERST     /     THE LONG WAY HOME',40,55,'#ffc176','bold 23px Arial')
 text(title,40,125,'#fff8e3','bold 63px Georgia')
 text('N ↑',1200,117,'#eef9ee','bold 34px Arial')
 g.save();g.translate(40,161);g.beginPath();g.rect(0,0,size,size);g.clip()
 g.drawImage(image,0,0,size,size)
 g.lineJoin='round'
 function path(coords,color,width){
  g.beginPath()
  for(let [u,v]of coords)g.lineTo((u-x)*s,(v-z)*s)
  g.lineWidth=width+3;g.strokeStyle='#081c2077';g.stroke()
  g.lineWidth=width;g.strokeStyle=color;g.stroke()
 }
 for(let loop of source.waters[feature].loops)path(loop,'#ffcb64',3)
 if(feature===4){
  path(line,'#4cffff',3)
  const raw=JSON.parse(read('native/data/routes.bin')).roads[1282][2]
  g.setLineDash([10,9]);path(Array.from({length:raw.length/2},(_,i)=>raw.slice(i*2,i*2+2)),'#ff9696',2.8);g.setLineDash([])
 }
 const scale=extent>400?100:50
 g.fillStyle='#072024bd';g.fillRect(16,size-94,scale*s+48,77)
 text(scale+' m',40,size-56,'white','bold 25px Arial')
 g.fillStyle='white';g.fillRect(40,size-41,scale*s,5)
 g.restore()
 text('━  Mapped waterline',40,1465,'#ffcb64','bold 28px Arial')
 if(feature===4){
  text('━  New centerline',416,1465,'#4cffff','bold 28px Arial')
  text('┄  Earlier centerline',760,1465,'#ff9696','bold 28px Arial')
 }else text('Shore positions can change with water level.',446,1465,'#c2dacb','26px Arial')
 text('Spring 2025 imagery from MassGIS, Commonwealth of Massachusetts  •  © OpenStreetMap contributors, ODbL',40,1523,'#c2dacb','23px Arial')
 write(out+id+'.jpg',canvas.toBuffer('image/jpeg',93))
}
