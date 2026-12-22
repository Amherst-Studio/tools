// Original exterior art. The shop windows have separate shelf and reflection
// layers, painted here rather than sampling photographs of private interiors.
export function marketArt(g,rng){
 g.save()
 g.translate(0,1800)
 function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
 const ink='#202e44',paper='#fff3d2'
 const paint=['#137c79','#bd4524','#d7a628','#2d5373','#9b323d','#528359']
 rect(0,0,1024,248,ink);rect(6,6,1012,236,paper)
 for(let j=0;j<3;j++){
   g.fillStyle=['#d9e0aa','#acbe85','#538778'][j]
   g.beginPath();g.moveTo(6,242)
   for(let x=6;x<=1018;x+=2)
     g.lineTo(x,136+j*22+Math.sin(x*.028+j*2)*11+92*Math.sin((x-6)/1012*Math.PI))
   g.lineTo(1018,242);g.fill()
 }
 function text(s,x,y,w,h,font,c){
   g.save();g.font='100px '+font
   const r=g.measureText(s)
   g.translate(x,y);g.scale(w/r.width,h/r.actualBoundingBoxAscent)
   for(let i=0;i<s.length;i++){
     const a=s[i],dx=g.measureText(a).width
     g.save()
     if(!c)g.rotate((rng()-.5)*.065)
     g.fillStyle=c||paint[(i*5+(i>>2))%6]
     g.fillText(a,0,0)
     g.restore();g.translate(dx,0)
   }
   g.restore()
 }
 text('CUSHMAN MARKET',34,122,949,99,'Valley')
 text('AND CAFÉ',328,217,368,84,'Valley')
 for(const x of [284,740]){
   g.fillStyle=ink;g.beginPath();g.arc(x,181,7,0,Math.PI*2);g.fill()
 }
 rect(1024,0,1024,248,ink)
 for(let i=0;i<3;i++){
   g.save();g.translate(1024+i*256,0)
   const lamp=g.createLinearGradient(0,0,0,246)
   lamp.addColorStop(0,'#1c2a34');lamp.addColorStop(.45,'#5e4e3d');lamp.addColorStop(1,'#242934')
   rect(3,0,249,248,lamp)
   rect(61+i*12,17,126,4,'#f9eabb')
   for(let k=0;k<4;k++){
     let y=110+k*38
     for(let x=6;x<233;){
       let w=4+rng()*13,h=8+rng()*22
       rect(x,y-h,w,h,paint[rng()*6|0]);rect(x,y-h+4,w,h*.32,rng()<.6?'#cec09b':'#97846a')
       rect(x,y-h,1.5,h,'#ffffff50');x+=w+1
     }
     rect(3,y,249,7,'#2e2423');rect(3,y,249,2,'#a58159')
   }
   rect(0,0,256,248,'#0c222a69')
   const sky=g.createLinearGradient(0,0,0,248)
   sky.addColorStop(0,'#90badd7a');sky.addColorStop(.5,'#26404934');sky.addColorStop(.75,'#c0c9bf4a');sky.addColorStop(1,'#4250586b')
   rect(3,0,249,248,sky)
   for(let x=0;x<252;x+=7)rect(x,0,5,12+rng()*45,'#25394125')
   if(i===1){
     rect(24,38,42,126,'#202029')
     g.shadowColor='#ff3a22';g.shadowBlur=6
     for(let j=0;j<4;j++)text('OPEN'[j],33,65+30*j,23,23,'Valley','#ffab89')
   }
   if(i===2){rect(101,89,54,54,'#efe8d4');text('OPEN',105,119,46,11,'Valley',ink)}
   g.restore()
 }
 rect(1798,6,244,236,'#252e32')
 text('491',1820,99,197,80,'Valley','#ffda94')
 text('Coffee',1818,192,194,64,'Script','#fff6d9')
 g.restore()
}
