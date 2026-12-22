// Hand-drawn forms in local twig coordinates. Generate two irregular sprays
// per family. The same atlas is used for every level of geometric detail.
import {createCanvas} from '@napi-rs/canvas'
import {random,clamp} from '../src/geo.js'

const maple=[[0,.05],[-.46,.02],[-.37,-.2],[-.89,-.43],[-.7,-.52],[-.8,-.78],[-.42,-.69],[-.34,-.47],[-.39,-1],[-.2,-.92],[0,-1.35],[.2,-.94],[.38,-1.02],[.32,-.48],[.48,-.74],[.81,-.78],[.71,-.5],[.91,-.44],[.39,-.21],[.5,.04]]
const oak=[[0,0],[-.26,-.09],[-.33,-.24],[-.2,-.34],[-.49,-.47],[-.53,-.64],[-.29,-.68],[-.5,-.87],[-.49,-1.03],[-.2,-1],[-.24,-1.29],[0,-1.49],[.24,-1.27],[.19,-1],[.46,-1.05],[.54,-.86],[.27,-.68],[.49,-.67],[.48,-.47],[.21,-.34],[.32,-.23],[.28,-.09]]
// Unlit base tones with cooler inner growth and sun-turned tips.
const hues=[
 [[58,86,40],[143,159,55]],[[71,83,35],[192,166,58]],
 [[39,68,42],[109,137,59]],[[72,77,29],[148,146,53]],
 [[116,48,25],[236,132,38]],[[52,77,29],[139,151,48]],
 [[31,55,38],[95,113,68]],[[39,62,36],[105,126,75]]
]
function color(tone,l=1){return 'rgb('+tone.map(c=>clamp(Math.round(c*l),0,255)).join(',')+')'}
function draw(g,kind,alt){
 const r=random(5711+kind*12907+alt*77231)
 const pine=kind>=6,S=512,sticks=[],leaves=[]
 const at=(x,y,a,d)=>[x+d*Math.sin(a),y-d*Math.cos(a)]
 const tone=(v)=>hues[kind][0].map((c,i)=>c+(hues[kind][1][i]-c)*clamp(v))
 // Curved rachis and compound lateral shoots. Lateral growth is staggered
 // and each shoot carries its own exposure and shift toward autumn color.
 function twig(x,y,a,len,thick,n,light,depth){
   let spin=(r()-.5)*.49,last=a
   for(let j=0;j<n;j++){
     let t=(j+1)/n
     last=a+spin*t+(r()-.5)*.28
     const [u,v]=at(x,y,last,len/n*(.77+.46*r()))
     if(Math.min(u,v,S-u,S-v)<16)break
     sticks.push([x,y,u,v,Math.max(.86,thick*(1-.86*t)),.58+r()*.48])
     const side=(j%2===0?-1:1)*(alt?-1:1)
     if(depth>0){
       if(j>=(depth===2?1:0)){
         const d=len*(depth===2?.32:.43)*(.75+r()*.45)*(1.36-t*.78)
         const angle=last+side*(.58+r()*.62)*(1.27-t*.47)
         twig(u,v,angle,d,thick*.47,depth===2?6:4,light+r()*.36-.19,depth-1)
       }
     }else{
       for(let k=0;k<(pine?6:3);k++){
         const b=last+(k%2?1:-1)*(.31+r()*1.68)
         const f=r(),[ox,oy]=at(x+(u-x)*f,y+(v-y)*f,b,2+r()*6)
         const radius=Math.min((Math.min(ox,oy,S-ox,S-oy)-6)*.57,5.83+r()*10.34)
         if(radius<5.8)continue
         const warmth=light+.52*(.65-oy/S)+.46*(r()-.5)+.14*t
         leaves.push({x:ox,y:oy,a:b,l:radius,c:tone(warmth),z:r()*.78+warmth*.64})
       }
     }
     x=u;y=v
   }
 }
 twig(256,505,(alt?-.078:.05),419,6.7,14,.48,2)
 for(let side of [-1,1]){
   twig(257,448+r()*20,side*(.76+r()*.48),193+r()*54,3.5,10,.38,1)
   twig(258,370+r()*35,side*(.63+r()*.33),208+r()*35,3.8,9,.45,1)
 }
 g.lineCap='round'
 for(const [x,y,u,v,w,l]of sticks){
   g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=color([97,82,51],l);g.lineWidth=w;g.stroke()
 }
 for(let {x,y,a,l,c}of leaves.sort((a,b)=>a.z-b.z)){
   g.save();g.translate(x,y);g.rotate(a);g.scale(l*(.44+.7*r()),l)
   const value=.65+r()*.68
   if(pine){
     for(let j=0;j<6;j++){
       g.strokeStyle=color(c,value*(.64+r()*.77));g.lineWidth=.094+r()*.055
       g.beginPath();g.moveTo(0,.11);g.lineTo((r()-.5)*1.26,-.48-r()*.86);g.stroke()
     }
   }else{
     g.lineWidth=.051;g.strokeStyle=color([118,98,55],value)
     g.beginPath();g.moveTo(0,.49);g.lineTo(0,-.07);g.stroke()
     g.beginPath()
     if(kind===1||kind===5){
       g.moveTo(0,.04);g.bezierCurveTo(-.6,-.28,-.48,-.96,0,-1.44)
       g.bezierCurveTo(.48,-.98,.55,-.41,0,.04)
     }else for(const [u,v] of (kind===2||kind===3?oak:maple))g.lineTo(u,v)
     g.closePath();g.fillStyle=color(c,value);g.fill();g.clip()
     g.fillStyle=color(c,value*(.6+r()*.27));g.fillRect(-1,-1.5,1,1.65)
     g.strokeStyle=color(c,value*1.3);g.lineWidth=.05
     g.beginPath();g.moveTo(0,.09);g.lineTo(.014,-1.28)
     for(let s of [-1,1])for(let j=0;j<2;j++){
       g.moveTo(0,-j*.36);g.lineTo(.64*s,-.52-j*.43)
     }
     g.stroke()
   }
   g.restore()
 }
 return leaves.length
}
export function sprays(){
 const canvas=createCanvas(2048,2048),g=canvas.getContext('2d')
 for(let c=0;c<16;c++){
   const x=c%4*512,y=(c>>2)*512
   g.save();g.translate(x,y);const leaves=draw(g,c%8,c>>3);g.restore()
   const pix=g.getImageData(x,y,512,512).data
   let count=0
   for(let k=3;k<pix.length;k+=4)if(pix[k]>107)count++
   console.log('spray',c,'leaves',leaves,'alpha coverage',(count/262144).toFixed(3))
 }
 return canvas.toBuffer('image/png')
}
