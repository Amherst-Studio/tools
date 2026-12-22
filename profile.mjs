// Use the same sample lookup and route points as the player.
import fs from 'node:fs'
import {inflateSync} from 'node:zlib'
import {createCanvas} from '@napi-rs/canvas'
import {terrain} from './terrain.mjs'
import {topography} from '../src/geo.js'
import old from '../src/elevation.json' with {type:'json'}
import map from '../src/map.json' with {type:'json'}
const past=topography(old)
const points=map.roads.find(([n,,p])=>n==='Cherry Lane'&&p.length>200)[2]
const samples=[]
let length=0,start=0,nearest=Infinity
for(let i=2;i<points.length;i+=2){
 const [a,b,x,z]=points.slice(i-2,i+2),segment=Math.hypot(x-a,z-b)
 const n=Math.max(1,Math.ceil(segment/2))
 for(let j=0;j<n;j++){
  const u=a+(x-a)*j/n,v=b+(z-b)*j/n
  if(Math.hypot(u-660,v+1045)<nearest){
   nearest=Math.hypot(u-660,v+1045);start=samples.length
  }
  samples.push([length+segment*j/n,u,v,terrain(u,v)+95,past(u,v)*.64+95])
 }
 length+=segment
}
const [endX,endZ]=points.slice(-2)
samples.push([length,endX,endZ,terrain(endX,endZ)+95,past(endX,endZ)*.64+95])
const fmt=n=>+n.toFixed(2)
const X=d=>48+548*d/length,Y=h=>282-(h-74)*11.5
const profile=field=>samples.map(p=>fmt(X(p[0]))+','+fmt(Y(p[field]))).join(' ')
const extent=k=>{const h=samples.map(p=>p[k]);return (Math.max(...h)-Math.min(...h)).toFixed(1)}
const box=(x,z)=>x>=-85&&x<=825&&z>=-1720&&z<=-920
const pack=fs.readFileSync('native/data/cover.bin'),index=JSON.parse(fs.readFileSync('native/data/cover.json'))
const decoded=new Map()
function land(x,z){
 const i=Math.floor(x/144),j=Math.floor(z/144),key=i+','+j
 if(!decoded.has(key)){
   const [start,len]=index[key]
   decoded.set(key,inflateSync(pack.subarray(start,start+len)))
 }
 return decoded.get(key)[Math.floor(x-i*144)+Math.floor(z-j*144)*144]
}
const canvas=createCanvas(910,800),ctx=canvas.getContext('2d')
const tones={2:'#c4c2bc',9:'#a5c5a2',10:'#6d9f85',13:'#89b298',21:'#71aabe',12:'#c4d6a9',14:'#c4d6a9'}
for(let z=0;z<800;z++)for(let x=0;x<910;x++){
 ctx.fillStyle=tones[land(x-85,z-1720)]||'#f2efda'
 ctx.fillRect(x,z,1,1)
}
const hard=samples.filter(([,x,z])=>land(x,z)===2).length
console.log('C-CAP impervious class at',hard,'of',samples.length,'centerline samples')
let roads='',buildings=''
for(const [name,t,p] of map.roads){
 if(t<0||!p.some((x,i)=>i%2===0&&box(x,p[i+1])))continue
 const cherry=name==='Cherry Lane'
 roads+='<polyline points="'+p.join(' ')+'" stroke="'+(cherry?'#144e49':'#898d88')+'" stroke-width="'+(cherry?5:t===0?2.5:4)+'"><title>'+name.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</title></polyline>'
}
for(const [x,z,w,d,a,,,p] of map.buildings){
 if(!box(x,z))continue
 buildings+=p.length?'<polygon points="'+p.join(' ')+'"/>':'<rect x="'+(-w/2)+'" y="'+(-d/2)+'" width="'+w+'" height="'+d+'" transform="translate('+x+' '+z+') rotate('+a*180/Math.PI+')"/>'
}
const document=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name=viewport content="width=device-width,initial-scale=1">
<title>Cherry Lane · Terrain comparison</title>
<style>
*{box-sizing:border-box}body{background:#faf8f2;color:#213c35;font:16px/1.5 system-ui,sans-serif;margin:4vw auto;max-width:1200px;padding:0 3vw}
header{font-weight:700;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#12614a}h1,h2{font-family:Georgia,serif;font-weight:normal;line-height:1.1}h1{font-size:clamp(33px,5vw,63px);margin:15px 0}h2{font-size:29px;margin:0}
main{display:grid;grid-template-columns:42fr 58fr;align-items:center;gap:3.2vw;margin:28px 0}svg{width:100%;display:block}p{max-width:74ch;margin:12px 0}#chart,#map{cursor:crosshair;touch-action:pan-y}text{font:14px system-ui;fill:#43584f}#map text{font:bold 24px system-ui;fill:#184f43;paint-order:stroke;stroke:#e7e9de;stroke-width:6}
output{display:block;font-weight:600;font-variant-numeric:tabular-nums;font-size:clamp(13px,1.45vw,18px);padding:13px 0}
input{accent-color:#216b59;width:100%}small,footer{display:block;color:#54645b;font-size:13px}footer{padding-top:16px;border-top:1px solid #bfcbc1}a{color:inherit}b{font-weight:650}
.flags{display:flex;gap:15px;flex-wrap:wrap;font-size:13px;margin:8px 0 4px}.flags label{display:flex;align-items:center;gap:4px;cursor:pointer}.flags input{width:auto}.key{display:inline-block;width:10px;height:10px;margin:0 5px 0 12px;border-radius:2px}
@media(max-width:740px){main{display:flex;flex-direction:column}#map{max-height:45vh}}
</style><header>Amherst, Massachusetts &nbsp; / &nbsp; Street profile</header>
<h1>The hills along Cherry Lane</h1>
<p>From the entrance around the loop, the difference between the highest and lowest points on the main road grew from <b>${extent(4)} m</b> in the first game to <b>${extent(3)} m</b> with full-height USGS terrain.</p>
<main>
<section><svg id="map" role="img" aria-label="North is up. Cherry Lane runs southeast and circles back on itself." viewBox="-85 -1720 910 800">
<rect x="-85" y="-1720" width="910" height="800" fill="#e7e9de"/>
<image id="land" x="-85" y="-1720" width="910" height="800" href="${canvas.toDataURL('image/png')}"/>
<g fill="#958779" id="footprints">${buildings}</g><g id="streets" fill="none" stroke-linejoin="round" stroke-linecap="round">${roads}</g>
<text x="42" y="-1660">Entrance</text><text x="600" y="-958">The loop</text>
<text x="288" y="-1444">Weaver Circle</text><text x="537" y="-1176">Emily Lane</text>
<path d="M760 -1612v-56l-9 15m9-15 9 15M-40 -987v10h100v-10" fill="none" stroke="#184f43" stroke-width="4"/>
<text x="750" y="-1682">N</text><text x="-24" y="-993">100 m</text>
<circle id="pin" r="14" fill="#bd5025" stroke="#fffef8" stroke-width="5"/></svg>
<div class="flags"><label><input type="checkbox" data-layer="streets" checked>Roads</label><label><input type="checkbox" data-layer="footprints" checked>Buildings</label><label><input type="checkbox" data-layer="land" checked>2016 land cover</label></div>
<small><i class="key" style="background:#91b999;margin-left:3px"></i>Woods<i class="key" style="background:#f2efda;border:1px solid #ccc"></i>Open ground<i class="key" style="background:#c4c2bc"></i>Hard surfaces</small>
</section>
<section><h2>Elevation in meters</h2>
<p><b style="color:#216b59">━ &nbsp; Updated Mac game</b> &nbsp; <span style="color:#a54a25">┄ &nbsp; First game</span></p>
<svg id="chart" role="img" aria-label="Elevation over 1236 meters of road. Both lines descend most steeply approaching the loop." viewBox="0 0 620 329">
${[75,80,85,90,95].map(h=>'<path stroke="#d8d9cf" d="M48 '+Y(h)+'H596"/><text x="14" y="'+(Y(h)+5)+'">'+h+'</text>').join('')}
${[0,300,600,900,1200].map(d=>'<text text-anchor="middle" x="'+X(d)+'" y="306">'+d+' m</text>').join('')}
<polyline fill="none" stroke="#ae522b" stroke-dasharray="6 5" stroke-width="2.5" points="${profile(4)}"/>
<polyline fill="none" stroke="#216b59" stroke-width="3" points="${profile(3)}"/>
<path id="rule" stroke="#222" stroke-opacity=".48" stroke-dasharray="2 2"/>
<circle id="dot" r="6" fill="#bd5025" stroke="#fff" stroke-width="2"/></svg>
<label for="range">Move along the road or select a point on the map.</label>
<input type="range" id="range" min="0" max="${samples.length-1}" value="${start}"><output id="readout" for="range"></output>
<small>The vertical axis is enlarged to show the slopes. The old game smoothed 30 m samples and scaled hills to 64%. The Mac game uses a 6 m grid at full height. Both curves follow the same centerline for comparison.</small>
</section></main>
<p>Hide the roads to check their alignment. Of ${samples.length} points sampled along the main road, ${hard} fall on a hard surface in <a href="https://coast.noaa.gov/htdata/raster1/landcover/bulkdownload/hires/ma/">NOAA’s 2016 map</a>. That category also includes roofs and driveways, so this check cannot establish the exact edges of the street.</p>
<footer>Map © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · ODbL. Heights from <a href="https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer">USGS 3DEP</a> and the earlier <a href="https://registry.opendata.aws/terrain-tiles/">Mapzen terrain</a>. Building shapes are simplified. This profile excludes the short second segment. <a href="Amherst-Views.html">Compare the game views</a></footer>
<script>
const p=${JSON.stringify(samples.map(p=>p.map(fmt)))},lengthM=p.at(-1)[0],el=id=>document.getElementById(id)
for(const control of document.querySelectorAll('[data-layer]')){
 const apply=()=>el(control.dataset.layer).style.display=control.checked?'':'none'
 control.onchange=apply
 apply()
}
function update(index){
 const [d,x,z,h,old]=p[index],u=48+548*d/lengthM
 el('range').value=index
 el('pin').setAttribute('cx',x);el('pin').setAttribute('cy',z)
 el('rule').setAttribute('d','M'+u+' 20V284')
 el('dot').setAttribute('cx',u);el('dot').setAttribute('cy',282-(h-74)*11.5)
 el('readout').textContent=Math.round(d)+' m along · '+h.toFixed(1)+' m now · '+old.toFixed(1)+' m before'
}
el('range').oninput=e=>update(+e.target.value)
for(const id of ['chart','map']){
 const svg=el(id)
 function select(e){
 const q=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse())
 let index=0,best=Infinity
 p.forEach(([d,x,z],i)=>{const dist=id==='map'?Math.hypot(q.x-x,q.y-z):Math.abs(q.x-48-548*d/lengthM)
 if(dist<best){index=i;best=dist}})
 update(index)
 }
 svg.onpointerdown=select;svg.onpointermove=e=>{if(e.buttons||e.pointerType==='mouse')select(e)}
}
update(+el('range').value)
</script></html>`
fs.writeFileSync('Cherry-Lane.html',document)
console.log(samples.length,'cross sections',length.toFixed(1),'m, relief before',extent(4),'now',extent(3))
