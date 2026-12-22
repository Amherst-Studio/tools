// In-memory sampling only. No aerial image is written to the game.
import marks from './crossings.json' with {type:'json'}
const tiles=[
 ["156545-193885.jpg", "road-survey", "adf8ff54a1b3607d869a8b5d901814df621720c777ea2f75c601e5636bd65cee"],
 ["156546-193885.jpg", "strong-town", "2813b9e8f1054f3bd7c5887e8d1faa351f5ae92a140f81c31eaa356516569483"],
 ["156545-193886.jpg", "road-survey", "8d05d9ca211e4d7f4c8d83a71b6183f729df9ce513405f237100180a8c2a3f3b"],
 ["156542-193885.jpg", "road-survey", "02d8a4479d40f98b24f7be665ae6e6a3e0394e00e99820e63b00c3f7684459ba"],
 ["156542-193886.jpg", "road-survey", "21e6ab04fde772290bc4044c129d0a4bed32b8e26564407d6887e785e239279f"],
 ["156543-193885.jpg", "road-survey", "bfac2ff6e6b40a260e55f03878dede8312999fba7c7b2b94348855f3bad8f0e0"],
 ["156543-193886.jpg", "road-survey", "bb6124a2568bd13dbfb699a5d5b48df08b06de0a858909119d0b7c448c432971"],
 ["156536-193861.jpg", "road-survey", "dfb36ede4b7816b8af9d1f4d0a042cecf69e318c174f23b62c8e4d5f102e95a6"],
 ["156537-193861.jpg", "road-survey", "4d9c9392807f86d5a939202a39925efe12607b01e75adfe09d17ffb3e0374cac"],
 ["156546-193886.jpg", "strong-town", "e39bb601b63e7ac75c306691cafbd51f7d84986d589605667ea10d61964e5906"],
 ["156545-193887.jpg", "junction-crossing", "f4948df42ca6cf933689e63be4e6e2a47a953473fe2f60242e8b276361157802"],
 ["156545-193888.jpg", "junction-crossing", "cc9fda7bdfa88420988eca182ff1b818acb00e3a076ff7493a8e41045e23607b"],
 ["156545-193889.jpg", "junction-crossing", "76f72ea96389f2b1fe2de36a9398af48e91ad78b309c26f97f7ef2ca6da360e1"],
 ["156545-193890.jpg", "junction-crossing", "1c2dca1ba8c18b5d0a0163955a8e03597390a2fc8824b38f540b213eced77f14"],
 ["156545-193891.jpg", "junction-crossing", "8220d880453a5d9e8b8ca86358cd302e4a9889abc85d54f650a660a19553ae78"]
]
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {loadImage,createCanvas} from '@napi-rs/canvas'
import {pathToFileURL} from 'node:url'
const {line}=await import(pathToFileURL('scripts/road-samples.mjs'))
const {default:map,survey}=await import(pathToFileURL('scripts/map-native.mjs'))
const {southStriped}=await import(pathToFileURL('scripts/field/junction/street.mjs'))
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
assert(!southStriped(963,survey)&&southStriped(2851,survey))
const route=line(roads[963][2]),q=inspect(route)
const overall=profile(q),blocks=[]
for(let i=0;i<q.length;i+=80)blocks.push(profile(q.slice(i,i+80)))
const report={tiles:tiles.length,controls:{mainCenter:main.yellow,strongNorth:northWhite},length:route.s,overall,blocks}
const mean=(n,f)=>Array.from({length:n},(_,i)=>f(i)).reduce((a,b)=>a+b)/n
function peak(s,fn,flank){
 let best={level:-Infinity}
 for(let j=-20;j<=20;j++){
   const station=s+.01*j,level=fn(station)
   if(level>best.level)best={station:+station.toFixed(2),level}
 }
 const {station,level}=best
 const bg=(fn(station-flank)+fn(station+flank))/2
 let lo=station,hi=station
 while(lo>station-1&&fn(lo)>(level+bg)/2)lo-=.01
 while(hi<station+1&&fn(hi)>(level+bg)/2)hi+=.01
 return [station,+(level-bg).toFixed(2),+(hi-lo).toFixed(2)]
}
for(const [key,x0,z0,m,w,west,pair] of [
 ['north',537.5,1574.17,.03,163,531,[1573.18,1575.24]],
 ['south',531,1586.91,.018,50,529,[1585.87,1588.03]]
]){
 const mark=marks[key]
 const vertical=s=>mean(20,j=>{
   const t=-.6+j*.06,x=s+mark.lean*t
   return sample([x,z0+(x-x0)*m+t])[0]
 })
 const horizontal=z=>mean(w,j=>{
   const x=west+j*.08
   return sample([x,z+m*(x-x0)])[0]
 })
 const bars=mark.bars.map(s=>peak(s,vertical,.66))
 const rails=pair.map(s=>peak(s,horizontal,.60))
 report[key]={bars,rails}
}
assert.equal(overall.n,1223)
assert(overall.valid>overall.n*.85)
assert(overall.yellow<main.yellow*.25&&Math.max(overall.left,overall.right)<northWhite*.6)
for(const b of blocks.filter(b=>b.n===80)){
 assert(b.valid>=40&&b.yellow<main.yellow*.4&&Math.max(b.left,b.right)<northWhite*.65)
}
for(const key of ['north','south']){
 const {bars,rails}=report[key],model=marks[key]
 assert.equal(bars.length,key==='north'?8:4)
 for(const [i,[x,contrast,width]] of bars.entries()){
   assert(Math.abs(x-model.bars[i])<.04)
   assert(contrast>(key==='north'?33:[80,56,35,20][i]))
   assert(width>=.35&&width<=.70)
 }
 for(const [i,[z,contrast,width]] of rails.entries()){
   assert(contrast>50&&width>.35&&width<.55)
   const [[x0,z0],[x1,z1]]=model.rails[i]
   const dz=z0+((key==='north'?537.5:531)-x0)*(z1-z0)/(x1-x0)-z
   assert(key==='north'?(dz>.25&&dz<.7):(dz>.8&&dz<1.6))
 }
}
console.log(JSON.stringify(report))
