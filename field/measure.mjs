// Compare the same 1080p Wildwood chase-camera gates. Only the painted
// centerline in each row is sampled; use transverse pavement for contrast.
// Do not infer real-world widths, motion stability or GPU timing from PNGs.
import {loadImage,createCanvas} from '@napi-rs/canvas'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const baseline=process.argv[3]??'output/wildwood-final-drive',trial=process.argv[2]
const c=createCanvas(1920,1080).getContext('2d')
const patches={
 'gt-1':[
   ['near',622,591.7,783,592.5],
   ['mid',725,563.3,852,564.6],
   ['mid',779,541.6,871,545.1],
   ['far',860,528.1,971,531.15]
 ],
 'coupe-3':[
   ['far',1136,543.6,1187,538.9],
   ['far',1112,530.5,1173,523],
 ],
 'gt-2':[
   ['far',830,533.7,888,535.3],
   ['far',808,517.6,898,522.2],
 ]
}
const rnd=x=>Number(x.toFixed(2))
function measure(im,item){
 const [range,X,Y,U,V]=item
 const at=(x,y)=>{
  const i=4*(x+1920*y)
  return im[i]*.2126+im[i+1]*.7152+im[i+2]*.0722
 }
 const contrast=[],area=[]
 let run=0,gap=0,visible=0
 for(let x=X;x<=U;x++){
  const y=Math.round(Y+(V-Y)*(x-X)/(U-X))
  const bg=(at(x,y-3)+at(x,y+3)+at(x,y-4)+at(x,y+4))*.25
  const local=[-1,0,1].map(k=>at(x,y+k)-bg)
  const peak=Math.max(...local)
  contrast.push(peak)
  area.push(local.reduce((a,b)=>a+b))
  if(peak>=12){run=0;visible++}
  else gap=Math.max(gap,++run)
 }
 const avg=a=>a.reduce((x,y)=>x+y,0)/a.length
 const sd=Math.sqrt(avg(contrast.map(x=>(x-avg(contrast))**2)))
 return {range,X,Y,visiblePct:rnd(100*visible/contrast.length),longestGapPx:gap,peakMean:rnd(avg(contrast)),peakSD:rnd(sd),contrastSum:rnd(avg(area))}
}
async function read(dir,key){
 const image=await loadImage(dir+'/wild-'+key+'.png')
 assert.deepEqual([image.width,image.height],[1920,1080])
 c.drawImage(image,0,0)
 return c.getImageData(0,0,1920,1080).data
}
if(trial){
 assert.match(readFileSync(trial+'/game.log','utf8'),/AMHERST FilteredPaint original=662 support=1084/)
 for(const id of ['gt','coupe']){
  const route=dir=>readFileSync(dir+'/wild-'+id+'.csv')
  assert(route(trial).equals(route(baseline)),'Motion changed for '+id)
 }
}
for(const [key,rows] of Object.entries(patches)){
 const base=await read(baseline,key)
 const after=trial&&await read(trial,key)
 for(const row of rows)
  console.log(JSON.stringify({key,base:measure(base,row),after:after&&measure(after,row)}))
}
