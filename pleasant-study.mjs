// Overlay the native road and source road on the same MassGIS view.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import basemap from '../src/map.json' with {type:'json'}
const {summary,rows}=JSON.parse(read('output/pleasant-study/player.json'))
const {roads}=JSON.parse(read('Unity/Assets/StreamingAssets/Amherst/routes.bin'))
const original=basemap.roads.filter(r=>r[1]>=0)
const ortho=await loadImage('.cache/east-street/survey.jpg')
const c=createCanvas(1800,1376),g=c.getContext('2d')
const ink='#122b2d',paper='#faf7ee',muted='#516462',gold='#ffb347',cyan='#40f4fc'
function box(x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h)}
function label(t,x,y,size,color=ink,weight=400){
 g.fillStyle=color;g.font=weight+' '+size+'px Helvetica Neue, Arial, sans-serif';g.fillText(t,x,y)
}
function line(path,color,w){
 g.strokeStyle=color;g.lineWidth=w;g.beginPath()
 for(const [x,y] of path)g.lineTo(x,y)
 g.stroke()
}
box(0,0,c.width,c.height,paper)
label('AMHERST    /    ROAD STUDY                                       01     NORTHBOUND',60,64,20,muted,700)
label('East Pleasant Street',56,145,68,ink,700)
label('Nine checkpoints from Eastman Lane to the north side of Harlow Drive',60,193,28)
box(1240,64,500,135,ink)
for(const [i,col,name] of [[0,gold,'Original centerline'],[1,cyan,'In-game centerline']]){
 line([[1274,106+i*51],[1345,106+i*51]],col,5)
 label(name,1370,115+i*51,26,paper,500)
}
for(const [i,x,z,name,ids] of [[0,-61,-1090,'01   Open shoulder',[]],[1,-29,-1371,'02   Sheerman Lane',[684]],[2,10.4,-1629,'03   Cherry Lane',[717,691]]]){
 const u=60+567*i,v=244,w=546,h=590,s=13
 g.save()
 g.beginPath();g.rect(u,v,w,h);g.clip()
 g.drawImage(ortho,(175+x-w/(2*s))*5,(1820+z-h/(2*s))*5,w*5/s,h*5/s,u,v,w,h)
 for(const [r,color] of [[original,gold],[roads,cyan]])for(const id of [2529,565,...ids]){
   const p=r[id][2],q=[]
   for(let j=0;j<p.length;j+=2)q.push([u+w/2+(p[j]-x)*s,v+h/2+(p[j+1]-z)*s])
   line(q,'rgba(0,0,0,.53)',6);line(q,color,3)
 }
 g.restore()
 box(u,v+h-60,w,60,ink)
 label(name,u+17,v+h-21,26,paper,600)
 label('N ↑',u+w-61,v+h-21,22,paper,500)
}
label('Distance from the midpoint of the white lines',60,907,37,ink,650)
label('Median difference',60,967,22,muted,500)
label((100*summary.raw.median).toFixed(1)+' cm',60,1022,46,'#9e5517',700)
label('Original',62,1055,20,muted)
label((100*summary.packed.median).toFixed(1)+' cm',60,1134,46,'#047377',700)
label('In game',62,1167,20,muted)
for(const a of [0,.5,1,1.5]){
 const v=1162-a*136
 line([[387,v],[1740,v]],'#cdd6d1',1.5);label(a.toFixed(1)+' m',295,v+6,20,muted)
}
for(const [field,col] of [['old','#b36820'],['shift','#047377']]){
 for(const row of rows){
  const px=387+row.station*1.51,py=1162-Math.abs(row[field]-row.mid)*136
  g.fillStyle=col;g.beginPath();g.arc(px,py,4.1,0,Math.PI*2);g.fill()
 }
}
for(const [x,t]of [[387,'Eastman'],[1020,'Sheerman'],[1410,'Cherry'],[1590,'Harlow']])label(t,x,1199,20,muted,550)
line([[60,1232],[1740,1232]],'#c8cdc1',2)
label('149 locations excluded from the fit. Differences are relative to the aerial reference. They do not establish absolute survey accuracy.',60,1281,23)
label('MassGIS 2025 aerial imagery     ·     © OpenStreetMap contributors, ODbL     ·     Town of Amherst 2009 landbase',60,1328,22,muted)
write('output/pleasant-study/comparison.png',c.toBuffer('image/png'))
