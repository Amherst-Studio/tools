// Wall time is for the interval ending at this update. The work that could
// have caused it starts on the previous update. Match in metres, not frames.
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
import {createCanvas} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
const [a='crossroads-original',b='crossroads-campus',out='output/verge-study']=process.argv.slice(2)
const budget=1000/30
function summary(list){
 const sorted=list.slice().sort((x,y)=>x-y)
 const at=p=>sorted[Math.ceil(p*sorted.length)-1]
 return {count:list.length,median:at(.5),p95:at(.95),p99:at(.99),peak:at(1)}
}
function analyze(key){
 const dir='output/'+key+'/'
 const log=read(dir+'run.txt','utf8')
 for(const s of ['window departure 1920x1080 HUD=True','window drive garage to Campus Center Way',
  'AMHERST window garage drive passed 7 gates','window ride passed 1920x1080','vsync=1'])assert(log.includes(s),s)
 const [first,...rest]=read(dir+'trip.csv','utf8').trim().split(/\r?\n/)
 const header=first.split(',')
 const rows=rest.map(line=>{
   const numbers=line.split(',').map(Number)
   assert.equal(numbers.length,header.length)
   return Object.fromEntries(header.map((name,i)=>[name,numbers[i]]))
 })
 const start=rows[0],end=rows.at(-1)
 const pos=r=>[r.east,r.south],dist=(r,p)=>Math.hypot(r.east-p.east,r.south-p.south)
 const profile=[],late=[]
 let m=0,elapsed=0,streak=0,longest=0
 for(const [i,r] of rows.entries()){
   assert(r.wall>0&&Number.isFinite(r.stream)&&r.focused===1)
   elapsed+=r.wall
   if(i)m+=dist(r,rows[i-1])
   const slot=Math.floor(m/2)
   profile[slot]=Math.max(r.wall,profile[slot]||0)
   if(r.wall>budget){
     const prev=rows[i-1]
     late.push({at_m:+m.toFixed(2),interval_ms:r.wall,prior_stream_ms:prev?.stream??null,
       prior_event:prev?.stream_events??null,prior_queue:prev?.queue??null})
     longest=Math.max(longest,++streak)
   }else streak=0
 }
 assert(Math.abs(m-319)<2&&Math.abs(elapsed-38000)<6000)
 const metrics={run:key,start:pos(start),end:pos(end),metres:m,elapsed_ms:elapsed,
  updates_per_second:rows.length*1000/elapsed,interval_ms:summary(rows.map(r=>r.wall)),
  over_33:late.length,over_66:late.filter(r=>r.interval_ms>2*budget).length,longest_streak:longest,
  over_33_after_5ms_stream:late.filter(r=>r.prior_stream_ms>=5).length,
  stream_ms:summary(rows.slice(0,-1).map(r=>r.stream)),collections:end.collections-start.collections}
 return {metrics,profile,late}
}
const runs=[analyze(a),analyze(b)]
for(const k of ['start','end']){
 const [x,y]=runs.map(t=>t.metrics[k])
 assert(Math.hypot(x[0]-y[0],x[1]-y[1])<1)
}
assert(Math.abs(runs[0].metrics.metres-runs[1].metrics.metres)<1)
mkdirSync(out,{recursive:true})
write(out+'/campus.json',JSON.stringify(runs,null,2)+'\n')
const c=createCanvas(1640,1000),g=c.getContext('2d')
const muted='#bfd2c9',cream='#f9f5e9',mint='#8cddbd',amber='#ffc77c'
g.fillStyle='#0c201e';g.fillRect(0,0,c.width,c.height)
function label(s,x,y,size,col=cream,bold=false,max=1590){
 g.fillStyle=col;g.font=(bold?'bold ':'')+size+'px "Helvetica Neue", Arial, sans-serif'
 assert(x+g.measureText(s).width<=max,s)
 g.fillText(s,x,y)
}
label('AMHERST     /     THE LONG WAY HOME',54,54,20,mint,true)
label('Campus Center Way',54,124,53,cream,true)
label('M1 Pro    /    Metal    /    1920 × 1080    /    HUD on',1004,51,21,muted)
label('Longest update in each 2 m of the drive. Red bars exceed the 33.33 ms budget for 30 fps.',54,178,26,muted)
const limit=Math.max(2,Math.ceil(Math.max(...runs.map(r=>r.metrics.interval_ms.peak))/budget))
for(const [j,{metrics:r,profile:p}] of runs.entries()){
 const y=240+j*314,x=154,width=1418,h=183,base=y+225,color=[amber,mint][j]
 label(j?'Crossroads':'Original Amherst.app',54,y,30,color,true)
 label(r.over_33+' of '+r.interval_ms.count.toLocaleString('en-US')+' over budget      /      '+r.interval_ms.p95.toFixed(2)+' ms at p95      /      '+r.interval_ms.peak.toFixed(2)+' ms peak',701,y,23,cream,false)
 g.fillStyle='#172f2d';g.fillRect(x,base-h,width,h)
 for(const k of new Set([0,1,limit])){
   const yy=base-k*h/limit
   g.fillStyle=k===1?'#ecd4ac':'#4f6561';g.fillRect(x,yy,width,1.5)
   label(k===0?'0':(k*budget).toFixed(1)+' ms',40,yy+5,18,k===1?cream:muted)
 }
 const dx=width/160
 for(const [i,ms] of p.entries()){
   if(!ms)continue
   const ht=ms/budget/limit*h
   g.fillStyle=ms>budget?'#fb7965':color
   g.fillRect(x+i*dx,base-ht,dx-1.5,ht)
 }
 for(let i=0;i<=3;i++)label(i*100+' m',x+i*50*dx,base+24,18,muted)
}
label('Both drives passed the same seven gates on the 319 m route. Each bar uses elapsed wall time between updates.',54,902,24,muted)
label('One run per build. Display presentation can differ from game updates. A pause can have more than one cause.',54,948,24,muted)
write(out+'/campus.png',c.toBuffer('image/png'))
console.log(runs.map(run=>run.metrics))
