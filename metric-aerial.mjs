// Unmodified MassGIS reference tiles in the local east/south frame, for inspection only.
import {readFileSync as read,writeFileSync as write,existsSync,mkdirSync} from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
const run=promisify(execFile)
const pixel=(x,z)=>[(x/82350+107.485)/360*2**27,(1-Math.asinh(Math.tan((42.39-z/111090)*Math.PI/180))/Math.PI)*2**26]
if(!existsSync('.cache/mass-ortho.json'))await run('curl',['-fsSL','--max-time','35','--retry','2','https://www.arcgis.com/sharing/rest/content/items/a3bbd504c80746ac9aedc7b5ca4e0d00?f=json','-o','.cache/mass-ortho.json'])
const url=JSON.parse(read('.cache/mass-ortho.json')).url
if(!url.startsWith('https://tiles.arcgis.com/'))throw Error(url)
mkdirSync('.cache/road-survey',{recursive:true})
export async function ortho(x,z,w,n){
 const tile=createCanvas(n,n),d=tile.getContext('2d')
 let [l,t]=pixel(x,z),[r,b]=pixel(x+w,z+w)
 const k=n/(r-l),m=n/(b-t)
 const jobs=[]
 for(let X=l>>8;X<=r>>8;X++)for(let Y=t>>8;Y<=b>>8;Y++)jobs.push([X,Y])
 await Promise.all(Array.from({length:4},async()=>{while(jobs.length){
  const [X,Y]=jobs.shift(),p='.cache/road-survey/'+X+'-'+Y+'.jpg'
  if(!existsSync(p))await run('curl',['-fsSL','--max-time','30','--retry','2',url+'/tile/19/'+Y+'/'+X,'-o',p])
  const a=await loadImage(p);d.drawImage(a,(X*256-l)*k,(Y*256-t)*m,256*k+.5,256*m+.5)
 }}))
 return tile
}
