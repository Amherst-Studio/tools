// Optional reference checks for road artwork and signal placement.
// Aerials stay outside the player. Do not use personal map accounts.
import {corridor,schoolStudy} from './chestnut-sites.mjs'
import {drawMarkings} from './marking-overlay.mjs'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createCanvas,loadImage} from '@napi-rs/canvas'
const cache='.cache/road-survey/'
fs.mkdirSync(cache,{recursive:true})
function download(url,file){
 if(!fs.existsSync(file))execFileSync('curl',['-fsSL','--max-time','60','--retry','2',url,'-o',file])
}
const report='https://gisstg.massdot.state.ma.us/arcgis/rest/services/Assets/SignsSignals/MapServer/0/query?'
download(report+new URLSearchParams({geometry:'-72.64,42.27,-72.258,42.466',geometryType:'esriGeometryEnvelope',inSR:'4326',spatialRel:'esriSpatialRelIntersects',outSR:'4326',outFields:'SIGNALID,STATUS,SIGNAL_TYPE',f:'geojson'}),'.cache/signals-massdot.json')
download('https://www.arcgis.com/sharing/rest/content/items/a3bbd504c80746ac9aedc7b5ca4e0d00?f=json','.cache/mass-ortho.json')
const url=JSON.parse(fs.readFileSync('.cache/mass-ortho.json')).url
if(!url.startsWith('https://tiles.arcgis.com/'))throw Error('Review the aerial service URL before use')
fs.mkdirSync('output/road-reference',{recursive:true})
const sites=[['cherry',11,-1629],['eastman',-54.1,-943.9],['high',337,775.5],['wildwood',154,232],['loop',659,-1069],['state',-177,-2839],['kellogg',-405,1382],['common',-399,1593],['mall',-2685,3395],['strong',-160,187],['school-lane',360,710]]
sites.push(['mill',-374,-2849])
const school=process.argv[2]==='--schoolway'
if(school)fs.mkdirSync(schoolStudy,{recursive:true})
for(const [name,x,z] of school?corridor:sites){
 if(!school&&process.argv[2]&&process.argv[2]!==name)continue
 const lat=(42.39-z/111090)*Math.PI/180,lon=x/82350-72.515,n=2**19
 const u=(lon+180)/360*n,v=(1-Math.asinh(Math.tan(lat))/Math.PI)/2*n
 const canvas=createCanvas(512,512),g=canvas.getContext('2d')
 for(let i=Math.round(u)-1;i<=Math.round(u);i++)for(let j=Math.round(v)-1;j<=Math.round(v);j++){
  const path=cache+i+'-'+j+'.jpg'
  download(url+'/tile/19/'+j+'/'+i,path)
  g.drawImage(await loadImage(path),(i-Math.round(u)+1)*256,(j-Math.round(v)+1)*256)
 }
 drawMarkings(name,x,z,Math.round(u)-1,Math.round(v)-1,school?schoolStudy:undefined)
 console.log(name,'projected center in pixels',Math.round(256*(1+u-Math.round(u))),Math.round(256*(1+v-Math.round(v))))
 if(school){fs.writeFileSync(schoolStudy+name+'.png',canvas.toBuffer('image/png'));continue}
 fs.writeFileSync(cache+name+'.png',canvas.toBuffer('image/png'))
 if(['eastman','kellogg','high','mall','cherry','loop','strong','state','mill'].includes(name))fs.copyFileSync(cache+name+'.png','output/road-reference/'+name+'.png')
}
