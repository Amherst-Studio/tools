// Side by side with the local ground plan for review only. None of the
// 2025 orthophotography is embedded in the native player's textures.
import {readFileSync as read,writeFileSync as write,existsSync as exists,mkdirSync} from 'node:fs'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {createCanvas,loadImage} from '@napi-rs/canvas'

const folder='.cache/bays/',out='output/bays-plan/'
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
mkdirSync(out,{recursive:true})
mkdirSync(folder,{recursive:true})
mkdirSync('.cache/road-survey/',{recursive:true})
const plates=[["amity", -477, 1614, 92], ["townhall", -290, 1624, 98], ["spring", -352, 1685, 90], ["pray", -294, 1095, 128], ["kellogg", -327, 1393, 115], ["prospect", -495, 1429, 156], ["east", -436, -321, 183], ["southwest", -1464, 1038, 249], ["track", -1466, 766, 172], ["valley", -806, -1013, 264], ["school", 227, 1188, 164], ["hicks", -1601, -247, 200], ["visitor", -852, 578, 141]]
const {paving,paint,solar}=JSON.parse(read('src/parking.json'))
const cars=JSON.parse(read('output/bays-study/placements.json'))
for(let [name,x,z,n]of plates){
 const l=x-n/2,t=z-n/2
 const base=await aerial(name,l,t,n,19)
 const c=createCanvas(n*6,n*3),ctx=c.getContext('2d')
 ctx.drawImage(base,0,0)
 ctx.drawImage(base,n*3,0)
 ctx.translate(3*n,0);ctx.scale(3,3);ctx.translate(-l,-t)
 ctx.beginPath();ctx.rect(l,t,n,n);ctx.clip()

 const inFrame=([u,v])=>u>=l-12&&v>=t-12&&u<l+n+12&&v<t+n+12
 const path=points=>{
  ctx.moveTo(...points[0])
  for(let i=1;i<points.length;i++)ctx.lineTo(...points[i])
 }
 for(const [,rings]of paving){
   ctx.beginPath()
   for(const ring of rings){path(ring);ctx.closePath()}
   ctx.fillStyle='#1c609275';ctx.strokeStyle='#72ebff';ctx.lineWidth=.34;ctx.fill('evenodd');ctx.stroke()
 }
 ctx.beginPath()
 for(const [,,pts]of paint)if(pts.some(inFrame))path(pts)
 ctx.strokeStyle='#ffea75';ctx.lineWidth=.34;ctx.stroke()
 ctx.fillStyle='#61f5cbda'
 for(const [,,,,u,,v,a,k]of cars)if(inFrame([u,v])){
    ctx.save();ctx.translate(u,v);ctx.rotate(a);ctx.scale(k,k)
    ctx.fillRect(-.95,-2.35,1.9,4.7);ctx.restore()
 }
 for(const [,,u,v,w,d,a,legs]of solar){
   ctx.save();ctx.translate(u,v);ctx.rotate(a)
   ctx.strokeStyle='#ffab55';ctx.lineWidth=.46;ctx.strokeRect(-w/2,-d/2,w,d)
   ctx.restore()
   ctx.fillStyle='#ff9331'
   for(const [,,X,Z]of legs){ctx.beginPath();ctx.arc(X,Z,.76,0,Math.PI*2);ctx.fill()}
 }
 write(out+name+'.jpg',c.toBuffer('image/jpeg',95))
}
console.log(plates.length,'parking overlays')
