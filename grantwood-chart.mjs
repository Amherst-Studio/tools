import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
const dir='output/grantwood-study/',{rows,summary}=JSON.parse(read(dir+'player.json'))
const canvas=createCanvas(1560,1000),g=canvas.getContext('2d')
const before='#b44c26',after='#016959',gray='#535f59',ink='#162e28'
const text=(s,x,y,size,c=ink,w='normal',align='left')=>{
  g.textAlign=align;g.fillStyle=c;g.font=w+' '+size+'px Helvetica Neue, sans-serif'
  g.fillText(s,x,y)
}
const line=(x,y,u,v,c,w=1)=>{g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=c;g.lineWidth=w;g.stroke()}
g.fillStyle='#f9f8f3';g.fillRect(0,0,1560,1000)
text('AMHERST   /   ROAD SURVEY',62,55,20,after,'bold')
text('East Pleasant Street   •   361 m',1498,55,22,gray,'normal','right')
text('The turn at Rolling Ridge Road',61,123,52,ink,'bold')
text('The west edge line now opens into the turn. The line across the cemetery entrance stays continuous.',62,169,26,gray)
for(const [i,folder,c,label] of [[0,'grant-before',before,'Earlier road'],[1,'grant-release',after,'Rebuilt road']]){
  const im=await loadImage('output/'+folder+'/westair.png')
  const left=62+731*i
  g.drawImage(im,left,192,707,398)
  g.fillStyle=c;g.fillRect(left,192,175,45)
  text(label,left+15,222,23,'white','bold')
}
text('Centerline difference from the midpoint of the painted edge lines',62,648,29,ink,'bold')
text('Median',1032,647,22,gray)
text(Math.round(summary.before.median*100)+' cm before',1134,648,23,before,'bold')
text(Math.round(summary.packed.median*100)+' cm after',1333,648,23,after,'bold')
const X=m=>127+1360*m/summary.metres,Y=d=>878-168*d
for(const v of [0,.25,.50,.75,1]){
   text(v===1?'1 m':v.toFixed(2),101,Y(v)+7,19,gray,'normal','right')
   line(118,Y(v),1498,Y(v),'#cfd7d0',1.25)
}
for(const [d,t] of [[0,'Grantwood'],[100,'100 m'],[158,'Rolling Ridge'],[229,'North Cemetery'],[300,'300 m'],[361,'361 m']]){
   const x=X(d)
   line(x,698,x,879,'#cfd7d0')
   text(t,x,913,20,gray,'normal',d===0?'left':d===361?'right':'center')
}
for(const p of rows){
  const x=X(p.station),a=Y(Math.abs(p.oldShift-p.mid)),b=Y(Math.abs(p.shift-p.mid))
  line(x,a,x,b,'#c8c8bd')
  for(const [c,y]of [[before,a],[after,b]]){
    g.fillStyle=c;g.beginPath();g.arc(x,y,4.6,0,2*Math.PI);g.fill()
  }
}
text('Each pair shows one of 66 points withheld from fitting. The values measure agreement with the 2025 MassGIS aerial image.',62,969,20,gray)
write(dir+'profile.png',canvas.toBuffer('image/png'))
