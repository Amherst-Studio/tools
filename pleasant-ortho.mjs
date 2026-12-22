// Diagnostic only. No ortho photography ships in the game.
import fs from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {execFileSync} from 'node:child_process'
const dir='.cache/east-street/',scale=5,extent=320,height=940,left=-175,north=-1820
fs.mkdirSync(dir,{recursive:true})
fs.mkdirSync('.cache/road-survey',{recursive:true})
const canvas=createCanvas(extent*scale,height*scale),g=canvas.getContext('2d')
g.scale(scale,scale)
function tile(x,z){
 const lat=(42.39-z/111090)*Math.PI/180
 return [(x/82350-72.515+180)/360*524288,(1-Math.asinh(Math.tan(lat))/Math.PI)/2*524288]
}
const [u,v]=tile(left,north),S=360*82350/524288,T=1/(tile(left,north+1)[1]-v)
if(!fs.existsSync('.cache/mass-ortho.json'))
 execFileSync('curl',['-fsSL','--max-time','40','https://www.arcgis.com/sharing/rest/content/items/a3bbd504c80746ac9aedc7b5ca4e0d00?f=json','-o','.cache/mass-ortho.json'])
const url=JSON.parse(fs.readFileSync('.cache/mass-ortho.json')).url
if(!url.startsWith('https://tiles.arcgis.com/'))throw Error('Review MassGIS aerial service')
for(let i=Math.floor(u);i<u+extent/S;i++)for(let j=Math.floor(v);j<v+height/T;j++){
 const path='.cache/road-survey/'+i+'-'+j+'.jpg'
 if(!fs.existsSync(path))execFileSync('curl',['-fsSL','--max-time','24','--retry','2',url+'/tile/19/'+j+'/'+i,'-o',path])
 g.drawImage(await loadImage(path),(i-u)*S,(j-v)*T,S+.1,T+.1)
}
fs.writeFileSync(dir+'survey.jpg',canvas.toBuffer('image/jpeg',95))

