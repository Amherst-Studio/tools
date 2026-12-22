// Offline source for survey-roofs.py. Only a median lightness class is
// retained from each roof plane. Nothing photographic enters the player.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {existsSync,readFileSync,mkdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import map from '../src/map.json' with {type:'json'}
import {terrain} from './terrain.mjs'
import {roofline} from './roofline.mjs'
import audit from '../src/downtown-roofs.json' with {type:'json'}
import {wings} from './roof-wings.mjs'
import {facades,steps} from './district-plan.mjs'
import {inside} from '../src/geo.js'
const rasters=new Map(),faces=[]
mkdirSync('.cache/road-survey',{recursive:true})
async function lightness(x,z){
 const lat=(42.39-z/111090)*Math.PI/180
 const u=(x/82350-72.515+180)/360*524288,v=(1-Math.asinh(Math.tan(lat))/Math.PI)/2*524288
 const i=Math.floor(u),j=Math.floor(v),path='.cache/road-survey/'+i+'-'+j+'.jpg'
 if(!rasters.has(path)){
   if(!existsSync(path)){
     const meta='.cache/mass-ortho.json'
     if(!existsSync(meta))execFileSync('curl',['-fsSL','--max-time','30','https://www.arcgis.com/sharing/rest/content/items/a3bbd504c80746ac9aedc7b5ca4e0d00?f=json','-o',meta])
     const {url}=JSON.parse(readFileSync(meta))
     if(!url.startsWith('https://tiles.arcgis.com/'))throw Error('Review MassGIS tile endpoint')
     execFileSync('curl',['-fsSL','--max-time','24','--retry','2',url+'/tile/19/'+j+'/'+i,'-o',path])
   }
   const ctx=createCanvas(256,256).getContext('2d')
   ctx.drawImage(await loadImage(path),0,0,256,256)
   rasters.set(path,ctx.getImageData(0,0,256,256).data)
 }
 const data=rasters.get(path),k=4*(Math.floor((u-i)*256)+256*Math.floor((v-j)*256))
 return .2126*data[k]+.7152*data[k+1]+.0722*data[k+2]
}
for(const {x,z,status}of audit.results){
 if(status==='custom')continue
 const b=map.buildings.find(r=>r[0]===x&&r[1]===z),p=b[7],xs=p.filter((_,i)=>!(i&1)),zs=p.filter((_,i)=>i&1)
 const t=terrain(x,z)+roofline(x,z,b[5]).height
 const [axis,k,y]=(facades.has([x,z].join())&&steps.get(x))||['x',null,null]
 const sections=wings(x,xs.map((a,i)=>[a,zs[i]]),t)?.planes
 const sample=Array.from({length:sections?.length??2},()=>[])
 for(let a=Math.min(...xs)+.31;a<Math.max(...xs);a+=.78)for(let c=Math.min(...zs)+.31;c<Math.max(...zs);c+=.78){
   if(![[1,0],[-1,0],[0,1],[0,-1],[0,0]].every(([u,v])=>inside(a+1.38*u,c+1.38*v,p)))continue
   const rear=k!==null&&(axis==='-x'?-a:axis==='z'?c:a)<k
   const j=sections?sections.findIndex(wing=>inside(a,c,wing.p.flat())):+rear
   if(j>=0)sample[j].push(await lightness(a,c))
 }
 const tones=sample.map(s=>{
    const v=s.sort((a,b)=>a-b)[s.length>>1]
    return v==null?null:v>=209?'chalk':v>134?'zinc':'slate'
 })
 faces.push({x,z,p,axis,k,t,y,tones,sections})
}
console.log(JSON.stringify(faces))
