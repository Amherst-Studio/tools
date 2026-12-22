// Use measured start-to-start intervals in 25 m bins. Align the two
// runs by distance, so an earlier slowdown cannot shift the comparison.
import {readFileSync as read,writeFileSync} from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
const canvas=createCanvas(1600,1000),ctx=canvas.getContext('2d')
const old='#b84c31',now='#006860',light='#54635c',ink='#1a312d',paper='#f9f8f2',line='#d7ddd5'
function label(s,x,y,font,color=ink,align='left'){
 ctx.textAlign=align;ctx.font=font+'px Helvetica Neue, sans-serif';ctx.fillStyle=color;ctx.fillText(String(s),x,y)
}
function stroke(points,color,width=1){
 ctx.beginPath()
 for(let [x,y]of points)ctx.lineTo(x,y)
 ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin='round';ctx.stroke()
}
function readTrip(name){
 const root='output/'+name+'/'
 const [h,...csv]=read(root+'trip.csv','utf8').trim().split('\n')
 const keys=h.split(','),bins=[],all=[],attach=[],ridge=[],track=[]
 let last,d=0,maxHill=0
 for(const line of csv){
   const values=line.split(','),r=Object.fromEntries(keys.map((k,i)=>[k,+values[i]]))
   if(last)d+=Math.hypot(r.east-last.east,r.south-last.south)
   const bin=Math.floor(d/25)
   ;(bins[bin]??=[]).push(r.wall)
   all.push(r.wall);last=r
   if(r.stream_events&2)attach.push(r.stream)
   if(r.stream_events&32){ridge.push(r.stream);maxHill=Math.max(maxHill,r.stream)}
   track.push({d,x:r.east,z:r.south})
 }
 assert(all.length>7000&&d>1420&&d<1426&&bins.length===57)
 assert(read(root+'run.txt','utf8').includes('window ride passed 1920x1080'))
 const p95=a=>[...a].sort((x,y)=>x-y)[Math.ceil(a.length*.95)-1]
 const nearest=(x,z,start=0)=>track.slice(start,start?track.length:track.length>>1).reduce((a,b)=>Math.hypot(a.x-x,a.z-z)<Math.hypot(b.x-x,b.z-z)?a:b).d
 return {p:bins.map(p95),max:bins.map(a=>Math.max(...a)),count:all.length,late:all.filter(x=>x>100/3).length,
    avg:1000*all.length/all.reduce((x,y)=>x+y),peak:Math.max(...attach),p95:p95(attach),maxHill,d,nearest}
}
const a=readTrip('return-base'),b=readTrip('return-final')
assert(b.maxHill>0)
ctx.fillStyle=paper;ctx.fillRect(0,0,1600,1000)
label('AMHERST    /    MAC ROAD TEST',74,61,'bold 19',now)
label('Apple M1 Pro     •     1920 × 1080     •     Metal     •     HUD on',1528,61,'21',light,'right')
label('Cherry Lane to Sheerman and back',72,134,'bold 57')
label('1.42 km by car via Emily Lane. Both tests start at home, circle the island on Sheerman Lane and stop at home.',75,184,'25',light)
function sample(x,y,c,s){
 stroke([[x,y-6],[x+44,y-6]],c,5);label(s,x+55,y,'bold 21',c)
}
function panel(y,max,values,title,sub){
 const x=i=>116+1380*i/56,cy=v=>y+167-167*v/max
 label(title,74,y-51,'bold 28')
 label(sub,74,y-19,'21',light)
 for(const v of [0,max/3,max*2/3,max]){
    stroke([[100,cy(v)],[1510,cy(v)]],line,1.5)
    label(v.toFixed(0),82,cy(v)+7,'19',light,'right')
 }
 const axis=[[0,'Home'],[b.nearest(542,-1144),'Cherry / Emily'],[b.nearest(274,-1295),'Sheerman'],[b.nearest(391,-1279),'Island'],[b.nearest(274,-1295,b.count>>1),'Emily'],[b.nearest(542,-1144,b.count>>1),'Cherry'],[b.d,'Home']]
 for(const [d,name] of axis){
    const p=116+1380*d/b.d
    stroke([[p,y],[p,y+167]],line)
    label(name,p,y+196,'19',light,p===116?'left':p>1480?'right':'center')
 }
 if(max>33){
    ctx.setLineDash([7,6])
    stroke([[100,cy(100/3)],[1510,cy(100/3)]],ink,1.8);ctx.setLineDash([])
    label('30 fps budget',1510,cy(100/3)-9,'bold 18',ink,'right')
 }
 for(const [d,c] of [[a,old],[b,now]])stroke(d[values].map((v,i)=>[x(i),cy(v)]),c,3.3)
}
sample(966,241,old,'Before')
sample(1215,241,now,'Amherst Loop')
panel(295,45,'p','Frame time in milliseconds','95th percentile in each 25 m section. Lower is smoother.')
panel(604,Math.max(60,Math.ceil(Math.max(...a.max,...b.max)/15)*15),'max','Slowest frame in each section','The tallest points show the hitches a trip average can hide.')
stroke([[75,829],[1525,829]],ink)
for(const [x,title,key,unit,n] of [[75,'Average frame rate','avg',' fps',1],[484,'Frames over 33.33 ms','late','',0],[857,'Tile load frame work, p95','p95',' ms',2],[1227,'Peak tile load work','peak',' ms',2]]){
 label(title,x,866,'bold 21',light)
 label(a[key].toFixed(n)+unit,x,909,'bold 29',old)
 label('→',x+133,909,'25',light)
 label(b[key].toFixed(n)+unit,x+171,909,'bold 29',now)
}
label('Two complete runs. The timing of other apps and disk caching may differ. Attachment includes work in the same streaming update.',75,964,'20',light)
writeFileSync('output/return-final/profile.png',canvas.toBuffer('image/png'))
