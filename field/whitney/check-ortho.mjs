// In-memory sampling only. No aerial image is written to the game.
import tiles from './tiles.json' with {type:'json'}
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {loadImage,createCanvas} from '@napi-rs/canvas'
import {pathToFileURL} from 'node:url'
const {line}=await import(pathToFileURL('scripts/road-samples.mjs'))
const {default:map,survey}=await import(pathToFileURL('scripts/map-native.mjs'))
const {streetStriped}=await import(new URL('./paint.mjs',import.meta.url))
const images=new Map(),cc=createCanvas(256,256).getContext('2d')
for(const [name,cache,digest] of tiles){
 const path=['.cache/'+cache+'/'+name,'.cache/road-survey/'+name,process.argv[2]&&process.argv[2]+'/'+name]
  .find(p=>p&&fs.existsSync(p))
 assert(path,'Supply the local MassGIS tile '+name)
 const file=fs.readFileSync(path)
 assert.equal(createHash('sha256').update(file).digest('hex'),digest)
 const source=await loadImage(file)
 assert.equal(source.width,256);assert.equal(source.height,256)
 cc.drawImage(source,0,0)
 images.set(name,cc.getImageData(0,0,256,256).data)
}
function sample([x,z]){
 const col=256*524288*((x/82350-72.515+180)/360)-.5
 const row=256*262144*(1-Math.asinh(Math.tan((42.39-z/111090)*Math.PI/180))/Math.PI)-.5
 let l=0,y=0
 for(let n=Math.floor(col);n<=Math.ceil(col);n++)for(let j=Math.floor(row);j<=Math.ceil(row);j++){
   const data=images.get((n>>8)+'-'+(j>>8)+'.jpg')
   const k=4*(256*(j&255)+(n&255)),w=(1-Math.abs(n-col))*(1-Math.abs(j-row))
   if(!data)throw Error('Missing ortho '+(n>>8)+'-'+(j>>8)+' at '+x+','+z)
   const r=data[k],g=data[k+1],b=data[k+2]
   l+=w*(.2126*r+.7152*g+.0722*b)
   y+=w*(.5*(r+g)-b)
 }
 return [l,y]
}
function summary(arr){
 const q=arr.sort((a,b)=>a-b)
 return [.1,.5,.9].map(a=>+q[Math.floor(q.length*a)].toFixed(2))
}
// Scan within ±1.2 m of the mapped axis for a yellow response. Scan
// 1.8..3.7 m to each side for a lighter run than BOTH adjacent strips.
function peaks(road,s){
 const vals=Array.from({length:109},(_,i)=>sample(road.at(s,(i-54)*.10)))
 const high=(a,b,mode)=>Math.max(...vals.slice(a,b+1).map(([l,y],j)=>{
   const i=a+j,index=mode,back=vals[i-(mode?15:6)][index],forward=vals[i+(mode?15:6)][index]
   return index===0?l-Math.max(back,forward):y-(back+forward)/2
 }))
 return [road.at(s)[1],high(42,66,1),high(17,36,0),high(72,91,0),vals[54][0]]
}
const roads=map.roads.filter(r=>r[1]>=0)
function profile(q){
 const valid=q.filter(([,yellow,left,right,l])=>l>=105&&l<=180)
 return {n:q.length,valid:valid.length,yellow:summary(valid.map(p=>p[1]))[1],left:summary(valid.map(p=>p[2]))[1],right:summary(valid.map(p=>p[3]))[1]}
}
const inspect=path=>Array.from({length:Math.floor(path.s*4)},(_,j)=>peaks(path,(j+.5)/4))
// Positive checks on nearby measured lines in this same imagery.
const main=profile(inspect(line([350.2,1573,379.1,1574.6,403.6,1575.5,430.2,1576.9])).slice(0,240))
const test=line([30,197.4,36,196.8,40,196,46,194.2,50,192.6,56,190.2,60,188.8,66,186,72,183.6])
const northWhite=summary(Array.from({length:Math.floor(test.s*4)},(_,k)=>{
 const s=(k+.5)/4
 return Math.max(...Array.from({length:9},(_,i)=>{
    const d=(i-4)*.1
    return sample(test.at(s,d))[0]-Math.max(sample(test.at(s,d-.60))[0],sample(test.at(s,d+.60))[0])
 }))
}))[1]
assert(main.yellow>10&&northWhite>22)
const report={tiles:tiles.length,controls:{mainCenter:main.yellow,strongNorth:northWhite},routes:{}}
const spans={597:[[642,661]],716:[[916,938],[1028,1073],[1120,1138]],473:[[1311,1343],[1373,1455],[1510,1538]]}
for(const i of [597,716,473]){
 assert(!streetStriped(i,survey))
 const path=line(roads[i][2]),q=inspect(path)
 const blocks=[]
 for(let k=0;k+80<=q.length;k+=80)blocks.push(profile(q.slice(k,k+80)))
 const usable=blocks.filter(w=>w.valid>40)
 const peak=Math.max(...usable.map(w=>w.yellow))
 const overall=profile(q)
 const parts=spans[i].map(([z0,z1])=>[z0,z1,profile(q.filter(([z])=>z>=z0&&z<=z1))])
 assert(peak<main.yellow*.35&&overall.valid>q.length*.68)
 for(const row of [overall,...parts.map(row=>row[2])]){
   assert(row.yellow<main.yellow*.25&&Math.max(row.left,row.right)<northWhite*.7)
 }
 report.routes[i]={length:+path.s.toFixed(2),overall,usable20m:usable.length,blocks:blocks.length,peak,parts}
}
assert(streetStriped(2851,survey)&&streetStriped(477,survey)&&streetStriped(553,survey))
// Look for repeated transverse peaks in the remaining western paint.
// The western end is bright enough to infer a pitch, not a bar count.
const signal=s=>{
 let result=0
 for(let j=0;j<13;j++){
   const u=-.68+.11*j
   result+=sample([593.44-.114*(s-1051.6)+u,s+.127*u])[0]/13
 }
 return result
}
const rungs=[1049.09,1050.31,1051.63,1052.81].map(s=>{
 let best={contrast:-Infinity}
 for(let j=-25;j<=25;j++){
   const q=s+j*.01
   const contrast=signal(q)-(signal(q-.49)+signal(q+.49))/2
   if(contrast>best.contrast)best={z:+q.toFixed(2),contrast:+contrast.toFixed(2)}
 }
 return best
})
for(const [i,rung] of rungs.entries()){
 assert(rung.contrast>[8,16,35,41][i])
 if(i)assert(Math.abs(rung.z-rungs[i-1].z-1.24)<.1)
}
report.rungs=rungs
report.pitch=+( (rungs[3].z-rungs[0].z)/3 ).toFixed(3)
console.log(JSON.stringify(report,null,2))
