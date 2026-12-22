// Original architectural glazing. Each atlas cell is a physical sash with
// its own cloth, shade length, muntins, glazing and recessed stops.
import {createCanvas} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
import {random} from '../src/geo.js'
const c=createCanvas(1024,1024),g=c.getContext('2d'),r=random(58281)
function box(x,y,w,h,ink){g.fillStyle=ink;g.fillRect(x,y,w,h)}
function shade(x,y,u,v,...colors){
 const a=g.createLinearGradient(x,y,u,v)
 colors.forEach((q,k)=>a.addColorStop(k/(colors.length-1),q))
 return a
}
function trim(x,y,w,h){
 box(x-3,y-1,w+6,h+7,'#13191b95')
 box(x,y,w,h,'#afa996')
 box(x,y,w-1,h-1,'#ded9c5')
 box(x,y,1,h,'#fcf4dd')
}
for(let i=0;i<16;i++){
 g.save();g.translate(256*(i%4),256*Math.floor(i/4))
 g.beginPath();g.rect(0,0,256,256);g.clip()
 box(0,0,256,256,shade(5,0,15,256,'#14191b','#293338','#151b20'))
 // Half-drawn linen curtains, slatted blinds or open dark rooms.
 if(i%4!==1){
   const width=31+r()*48
   for(let sign of [1,-1]){
     g.save();if(sign<0){g.translate(256,0);g.scale(-1,1)}
     g.beginPath();g.moveTo(0,4);g.lineTo(width*1.16,4)
     g.bezierCurveTo(width*1.08,76,width*.55,140,width*.8,250);g.lineTo(0,256);g.clip()
     for(let j=0;j<=width*1.17;j++){
       let d=.51+.13*Math.cos(j*.42)+.09*Math.sin(j*.83)+.075*Math.sin(j*.16)
       box(j,0,1,256,'rgb('+[202*d,189*d,162*d].join(',')+')')
     }
     g.restore()
   }
 }
 if(i%3!==0){
   let h=33+r()*176
   for(let j=5;j<h;j+=7)box(0,j,256,7,shade(0,j,0,j+7,'#49483f','#938c7f','#75746c','#3c4241'))
   box(4,h,249,4,'#898376');box(8,h+4,230,12,'#15191d43')
   for(let x of [33,221])box(x,0,2,h,'#ddd4b263')
 }
 // Soft broken treeline in the glass. Use the lit material for specular.
 box(0,0,256,218,shade(0,0,0,218,'#9fb8ce72','#8facc767','#828d9207'))
 for(let j=0;j<56;j++){
   let x=r()*256,y=122+35*Math.sin(x*.067+i)+r()*92
   g.beginPath();g.arc(x,y,r()*46,0,Math.PI*2);g.fillStyle='#151f1f0c';g.fill()
 }
 box(0,0,256,46,shade(0,0,0,46,'#080d12b4','#090d1100'))
 box(0,0,44,256,shade(0,0,44,0,'#131516bd','#13151600'))
 box(220,0,36,256,shade(220,0,256,0,'#13151600','#131516bd'))
 // Different generations of double-hung and casement glazing.
 if(i%4===0||i%4===2){
   const stop=i%4===2?124:246
   for(let x of [88,166])trim(x,7,4,stop)
   trim(4,63,247,4)
   if(stop>130)trim(4,185,247,4)
 }else if(i%4===1)trim(125,7,6,244)
 trim(4,120,248,9)
 for(let x of [0,243])trim(x,0,13,256)
 for(let y of [0,242])trim(0,y,256,14)
 g.restore()
}
writeFileSync('Unity/Assets/Resources/Sashes.png',c.toBuffer('image/png'))
