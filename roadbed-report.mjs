// Compare identical positions along the same mapped roads, including the
// full segments rather than just the locations which exceeded the limit.
import {createCanvas,GlobalFonts} from '@napi-rs/canvas'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const dir='output/roadbed/'
const get=name=>JSON.parse(fs.readFileSync(dir+name+'-lines.json'))
const a=get('prior'),b=get('current')
assert.equal(a.step,b.step)
GlobalFonts.registerFromPath('native/barlow600.ttf','Barlow')
GlobalFonts.registerFromPath('native/barlow800.ttf','Barlow Heavy')
const cv=createCanvas(1840,1610),g=cv.getContext('2d')
const sky='#58e3ce',sun='#f4b360',ink='#10232a',cloud='#b1c9cd',snow='#f6faf5'
const labels=[539,1435,1415,543,993,1351,1492,64,683,889,4950]
const label=(x,y,s,n=24,c=cloud,heavy=false)=>{
  g.font=n+'px "'+(heavy?'Barlow Heavy':'Barlow')+'"'
  g.fillStyle=c;g.fillText(s,x,y)
}
function chart(id,j){
 const r=a.traces[id],q=b.traces[id],len=q.stations.length
 assert.equal(r.name,q.name)
 assert.equal(r.stations.length,len)
 const left=54+(j%2)*892,top=228+Math.floor(j/2)*208
 const width=827,x=i=>left+i*width/(len-1),y=v=>top+155-v*16
 label(left,top,r.name,29,snow,true)
 label(left+525,top,Math.round((len-1)*a.step)+' m',22)
 for(const [d,u,t] of [[r,657,sun],[q,756,sky]])label(left+u,top,Math.max(...d.stations).toFixed(2),27,t,true)
 for(const v of [0,3,6]){
   g.strokeStyle=v===3?'#7f9194':'#35464a';g.lineWidth=1.4;g.setLineDash(v===3?[7,6]:[])
   g.beginPath();g.moveTo(left,y(v));g.lineTo(left+width,y(v));g.stroke()
 }
 for(const [d,t] of [[r,sun],[q,sky]]){
   g.beginPath();g.strokeStyle=t;g.lineWidth=2.7;g.lineJoin='round'
   d.stations.forEach((h,i)=>i?g.lineTo(x(i),y(h)):g.moveTo(x(i),y(h)));g.stroke()
 }
}
g.fillStyle=ink;g.fillRect(0,0,cv.width,cv.height)
label(52,82,'How steeply the road changes',58,snow,true)
label(1160,75,'Earlier build',28,sun,true)
label(1410,75,'Current build',28,sky,true)
label(54,143,'Each chart follows one mapped segment. The colored numbers give the largest change in grade, in percentage points.',27)
labels.forEach(chart)
label(947,1295,'Reading the lines',29,snow,true)
label(947,1345,'A steady climb reads zero. A spike marks a sudden change',25)
label(947,1381,'in slope over the length of the car. Dashed lines mark the',25)
label(947,1417,'three-point threshold. Each chart has the same vertical scale.',25)
label(53,1525,'Each station uses two consecutive 2.73 m intervals and the larger change at 1.36 m to either side of the centerline.',24)
label(53,1567,'USGS 3DEP terrain     /     © OpenStreetMap contributors, ODbL     /     Game surfaces measured offline',22)
fs.writeFileSync(dir+'curves.png',cv.toBuffer('image/png'))
