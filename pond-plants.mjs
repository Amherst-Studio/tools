// Transparent leaf clusters. Each shoot has a shadowed basal sheath, a
// tapered arc, a light edge and an occasional bent seed panicle.
import {createCanvas} from '@napi-rs/canvas'
import {random} from '../src/geo.js'
import {writeFileSync} from 'node:fs'
import {IcosahedronGeometry} from 'three'
const out='Unity/Assets/Resources/'
export function drawBanks(){
 const c=createCanvas(2048,1024),g=c.getContext('2d'),r=random(556501)
 const rgb=(col,k)=>'rgb('+col.map(n=>Math.min(255,Math.round(n*k))).join(',')+')'
 for(let j=0;j<8;j++){
   const col=[[162,140,66],[123,126,59],[184,151,79],[136,136,51],[125,137,64],[97,123,57],[164,150,83],[144,146,65]][j]
   const marsh=j<4
   g.save();g.translate(512*(j%4),j<4?0:512)
   g.beginPath();g.rect(6,8,500,498);g.clip()
   const count=marsh?152:117
   for(let i=0;i<count;i++){
     const u=r()*2-1,s=256+u*(marsh?146:108),b=502-r()*36
     const seed=i<14||r()<.056,h=(seed?439:397-r()*260)*(1-u*u*.39)*(.81+.21*r())
     const lean=(u*(marsh?57:102)+(r()-.5)*(marsh?83:178))*(seed?.75:1)
     const w=seed?2.9:4+8*r(),f=.7+.54*r()
     const bend=h*(seed?.078:r()*(marsh?.26:.57))
     const p=t=>[s+lean*(.26*t+.74*t*t),b-h*t+bend*t**4]
     const l=g.createLinearGradient(s,b,s,b-h+bend)
     l.addColorStop(0,rgb([59,49,28],f*.72));l.addColorStop(.4,rgb(col,f*.73));l.addColorStop(1,rgb(col,f*1.24))
     g.fillStyle=l;g.beginPath();g.moveTo(s,b)
     for(let k=1;k<=12;k++){const [x,y]=p(k/12);g.lineTo(x-w*(1-k/12)**.65,y)}
     for(let k=11;k>=0;k--)g.lineTo(...p(k/12))
     g.fill()
     g.beginPath();g.moveTo(s,b);for(let k=1;k<=12;k++)g.lineTo(...p(k/12))
     g.lineWidth=seed?2:1.5;g.strokeStyle=rgb(col,f*1.08);g.stroke()
     if(seed){
       const [x,y]=p(1)
       g.save();g.translate(x,y);g.rotate(lean/h*1.65)
       if(j===0||j===3){
         g.fillStyle=rgb([108,66,36],f);g.beginPath();g.roundRect(-6,-24,12,45,6);g.fill()
         g.fillStyle='#c38d5d';g.fillRect(-4,-20,1.4,36)
       }else for(let n=0;n<39;n++){
         const t=r(),d=(r()-.5)*t
         g.fillStyle=rgb(j===7?[225,173,38]:[205,176,105],.72+r()*.53)
         g.beginPath();g.ellipse(d*(j===7?75:21),-24+t*49,j===7?3.6:1.66,j===7?3.9:6.1,d*.98,0,Math.PI*2);g.fill()
       }
       g.restore()
     }
   }
   g.restore()
 }
 writeFileSync(out+'TrailGrass.png',c.toBuffer('image/png'))
 // Four weathered granite swatches with mineral bands and finer mica specks.
 const rock=createCanvas(1024,1024),ctx=rock.getContext('2d'),im=ctx.createImageData(1024,1024)
 const a=Float32Array.from({length:512*512},()=>r()-.5)
 function noise(x,y){
    let i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j
    i&=511;j&=511
    const A=(i+1)&511,B=(j+1)&511
    return (1-v)*((1-u)*a[i+j*512]+u*a[A+j*512])+v*((1-u)*a[i+B*512]+u*a[A+B*512])
 }
 const hues=[[162,152,137],[131,118,108],[118,120,117],[161,136,111]]
 for(let y=0;y<1024;y++)for(let x=0;x<1024;x++){
   let z=(y*1024+x)*4,q=(y>>9)*2+(x>>9)
   const warp=58*noise(x/82,y/82)+11*noise(x/21,y/21)
   const stripe=4*Math.sin((y+.39*x+warp)*.098)+29*Math.max(0,Math.cos((y+.31*x+warp)*.053))**31
   const f=warp*.54+stripe+32*noise(x/9,y/9)+42*noise(x/3,y/3)+69*(r()-.5)
   const occlusion=1-.35*Math.min(1,Math.hypot((x%512)-256,(y%512)-256)/221)**4
   for(let n=0;n<3;n++)im.data[z+n]=(hues[q][n]+f)*occlusion
   im.data[z+3]=255
 }
 ctx.putImageData(im,0,0);writeFileSync(out+'BankGranite.png',rock.toBuffer('image/png'))
}
const bases=[0,1,2,3].map(n=>new IcosahedronGeometry(1,n).attributes.position.array)
export function cobble(mesh,x,y,z,w,h,d,r){
 const ico=bases[w<.09?0:w<.19?1:w<.31?2:3]
 const a=r()*6,t=r()*6,ca=Math.cos(a),sa=Math.sin(a),q=Math.floor(r()*4),p=.64+.32*r()
 const round=u=>Math.sign(u)*Math.abs(u)**p
 for(let j=0;j<ico.length;j+=3){
   const u=ico[j],v=ico[j+1],s=ico[j+2]
   const f=1+.089*Math.sin(4*u+2*v+t)*Math.cos(s*4+t)+.044*Math.sin(8*v+4*s+t)
   const U=round(u)*w*f,V=round(s)*d*f
   mesh.pos.push(x+ca*U-sa*V,y+h*(round(v)*f+u*.175),z+sa*U+ca*V)
   mesh.col.push(0,.25+.5*(q%2)+u*.229,.75-.5*(q>>1)+s*.229)
 }
}
