// Track identical physical points from the signed parking geometry across
// 59 rendered frames. Do not treat the fixed-step capture as an FPS sample.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {Vector3 as V} from 'three'
import {height} from '../../scripts/graded-height.mjs'
import {schoolFrame} from '../../scripts/school-sites.mjs'
import source from '../../src/wildwood-parking.json' with {type:'json'}
const [control,trial]=process.argv.slice(2)
assert(control,'Pass the control drive folder and optionally a filtered folder.')
const {world}=schoolFrame('wild')
const cv=createCanvas(1152,256).getContext('2d')
function read(dir){
 const log=readFileSync(dir+'/game.log','utf8')
 assert(!/FilteredPaint fallback|AMHERST failed/.test(log),'Invalid capture')
 const filtered=log.includes('AMHERST FilteredPaint original=662 support=1084')
 const rows=[...log.matchAll(/AMHERST LineSweep ([^\n\r]+)/g)].map(m=>m[1].trim().split(' ').map(Number))
 assert.equal(rows.length,59,'Missing sweep steps')
 for(let i=0;i<rows.length;i++)assert(rows[i][0]===80+i&&rows[i].length===8&&rows[i].every(Number.isFinite))
 return {rows,filtered}
}
const baseline=read(control)
assert(!baseline.filtered)
if(trial){
 const next=read(trial)
 assert(next.filtered)
 assert.deepEqual(next.rows,baseline.rows,'Camera drift')
 for(const model of ['gt','coupe']){
   const name='/wild-'+model+'.csv'
   assert(readFileSync(control+name).equals(readFileSync(trial+name)),'Motion drift '+model)
 }
}
const [du,dv]=source.registration.offsetUV
const samples=[]
const point=(x,z)=>new V(x,height(x,z)+.023,-z)
// The curved western stall row has only seven outer tips in view. 19596 has
// a worn first metre. Match paint.mjs actual retained lengths and trim.
for(const [key,start,end]of [[19594,0,2.6],[19595,0,2.45],[19596,1.10,3.2],[19597,0,2.8],[19598,0,2.1],[19599,0,2.65],[19600,0,1.75]]){
 const [a,b]=source.parking.find(s=>s.id===key).line.map(([u,v])=>world(u+du,v+dv))
 const L=Math.hypot(b[0]-a[0],b[1]-a[1])
 const [dx,dz]=b.map((v,j)=>(v-a[j])/L)
 const at=(d,w=0)=>point(a[0]+dx*d-dz*w,a[1]+dz*d+dx*w)
 for(let j=0;j<=32;j++){
  const t=start+(end-start)*(.12+.76*j/32)
  samples.push({key,j,center:at(t),edge:at(t,.0535),next:at(t+.2)})
 }
}
function positions([step,x,y,z,a,b,c,fov]){
 const eye=new V(x,y,z),forward=new V(a,b,c).normalize()
 const right=new V(0,1,0).cross(forward).normalize(),up=forward.clone().cross(right)
 const lens=540/Math.tan(fov*Math.PI/360)
 function project(p){
  const d=p.clone().sub(eye),scale=lens/d.dot(forward)
  return [799.5+scale*d.dot(right),99.5-scale*d.dot(up)]
 }
 const cells=[]
 for(const {key,j,center,edge,next}of samples){
  const [X,Y]=project(center),[Q,R]=project(next),[E,F]=project(edge)
  if(X<4||X>1147||Y<41||Y>176||Math.abs(Q-X)<2*Math.abs(R-Y))continue
  const width=2*Math.abs((Q-X)*(F-Y)-(R-Y)*(E-X))/Math.hypot(Q-X,R-Y)
  if(width<.12||width>=1.6)continue
  cells.push({key,j,step,X,Y,width})
 }
 return cells
}
async function probe(folder,step,cells){
 const image=await loadImage(folder+'/line-'+String(step).padStart(3,'0')+'.png')
 assert.deepEqual([image.width,image.height],[1152,256])
 cv.drawImage(image,0,0)
 const data=cv.getImageData(0,0,1152,256).data
 function at(x,y){
  const i=4*(x+y*1152)
  return data[i]*.2126+data[i+1]*.7152+data[i+2]*.0722
 }
 const along=(x,y)=>(at(x-1,y)+2*at(x,y)+at(x+1,y))*.25
 return cells.map(({X,Y})=>{
  const x=Math.round(X),y=Math.round(Y)
  const bg=[-4,-3,3,4].reduce((a,d)=>a+along(x,y+d),0)*.25
  return Math.max(along(x,y-1),along(x,y),along(x,y+1))-bg
 })
}
const all=[]
for(const row of baseline.rows){
 const cells=positions(row)
 const b=await probe(control,row[0],cells)
 const t=trial?await probe(trial,row[0],cells):[]
 for(let i=0;i<cells.length;i++)all.push({...cells[i],control:b[i],trial:t[i]})
}
const round=x=>+x.toFixed(3)
const mean=rows=>rows.reduce((u,v)=>u+v,0)/rows.length
const p=(rows,q)=>rows.slice().sort((u,v)=>u-v)[Math.floor((rows.length-1)*q)]
function stats(rows,field){
 const peaks=rows.map(row=>row[field])
 const m=new Map()
 const jumps=[]
 for(const row of rows){
   const id=row.key+'-'+row.j
   const last=m.get(id)
   if(last&&last.step===row.step-1)jumps.push(Math.abs(row[field]-last[field]))
   m.set(id,row)
 }
 const level=mean(peaks)
 return {meanPeak:round(level),visiblePct:round(100*mean(peaks.map(v=>v>=12?1:0))),pairs:jumps.length,
    meanChange:round(mean(jumps)),p90Change:round(p(jumps,.90)),relativeChange:round(mean(jumps)/level)}
}
for(const [lo,hi] of [[.12,.5],[.5,1],[1,1.6],[.12,1.6]]){
 const selected=all.filter(q=>q.width>=lo&&q.width<hi)
 assert(selected.length>50,'Insufficient projected samples')
 console.log(JSON.stringify({pixelWidth:[lo,hi],samples:selected.length,frames:new Set(selected.map(q=>q.step)).size,
   strokes:[...new Set(selected.map(q=>q.key))],control:stats(selected,'control'),trial:trial&&stats(selected,'trial')}))
}
