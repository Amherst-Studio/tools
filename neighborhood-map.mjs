// Orthographic review sheet from packed geometry. No aerial pixels or
// browser/API keys. The same local projection is used throughout.
import fs from 'node:fs'
import {inflateSync} from 'node:zlib'
import {loadImage,createCanvas} from '@napi-rs/canvas'
import {terrain} from './terrain.mjs'
import survey from '../src/neighborhood-roofs.json' with {type:'json'}
import {edgeWidth} from './widths.mjs'
import map from '../src/map.json' with {type:'json'}
const read=fs.readFileSync,dir='Unity/Assets/StreamingAssets/Amherst/'
const data=read(dir+'world.bin'),index=JSON.parse(read(dir+'index.bin'))
const ids=new Set(survey.homes.map(h=>[h.x,h.z].join()))
const loop=read('Unity/Assets/Resources/Cherry.bytes'),custom=[]
for(let n=0;n<loop.readUInt32LE();n++)custom.push([loop.readFloatLE(4+n*8),loop.readFloatLE(8+n*8)])
const out='output/orchard-study/'
fs.mkdirSync(out,{recursive:true})
const f=x=>Number(x.toFixed(2))
const draws=[]
function p(s){draws.push(s)}
function label(x,y,text,w=20,color='#eeeade',attr=''){p('<text x="'+x+'" y="'+y+'" font-size="'+w+'" fill="'+color+'" '+attr+'>'+text+'</text>')}
const zone=['Cherry Lane','Weaver Circle','Sheerman Lane','Emily Lane']
const title='#f8c582',light='#c3d4cf'
p(`<svg xmlns="http://www.w3.org/2000/svg" width="1540" height="1060" viewBox="0 0 1540 1060">
<title>Four streets near Cherry Lane</title><desc>North is up. The shaded buildings show new roof models. Three examples can be located with letter markers. Three diagrams compare earlier and updated plans.</desc>
<defs><clipPath id="extent"><rect x="46" y="147" width="970" height="799" rx="14"/></clipPath></defs>
<rect width="1540" height="1060" fill="#112223"/><g font-family="Helvetica Neue,Helvetica,sans-serif">`)
label(47,49,'THE LONG WAY HOME     /     AMHERST, MA',16,title,'letter-spacing="4" font-weight="700"')
label(45,112,'The streets around Cherry Lane',52,'#fbf6e7','font-family="Georgia,serif"')
label(1490,101,'N  ↑    /    METRES',16,light,'letter-spacing="2" text-anchor="end"')
p('<g clip-path="url(#extent)"><rect x="46" y="147" width="970" height="799" fill="#203536"/><g transform="translate(137 2029) scale(1.09)">')
// Trace contours on the triangulated six-metre survey grid.
let contour=''
for(let a=-90;a<818;a+=6)for(let b=-1740;b< -978;b+=6){
 const pt=(u,v)=>[u,v,terrain(u,v)+95]
 for(let tri of [[pt(a,b),pt(a+6,b),pt(a,b+6)],[pt(a+6,b),pt(a+6,b+6),pt(a,b+6)]]){
  let low=Math.min(...tri.map(p=>p[2])),high=Math.max(...tri.map(p=>p[2]))
  for(let h=3*Math.ceil(low/3);h<high;h+=3){
   const points=[]
   for(let i=0;i<3;i++){
    let [x,z,l]=tri[i],[y,w,r]=tri[(i+1)%3]
    if((h>=l)===(h>=r))continue
    const t=(h-l)/(r-l)
    points.push([f(x+(y-x)*t),f(z+(w-z)*t)])
   }
   if(points.length===2)contour+='M'+points[0].join()+'L'+points[1].join()
  }
 }
}
p('<path d="'+contour+'" stroke="#355048" stroke-width=".67" fill="none"/>')
const points=[]
for(let [name,t,path]of map.roads){
 if(t<0)continue
 for(let i=2;i<path.length;i+=2){
   let a=path[i-2],b=path[i-1],x=path[i],z=path[i+1]
   if(Math.max(a,x)<-95||Math.min(a,x)>820||Math.max(b,z)<-1745||Math.min(b,z)>-970)continue
   const w=f(edgeWidth(t,path,i))
   const color=zone.includes(name)?name==='Cherry Lane'?'#ffcc86':'#c3d2bf':'#748882'
   points.push('<path d="M'+a+','+b+'L'+x+','+z+'" stroke-width="'+w+'" stroke="'+color+'" stroke-linecap="round"/>')
 }
}
p(points.join(''))
function rect(x,z,w,d,a,style){
 p('<rect x="'+f(-w/2)+'" y="'+f(-d/2)+'" width="'+f(w)+'" height="'+f(d)+'" transform="translate('+f(x)+' '+f(z)+') rotate('+f(a*180/Math.PI)+')" '+style+'/>')
}
const tiles=new Map()
for(const h of survey.homes){
 const key=[Math.floor(h.x/144),Math.floor(h.z/144)].join()
 if(!tiles.has(key)){
  const [a,n]=index[key],bytes=inflateSync(data.subarray(a,a+n)),end=4+bytes.readUInt32LE()
  const [,boxes]=JSON.parse(bytes.subarray(4,end))
  tiles.set(key,boxes)
 }
 const boxes=tiles.get(key)
 h.shapes=boxes.filter(([x,z,,,a])=>a===h.yaw&&Math.hypot(x-h.x,z-h.z)<26)
 if(h.shapes.length!==h.parts.length)throw Error('incorrect match')
}
for(const [x,z,w,d,a]of map.buildings){
 if(x< -105||x>840||z< -1760||z> -960||ids.has([x,z].join()))continue
 let group=custom.some(([u,v])=>Math.hypot(x-u,z-v)<.03)
 rect(x,z,w,d,a,'fill="'+(group?'#ecad65':'#48635b')+'"')
}
for(const {shapes,parts}of survey.homes){
 for(let i=0;i<shapes.length;i++){
  const q=parts[i][6]
  rect(...shapes[i].slice(0,5),'fill="'+(q>8?'#b5e2ce':q>6?'#78c9b4':'#46a18f')+'" stroke="#173631" stroke-width=".65"')
 }
}
const names=[[-43,-1518,'East Pleasant St',-83],[74,-1647,'Cherry Lane',10],[378,-1510,'Weaver Circle',-81],[111,-1382,'Sheerman Lane',10],[407,-1057,'Emily Lane',8],[544,-1246,'Cherry Lane',43]]
for(let [x,z,txt,a] of names){
 p('<g transform="translate('+x+' '+z+') rotate('+a+')">')
 label(0,0,txt,15.9,'#f8efd9','text-anchor="middle"')
 p('</g>')
}
p('</g></g>')
const samples=[[19,'The bend','Cherry Lane'],[39,'Gable facing the street','Weaver Circle'],[63,'Two ridge directions','Cherry Lane']]
label(1055,178,'From above',29)
label(1056,214,'Each inset spans 50 metres.',17,light)
for(const [n,[i,txt,road]] of samples.entries()){
 const h=survey.homes[i],x=h.x,z=h.z
 const mx=f(137+1.09*x),my=f(2029+1.09*z)
 const letter='ABC'[n],top=239+n*238
 const nx=mx+(n===2?48:29),ny=my+(n===0?37:-38)
 p('<path d="M'+mx+','+my+'L'+nx+','+ny+'" stroke="#f4e8b7" stroke-width="1.3"/>')
 p('<circle cx="'+nx+'" cy="'+ny+'" r="16" fill="#f9c57b"/>')
 label(nx,ny+6,letter,18,'#102525','text-anchor="middle" font-weight="bold"')
 p('<rect x="1055" y="'+top+'" width="441" height="218" rx="12" fill="#203536"/>')
 p('<circle cx="1281" cy="'+(top+32)+'" r="16" fill="#f9c57b"/>')
 label(1281,top+38,letter,18,'#192826','text-anchor="middle" font-weight="bold"')
 label(1265,top+82,txt,19,'#f8efe0','font-weight="600"')
 label(1265,top+113,road,17,light)
 label(1265,top+167,h.parts.length+' roof sections',16,'#93d6c6')
 p('<g transform="translate(1159 '+(top+109)+') scale(4) translate('+(-x)+' '+(-z)+')">')
 const prev=map.buildings.find(a=>a[0]===x&&a[1]===z)
 for(let a of h.shapes)rect(...a.slice(0,5),'fill="#79c6b2" stroke="#153637" stroke-width=".28"')
 rect(...prev.slice(0,5),'fill="none" stroke="#ffc981" stroke-width=".53" stroke-dasharray="1.12 .62"')
 p('</g>')
}
p('<g fill="#142425"><rect x="69" y="885" width="193" height="42" rx="6"/></g><path d="M87 900v11h109v-11" stroke="#f9edc9" stroke-width="2" fill="none"/>')
label(206,912,'100 m',15)
for(let [x,t,c]of [[48,'66 rebuilt homes','#75c7b1'],[306,'9 earlier loop models','#ecad65'],[594,'Other buildings','#48635b']]){
 p('<rect x="'+x+'" y="975" width="19" height="19" fill="'+c+'"/>');label(x+29,991,t,18)
}
label(836,991,'Contours every 3 m',17,light)
label(1055,991,'Dashed outlines show earlier game footprints.',17,title)
label(47,1033,'© OpenStreetMap contributors    •    USGS 3DEP    •    MassGIS, Commonwealth of Massachusetts, Building Structures (2-D)    •    Game reconstruction',16,light)
p('</g></svg>')
const svg=draws.join('\n')
fs.writeFileSync(out+'neighborhood.svg',svg)
const image=await loadImage(Buffer.from(svg)),can=createCanvas(1540,1060)
can.getContext('2d').drawImage(image,0,0)
fs.writeFileSync(out+'neighborhood.png',can.toBuffer('image/png'))
