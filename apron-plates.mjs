// Side by side with the local ground plan for review only. None of the
// 2025 orthophotography is embedded in the native player's textures.
import {readFileSync as read,writeFileSync as write,existsSync as exists} from 'node:fs'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import records from '../src/aprons.json' with {type:'json'}
const folder='.cache/aprons/',out='output/apron-study/'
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
const plates=[
 ['maplewood-circle',873,476,133],['lincoln',-784,1444,132],
 ['jeffrey-east',-688,3286,145],['woodlot',2280,4482,130],
 ['maplewood',623.2,543.9,100],['sacco',745,-1885,130],['jeffrey',-849,3321,130],
 ['wildflower',2652,4582,150],['palley',3174,4283,140],['forestedge',395,-1946,120],
 ['blackberry',825,-1735,110],['spaulding',746,1304,140],['pondview',-1803,5811,146],
 ['teawaddle',-328,-2009,112],['aubinwood',3151,2176,160],['shays',263,4711,137]]
for(let [name,x,z,n]of plates){
 const l=x-n/2,t=z-n/2
 const base=await aerial(name,l,t,n,19)
 const c=createCanvas(n*6,n*3),ctx=c.getContext('2d')
 ctx.drawImage(base,0,0)
 ctx.drawImage(base,n*3,0)
 ctx.translate(3*n,0);ctx.scale(3,3);ctx.translate(-l,-t)
 ctx.beginPath();ctx.rect(l,t,n,n);ctx.clip()
 for(let [kind,id,rings] of records){
    if(!rings[0].some(([u,v])=>u>=l&&v>=t&&u<l+n&&v<t+n))continue
    ctx.beginPath()
    for(let ring of rings){
      ctx.moveTo(...ring[0]);for(let p of ring.slice(1))ctx.lineTo(...p);ctx.closePath()
    }
    const ink={drive:'#6eeacf',path:'#fff3b3',gravel:'#ffb962',return:'#76b8ff',collar:'#76b8ff',island:'#e6ef86'}[kind]
    ctx.fillStyle=ink+'7c';ctx.strokeStyle=ink;ctx.lineWidth=.29;ctx.fill('evenodd');ctx.stroke()
 }
 write(out+name+'.jpg',c.toBuffer('image/jpeg',96))
 console.log(name)
}
