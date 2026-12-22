// Original material studies. Atlas cells have an inset for trilinear filtering.
// Local contrast and streaks stay in object space as light and weather change.
import {createCanvas} from '@napi-rs/canvas'
import {random} from '../src/geo.js'
import {readFileSync} from 'node:fs'
export function millMaterials(){
 const S=512,canvas=createCanvas(S*4,S*4),g=canvas.getContext('2d')
 const palette=[[133,128,114],[162,151,133],[81,80,73],[88,91,55],
  [163,160,149],[142,148,147],[61,63,61],[124,94,66],
  [174,151,110],[48,75,62],[207,169,60],[129,67,39],
  [34,68,60],[251,245,220],[245,242,222],[85,77,70]]
 const rand=random(43191),table=Float32Array.from({length:65536},()=>rand()-.5)
 const lerp=(a,b,t)=>a+(b-a)*t
 function grain(x,y){
   let i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j
   u=u*u*(3-2*u);v=v*v*(3-2*v)
   let l=(i+256*j)&65535
   return lerp(lerp(table[l],table[(l+1)&65535],u),lerp(table[(l+256)&65535],table[(l+257)&65535],u),v)
 }
 for(let t=0;t<16;t++){
  const img=g.createImageData(S,S),rgb=palette[t],out=img.data
  for(let i=0;i<S*S;i++){
   let x=i%S+t*812,y=i>>9,r=rand()-.5,b=grain(x*.019,y*.017),a=grain(x*.097,y*.074),l=grain(x*.27,y*.28),v=0,stain=0
   if(t<5||t===15){
    let mark=Math.abs(grain(x*.014,y*.035+1.5*b)+a*.22+l*.1)
    v=32*b+31*a+32*l+57*r+(r>.421?26:0)+(mark<.016?-31:0)
    stain=17*(a+b)
    if(t===4)v=.63*v+grain(x*.15,y*.008)*13
    if(t===3)v=.83*v+36*grain(x*.065,y*.035)
   }else if(t===7||t===8||t===11){
    let ring=y*.68+14*b+2*grain(x*.009,y*.11)
    v=23*b+32*grain(x*.014,ring*.12)+19*Math.sin(ring)+43*grain(x*.035,ring)+22*r
   }else v=19*b+9*a+13*l+27*r
   out[i*4]=rgb[0]+v+stain;out[i*4+1]=rgb[1]+v;out[i*4+2]=rgb[2]+v-stain;out[i*4+3]=255
  }
  g.putImageData(img,S*(t%4),S*(t>>2))
 }
 function region(n){
   g.setTransform(1,0,0,1,n*512,1536)
   g.lineWidth=4;g.strokeStyle='#ebe1c3';g.fillStyle='#ebe1c3';g.textAlign='center'
 }
 function type(text,y,size,color='#ede6c8',font='Georgia'){
   g.fillStyle=color;g.font='bold '+size+'px '+font;g.fillText(text,256,y,444)
 }
 region(0);g.scale(1,3.26);g.lineWidth=2;g.strokeRect(18,6,476,145);g.lineWidth=.9;g.strokeRect(23,10,466,137)
 type('T O W N   O F   A M H E R S T',42,16)
 type('Puffer’s Pond',99,64)
 type('S O U T H    B E A C H',132,16)
 region(1)
 const ink='#25473d'
 type('P U F F E R ’ S   P O N D',53,24,ink)
 g.fillStyle='#adbf87';g.fillRect(28,76,456,330)
 g.lineWidth=10;g.strokeStyle='#faf3dc';g.beginPath();g.moveTo(72,80);g.lineTo(90,402);g.lineTo(479,352);g.stroke()
 g.fillStyle='#4b8f96'
 const pond=JSON.parse(readFileSync('Unity/Assets/Resources/RoadRules.json')).pond
 g.beginPath()
 for(let i=0;i<pond.length;i+=2)g.lineTo(121+(pond[i]+355)*1.02,359+(pond[i+1]+2820)*.89)
 g.closePath();g.fill()
 g.fillRect(28,322,105,10)
 type('North Amherst',453,24,ink)
 type('M I L L    R I V E R',484,15,ink)
 g.fillStyle='#b23426';g.beginPath();g.arc(302,275,10,0,Math.PI*2);g.fill()
 region(2)
 g.fillStyle='#903923';g.fillRect(13,20,486,91)
 type('KEEP GATE CLEAR',86,57,'#fffcec','Helvetica')
 type('NO PARKING',200,74,'#953425','Helvetica')
 type('IN FRONT OF GATE',258,43,'#953425','Helvetica')
 type('PUBLIC ACCESS',375,46,ink,'Helvetica');type('ON FOOT',435,45,ink,'Helvetica')
 return canvas.toBuffer('image/png')
}
