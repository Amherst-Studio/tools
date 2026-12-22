// Compare matched daylight east-entry shots. Coordinates are native pixels,
// picked inside the lower/upper right entrance pane and adjacent siding.
// Luma levels describe these specific captures only, not a quality score.
// node scripts/next-court/east-glass.mjs east-trial1 east-trial2 east-final-east
import {readFileSync} from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
const targets=process.argv.slice(2)
assert(targets.length,'Pass one or more output folder names')
const measure={}
const camera=readFileSync(new URL('east-court.csv',import.meta.url),'utf8').split(/\r?\n/).find(r=>r.startsWith('east-entry,'))
assert.equal(camera,'east-entry,160.71,-477.37,155.31,-459,1.648,66,3.11987')
const panes={upper:[1645,430,1797,492],lower:[1654,522,1807,612]}
const siding=[1445,279,1535,736]
for(const dir of targets){
 assert(/^[\w-]+$/.test(dir))
 assert(readFileSync('output/'+dir+'/run.txt','utf8').includes('1920x1080'))
 const frame=await loadImage('output/'+dir+'/east-entry.png')
 assert(frame.width===1920&&frame.height===1080)
 const ctx=createCanvas(1920,1080).getContext('2d')
 ctx.drawImage(frame,0,0)
 const px=ctx.getImageData(0,0,1920,1080).data
 const luma=(x,y)=>{
  const i=4*(1920*y+x)
  return .2126*px[i]+.7152*px[i+1]+.0722*px[i+2]
 }
 const item=measure[dir]={}
 for(const [key,[x0,y0,x1,y1]] of Object.entries(panes)){
  const vals=[]
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)vals.push(luma(x,y))
  vals.sort((a,b)=>a-b)
  const pct=p=>+vals[Math.floor(vals.length*p)].toFixed(2)
  item[key]={pixels:vals.length,p10:pct(.1),p50:pct(.5),p90:pct(.9),under35Percent:+(100*vals.filter(l=>l<35).length/vals.length).toFixed(2)}
 }
 const [left,top,right,bottom]=siding,counts=[]
 for(let x=left;x<=right;x++){
  let count=0
  for(let y=top;y<=bottom;y++){
   const contrast=(luma(x,y-5)+luma(x,y+5))*.5-luma(x,y)
   if(contrast>20){count++;y+=12}
  }
  counts.push(count)
 }
 counts.sort((a,b)=>a-b)
 item.medianSidingEdges=counts[Math.floor(counts.length/2)]
}
console.log(JSON.stringify({camera,panes,siding,method:'Rec.709 coefficients applied to captured RGB bytes. Siding counts dark lines exceeding 20 levels of contrast relative to ±5 pixels vertically, at least 13 pixels apart. Verify matched framing visually.',measure},null,2))
