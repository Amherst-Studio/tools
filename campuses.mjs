// Original architectural trim and shore dressing on top of the map pack.
import {Model} from '../src/models.js'
import {writeFileSync} from 'node:fs'
import map from '../src/map.json' with {type:'json'}
import {terrain as h} from './terrain.mjs'
import {random,inside} from '../src/geo.js'
import {createCanvas} from '@napi-rs/canvas'
import './school-concrete.mjs'
import {regionalSchool} from './regional-schools.mjs'
let r=random(12124)
const folder='Unity/Assets/Resources/'
const file=[],pick=a=>a[Math.floor(r()*a.length)]
let m=new Model()
function save(){
 const header=Buffer.alloc(4); header.writeInt32LE(m.pos.length*8)
 file.push(header,Buffer.from(Float32Array.from(m.pos).buffer),Buffer.from(Float32Array.from(m.col).buffer))
 console.log('Site detail',m.pos.length/9,'triangles')
 m=new Model()
}
const metal='#414846',alum='#b7b5a6',cream='#ebe3d4',stone='#ac9f8b',brown='#895037'
import {buildWildwood} from './wildwood.mjs'
const distance=[]
for(const name of ['wild','middle','high']){
 const far=name==='wild'?buildWildwood(m):regionalSchool(name,m)
 save()
 const header=Buffer.alloc(4)
 header.writeInt32LE(far.pos.length*8)
 distance.push(header,Buffer.from(Float32Array.from(far.pos).buffer),Buffer.from(Float32Array.from(far.col).buffer))
}
writeFileSync(folder+'SchoolDistance.bytes',Buffer.concat(distance))
// Starting state of the shore stream in the previous map bake.
r=random(1939800891)
// Pond. Follow the mapped shore and leave the center of the beach open.
const lake=map.areas.find(([type,p])=>type==='lake'&&inside(-176,-2935,p))[1]
const sand=x=>{let z=-2878;while(!inside(x,z,lake)&&z> -2970)z-=.25;return z}
for(let j=0;j<155;j++){
 const x=-196+r()*49,z=sand(x)+2+r()*1.37
 m.frame(x,h(x,z),z,r()*6)
 const s=r()**3*.24+.024
 m.ball(0,0,0,s*1.5,s*.46,s,pick(['#908271','#b7a893','#a49b89','#716452']),true,r)
}
for(let j=0;j<49;j++){
 const x=-199+r()*52,z=sand(x)+.27
 if(x> -190&&x< -158)continue
 m.frame(x,h(x,z),z)
 for(let k=0;k<24;k++){
  const u=r()*1.56,v=r()*1.44,y=.31+r()*.83
  m.tri([u-.054,0,v],[u+.057,-.02,v],[u+r()*.52-.17,y,v+r()*.38],pick(['#a08d4e','#756f3b','#525732','#998743']))
  if(k%5===0){
    m.rod([u,0,v],[u+.1,y+.3,v],.012,.008,'#746436',4)
    m.rod([u+.081,y+.09,v],[u+.1,y+.29,v],.037,.03,'#543824')
  }
 }
}
m.frame()
let last
for(let i=0;i<=56;i++){
 const x=-199+i*.93,z=-2944-Math.sin(i/56*Math.PI)*3.4
 const y=-29+.145 // Match the level water at South Beach.
 if(last)m.rod(last,[x,y,z],.028,.028,cream,5)
 m.ball(x,y,z,.175,.15,.15,i%4<2?cream:'#bc3e23',true)
 last=[x,y,z]
}
function table(x,z,a){
 m.frame(x,h(x,z),z,a)
 for(let j=-3;j<=3;j++)m.box(0,.786,j*.123,2.39,.07,.114,pick(['#976849','#a1724a','#a77a54']))
 for(let s of [-1,1]){
  for(let j of [-1,1])m.box(0,.467,s*.689+j*.083,2.447,.077,.152,brown)
  m.box(.789*s,.363,0,.091,.129,1.62,'#694730')
  for(let q of [-1,1])m.rod([.789*s,-.12,.743*q],[.789*s,.748,.159*q],.083,.075,'#805536',4)
 }
}
table(-189.5,-2884,.28);table(-165,-2886,-.71)
for(const side of [-1,1]){
 m.frame(-177+side*11.3,h(-177+side*11.3,-2881),-2881)
 for(let i=0;i<18;i++){
  const u=Math.sin(i*Math.PI/9)*.39,v=Math.cos(i*Math.PI/9)*.39
  m.rod([u,.04,v],[u,1.057,v],.062,.062,'#3f5343',6)
 }
 m.rod([0,.97,0],[0,1.068,0],.449,.464,metal,24)
}
for(let j=0;j<550;j++){
 const x=-194+r()*35,z=-2871-r()*25
 if(Math.abs(x+177)<2||Math.abs(x+177)>7&&z< -2890)continue
 m.frame(x,h(x,z),z,r()*6)
 for(let k=0;k<24;k++){
  const u=r()*.74-.32,v=r()*.79-.4
  const t=.075+r()*.34,f=r()*.34-.152,col=pick(['#957e32','#7c803a','#6e6725','#a69d50'])
  m.quad([u-.011,-.026,v],[u+.012,-.023,v],[u+f*.26+.007,t*.69,v+.035],[u+f*.26-.007,t*.69,v+.035],col)
  m.tri([u+f*.26-.007,t*.69,v+.035],[u+f*.26+.007,t*.69,v+.035],[u+f,t,v+.14],col)
 }
}
save()
writeFileSync(folder+'Places.bytes',Buffer.concat(file))
// A seamless running bond with weathering and variation in the fired clay.
const w=1024,g=createCanvas(w,w).getContext('2d')
g.fillStyle='#ac9985';g.fillRect(0,0,w,w)
for(let i=0;i<32;i++)for(let j=-1;j<16;j++){
 const x=j*64+i%2*32,y=i*32
 const c=147+r()*40
 g.fillStyle='#805946';g.fillRect(x,y,62,30)
 g.fillStyle='rgb('+[c,c*.57+r()*11,c*.429+r()*14].map(Math.round).join(',')+')'
 g.fillRect(x+.6,y+1,61,28)
 g.fillStyle='#c38055';g.fillRect(x+1,y+28,60,1)
}
const image=g.getImageData(0,0,w,w)
for(let i=0;i<image.data.length;i+=4){
 const v=(r()-.5)*39
 for(let j=0;j<3;j++)image.data[i+j]+=v
}
g.putImageData(image,0,0)
writeFileSync(folder+'Brick.png',g.canvas.toBuffer('image/png'))
