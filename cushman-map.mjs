// Offline index to actual street captures. Coordinates come from the
// native bake. Use the driven wheel-test trace rather than a route sketch.
import fs from 'node:fs'
import map from './map-native.mjs'
import district from '../src/cushman-roofs.json' with {type:'json'}
const dir='output/cushman-study/'
const shots=JSON.parse(fs.readFileSync(dir+'views.json'))
const {stops}=JSON.parse(fs.readFileSync('native/data/routes.bin'))
const drive=fs.readFileSync('output/cushman-window/trip.csv','utf8').trim().split(/\r?\n/).slice(1)
const path=drive.filter((_,i)=>i%12===0||i===drive.length-1).flatMap(r=>r.split(',').slice(0,2).map(Number))
const k=.215,left=36,top=114,w=646,h=1014
const X=x=>+(left+k*(x+1630)).toFixed(2),Y=z=>+(top+k*(z+3390)).toFixed(2)
const visible=(x,z)=>X(x)>left-50&&X(x)<left+w+50&&Y(z)>top-50&&Y(z)<top+h+50
const svg=[],push=row=>svg.push(row)
const points=a=>a.map((v,i)=>(i%2?Y:X)(v)).join(' ')
const text=(x,y,t,size=16,color='#f8f4db',weight=400,more='')=>push(`<text x="${x}" y="${y}" fill="${color}" font-size="${size}" font-weight="${weight}" ${more}>${t}</text>`)
const line=(x,y,u,v,stroke='#365353',width=1)=>push(`<path stroke="${stroke}" stroke-width="${width}" d="M${x} ${y} L${u} ${v}"/>`)
const marker=(x,y,n)=>{push(`<circle cx="${x}" cy="${y}" r="12" fill="#102627" stroke="#ffda87" stroke-width="1.6"/>`);text(x,y+4,n,12,'#ffda87',700,'text-anchor="middle"')}
push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1200" width="1024" height="1200" font-family="Arial,sans-serif" fill="none" role="group">
<title>Amherst • From Cherry Lane to the pond</title>
<desc>Homes rebuilt for this pass in gold, recorded drive in turquoise. Numbered links open before and after views.</desc>
<style>a:hover text,a:focus text{fill:white} a:hover circle,a:focus circle{stroke:white;stroke-width:3px}</style>
<defs><clipPath id="map"><rect x="36" y="114" width="646" height="1014" rx="10"/></clipPath></defs>
<rect width="1024" height="1200" fill="#0e2224"/>`)
text(36,41,'AMHERST     /     THE LONG WAY HOME',13,'#ffce78',700,'letter-spacing="2"')
text(36,86,'From Cherry Lane to the pond',39,'#fcf6df',700,'font-family="Georgia,serif"')
text(986,80,'AMHERST   •   MASSACHUSETTS',12,'#b7c5ba',600,'text-anchor="end" letter-spacing="1.1"')
push('<g clip-path="url(#map)"><rect x="36" y="114" width="646" height="1014" fill="#253c37"/>')
for(const [type,p]of map.areas){
 const fill=({lake:'#407582',farm:'#364e3c',field:'#36543d',park:'#2d4b3e',sand:'#637363'})[type]
 if(fill&&p.some((a,i)=>!(i%2)&&visible(a,p[i+1])))push(`<polygon fill="${fill}" points="${points(p)}"/>`)
}
for(const [,t,p]of map.roads){
 if(t<0||!p.some((a,i)=>!(i%2)&&visible(a,p[i+1])))continue
 push(`<polyline points="${points(p)}" stroke="${t>=3?'#b0b9a5':t>=1?'#819589':'#506c60'}" stroke-width="${t>=3?2.25:t>=1?1.32:.66}"/>`)
}
for(const b of district.homes){
 const c=Math.cos(b.yaw),s=Math.sin(b.yaw)
 const world=(x,z)=>[b.x+c*x-s*z,b.z+c*z+s*x]
 for(const [l,a,r,d] of b.parts)push(`<polygon points="${points([...world(l,a),...world(r,a),...world(r,d),...world(l,d)])}" fill="#ffcb74" stroke="#ffcb74" stroke-width=".45"/>`)
}
for(const [width,color] of [[7,'#123438'],[3.5,'#70efe2']])push(`<polyline points="${points(path)}" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`)
for(let i=0;i<5;i++){
 const [u,v]=stops[i],x=X(u),y=Y(v)
 const label=['Cherry Lane','Puffer’s Pond','Wildwood','Middle school','High school'][i]
 const a=i===1?x-45:i===3?x-78:x-15,b=i===1?y+31:y-30
 push(`<circle cx="${x}" cy="${y}" r="5.2" fill="#ffffea" stroke="#102627" stroke-width="2"/>`)
 line(x,y,x,i===1?b-11:b+4,'#faf6db',1.5)
 text(a,b,label,14,'#ffffff',700,'paint-order="stroke" stroke="#172f2a" stroke-width="5" stroke-linejoin="round"')
}
push('<path d="M65 158 L59 182 L65 177 L71 182Z" fill="#f6f4df"/>')
text(65,150,'N',12,'#fff',700,'text-anchor="middle"')
line(64,1090,64+500*k,1090,'#f6f4df',3)
for(const p of [64,64+500*k])line(p,1085,p,1095,'#f6f4df',2)
text(64,1110,'500 m',13,'#f8f6e6',700)
push('</g>')
text(714,137,'715 houses',32,'#ffcf79',700,'font-family="Georgia,serif"')
text(714,164,'Rebuilt along 96 streets',17)
text(714,202,'Gold marks the new floor plans.',15,'#c7d4c5')
text(714,224,'Other buildings are hidden here.',15,'#c7d4c5')
line(714,253,989,253)
text(714,285,'HENRY STREET TO BRIDGE',13,'#70efe2',700,'letter-spacing="1.3"')
text(714,316,'The blue line follows the car for',15)
text(714,338,'1.11 km on the timed drive.',15)
push('<a href="../cushman-film/henry.mp4"><rect x="714" y="359" rx="5" width="272" height="47" fill="#205452"/>')
text(731,389,'▶   Watch the drive     1:40',16,'#91f5e3',700)
push('</a>')
text(714,453,'COMPARE THE STREETS',13,'#ffda87',700,'letter-spacing="1.5"')
const views=['bridgeDrive','summerDrive','roadbend','henryDrive','grant','berry','harlowDrive','emily','wildDrive','strong','maple','cottageDrive']
const groups=['henry','yards','henry','henry','lanes','lanes','yards','lanes','yards','yards','lanes','yards']
for(const [j,name] of views.entries()){
 const v=shots.find(t=>t.key===name),y=490+j*49
 const title=name==='roadbend'?'Henry Street bend':v.road
 const anchor=(label)=>push(`<a href="../../Amherst-Views.html#cushman-${groups[j]}-${name}" aria-label="${label} ${title}"><title>${title}</title>`)
 anchor('Map pin for')
 marker(X(v.x),Y(v.z),j+1)
 push('</a>')
 anchor('Compare')
 push(`<rect x="707" y="${y-22}" width="280" height="45" fill="transparent"/>`)
 marker(727,y,j+1)
 text(754,y+5,title,16)
 text(969,y+5,'↗',16,'#f6c376')
 line(714,y+25,986,y+25)
 push('</a>')
}
text(714,1114,'Drag the divider to compare builds.',14,'#adc3bd')
text(36,1159,'© OpenStreetMap contributors  /  ODbL 1.0     •     MassGIS Building Structures     •     USGS 3DEP',13,'#c5d3c5')
text(36,1180,'Game coordinates in metres. The recorded drive covers the blue line only.',13,'#adc3bd')
push('</svg>')
const art=svg.join('\n')
fs.writeFileSync(dir+'coverage.svg',art)
fs.writeFileSync(dir+'coverage.html',`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Amherst • Map of the neighborhood views</title>
<style>body{background:#0e2224;margin:0}svg{display:block;width:100%;height:auto;min-width:680px;max-width:1024px;margin:auto}a{cursor:pointer}</style></head><body>
${art}
</body></html>`)
