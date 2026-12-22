// Original painted cards. One stem or connected spray per tile keeps
// holes between fronds open even at the edge of the silhouette.
import {createCanvas} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
import {random} from '../src/geo.js'
const c=createCanvas(2048,1024),g=c.getContext('2d'),r=random(551991)
const color=(base,f)=>'rgb('+base.map(v=>Math.max(0,Math.min(255,Math.floor(f*v)))).join(',')+')'
function stroke(a,b,w,tint) {
  g.strokeStyle=tint;g.lineWidth=w;g.lineCap='round'
  g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke()
}
function leaflet(x,y,a,len,width,base,f){
 g.save();g.translate(x,y);g.rotate(a)
 const lift=(r()-.5)*.44,tilt=width*(.77+.43*r())
 for(const side of [-1,1]){
  const w=side*(side<0?tilt:width)
  g.beginPath();g.moveTo(0,0)
  g.bezierCurveTo(.14*len,w,.62*len,.9*w,len,width*lift)
  g.quadraticCurveTo(.57*len,width*lift*.31,0,0)
  g.fillStyle=color(base,f*(side>0?1:.79));g.fill()
  if(len>20)for(let j=1;j<5;j++){
    const t=j*.148
    stroke([len*t,width*lift*t],[len*(t+.17),width*lift*t+w*.49],.88,color(base,f*1.19))
  }
 }
 stroke([0,0],[len*.89,width*lift*.83],len>.28*90?1.6:.85,color(base,f*1.33))
 g.restore()
}
function frond(base,shade){
  const offset=(r()-.5)*92
  const at=t=>[256+offset*Math.sin(t*2.9),502-t*453]
  for(let j=0;j<25;j++){
    const t=j/25,a=at(t),b=at(t+.04)
    stroke(a,b,6-4*t,color([116,121,50],shade))
    if(j<2)continue
    for(let side of [-1,1]){
      const d=(126+27*r())*(1-t**2)**.59
      const yaw=-.19-.61*t-.18*r()
      const u=side*d*Math.cos(yaw),v=d*Math.sin(yaw)
      const [x,y]=at(t+(side<0?.018:0))
      stroke([x,y],[x+u,y+v],2.6,color(base,shade*1.09))
      const l=Math.ceil(d/9)
      for(let k=0;k<l;k++){
        const f=k/l
        for(const dir of [-1,1]){
          const angle=yaw+dir*(.44+r()*.81)
          leaflet(x+f*u,y+f*v,side<0?Math.PI-angle:angle,
            (13+14*r())*(1-.54*f),4.7+r()*4,base,shade*(.57+.36*t+.36*r()))
        }
      }
    }
  }
}
function cane(base,tint,sparse){
 const curv=r()-.5
 const peak=38+50*r()
 const bark=color([106,81,52],tint)
 const point=t=>[256+136*curv*Math.sin(t*2.55),500-(500-peak)*t]
 for(let j=1;j<16;j++){
  const t=j/16,[x,y]=point(t)
  stroke(point(t-1/16),[x,y],8-6*t,bark)
  const side=j%2===0?1:-1
  const reach=(108+r()*72)*Math.sin(t*2.78)**.56
  const dy=-(.25+r()*.41)*reach
  const dx=side*reach
  let last=[x,y]
  for(let k=1;k<7;k++){
   const f=k/6
   const px=x+f*dx,py=y+dy*(1.24*f-.24*f*f)+5*(r()-.5)
   stroke(last,[px,py],4.9-2.8*f,bark);last=[px,py]
   if(sparse&&r()<.42)continue
   for(let dir of [-1,1]){
     const a=dir*(.68+.55*r())-.39
     const d=Math.min(56+r()*16,px-6,504-px,py-6)
     if(d<6)continue
     const len=d*(.52+.52*r())
     leaflet(px,py,side===1?a:Math.PI-a,len,len*(sparse?.19:.39),base,tint*(.51+t*.49+.42*r()))
   }
  }
 }
}
for(let [i,base] of [[58,86,41],[105,119,42],[84,107,53],[119,94,48],[67,88,48],[89,112,43],[100,87,46],[56,81,46]].entries()){
 g.save();g.translate(i%4*512,Math.floor(i/4)*512)
 g.beginPath();g.rect(5,5,502,502);g.clip()
 if(i<4)frond(base,1.11)
 else cane(base,1.07,i===6||i===7)
 g.restore()
}
writeFileSync('Unity/Assets/Resources/Fronds.png',c.toBuffer('image/png'))
