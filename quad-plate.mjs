// Side by side with the local ground plan for review only. None of the
// 2025 orthophotography is embedded in the native player's textures.
import {readFileSync as read,writeFileSync as write,existsSync as exists,mkdirSync} from 'node:fs'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {createCanvas,loadImage} from '@napi-rs/canvas'

const folder='.cache/quad/',out='output/quad-study/'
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
import {names} from './college-row.mjs'
import survey from '../src/quad-ground.json' with {type:'json'}
import data from '../src/map.json' with {type:'json'}
mkdirSync(out,{recursive:true})
mkdirSync(folder,{recursive:true})
const aerialImage=await aerial('main',-432,1900,440,19)
const width=324,height=254,left=-385,north=2009
const full=width*6+48,canvas=createCanvas(full,3*height+202),g=canvas.getContext('2d')
function label(x,y,text,size,color='#f4f2e7',bold=true){
 g.fillStyle=color;g.font=(bold?'bold ':'')+size+'px Arial';g.fillText(text,x,y)
}
g.fillStyle='#172420';g.fillRect(0,0,canvas.width,canvas.height)
label(18,47,'Amherst College    /    Main Quad',34)
label(full-357,47,'NORTH  ↑          1 : 1 GAME WORLD',19,'#dce0cd')
const edges=['#2bdfee','#2bdfee','#2bdfee','#778bff','#9fb2c8','#5786f4']
for(let side=0;side<=1;side++){
 const start=16+side*(width*3+16)
 label(start,94,side?'02     Campus model over the same aerial':'01     MassGIS    /    Spring 2025',24,'#c6d8c9')
 g.save();g.translate(start,110);g.scale(3,3)
 g.beginPath();g.rect(0,0,width,height);g.clip()
 g.translate(-left,-north)
 g.drawImage(aerialImage,-432,1900,440,440)
 if(side){
   g.fillStyle='#04181066';g.fillRect(left,north,width,height)
   g.globalAlpha=.76
   for(const [j,l,r,b] of survey.runs)if(b){
     g.fillStyle=edges[b];g.fillRect(l/2,j/2,(r-l)/2,.5)
   }
   g.globalAlpha=1
   const outline=(pts,stroke,size,fill)=>{
     g.beginPath();for(const [x,z]of pts)g.lineTo(x,z)
     if(fill){g.closePath();g.fillStyle=fill;g.fill()}
     g.strokeStyle=stroke;g.lineWidth=size;g.stroke()
   }
   for(const [,type,p]of survey.marks)outline(p,'#fff',.48)
   for(const [x,z,,,,,n,p]of data.buildings)if(names.includes(n)&&x>left&&x<0&&z>2000&&z<2250)
     outline(Array.from({length:p.length/2},(_,j)=>p.slice(j*2,j*2+2)),'#ffcd65',.76,'#c36e1a50')
   for(const [id,x,z]of survey.crowns){
     g.fillStyle='#b0ef75';g.beginPath();g.arc(x,z,1.26,0,2*Math.PI);g.fill()
     g.lineWidth=.32;g.strokeStyle='#173523';g.stroke()
   }
 }
 g.fillStyle='#172420d9';g.fillRect(left+3,north+height-13,37,10)
 g.fillStyle='#fff';g.fillRect(left+5,north+height-9,20,1)
 label(left+27,north+height-7,'20 m',4)
 g.restore()
}
const y=canvas.height-47
label(16,y,'© OpenStreetMap contributors    /    Town of Amherst, 2009    /    USGS, 2015',20,'#dce0cd',false)
;[['Buildings','#ffcd65'],['Paths',edges[1]],['Paved lanes',edges[5]],['Trees','#b0ef75'],['Paint','#fff']].forEach(([name,tint],index)=>{
 const x=full/2+8+index*190
 g.fillStyle=tint;g.fillRect(x,y-17,18,18);label(x+30,y,name,21)
})
write(out+'overlay.jpg',canvas.toBuffer('image/jpeg',94))
