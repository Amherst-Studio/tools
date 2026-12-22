// Ground-referenced atlas. The display code samples the appropriate part of
// these textures at any zoom and draws the live route in the same projection.
import {createCanvas} from '@napi-rs/canvas'
import fs from 'node:fs'
import {homeAt} from './house-sites.mjs'
import {loopSites} from './loop-sites.mjs'
import map from './map-native.mjs'
import survey from '../src/aprons.json' with {type:'json'}
import water from '../src/reservoirs.json' with {type:'json'}
// Reflect native-only route corrections in both charts. Leave the raw
// browser graph, connectivity and its street names alone.
const crest=fs.readFileSync('Unity/Assets/Amherst/Winsor.cs','utf8').split('Vector2[] Line={')[1].split('};')[0]
const stations=[...crest.matchAll(/new\(([\d.]+)f?,([\d.]+)f?\)/g)].flatMap(m=>[+m[1],+m[2]])
if(stations.length!==62)throw Error('Review Winsor chart alignment')
let id=-1
const chart=map.roads.filter(row=>row[1]>=0).map(([name,t,p])=>{
  id++
  if(id===652){
    if(name!=='Jeffrey Lane'||p[0]!==-860.4||p[6]!==-840.1)throw Error(name)
    const circle=Array.from({length:21},(_,k)=>{
       let a=(-21-k*18)*Math.PI/180
       return [-852.65+8.11*Math.cos(a),3322.58+7.78*Math.sin(a)]
    })
    p=circle.flat().concat(p.slice(6))
  }
  if(id===1282){
    if(name!=='Winsor Dam Road')throw Error(name)
    p=stations
  }
  return [name,t,p]
}).sort((a,b)=>a[1]-b[1])
function render(name,left,top,scale,width,height){
 const canvas=createCanvas(width,height),g=canvas.getContext('2d')
 g.fillStyle='#172a33';g.fillRect(0,0,width,height)
 g.scale(scale,scale);g.translate(-left,-top)
 function polygon(p){
   g.beginPath();g.moveTo(p[0],p[1])
   for(let n=2;n<p.length;n+=2)g.lineTo(p[n],p[n+1])
 }
 for(const [t,p] of map.areas){
   polygon(p)
   g.fillStyle=t==='lake'?'#326f8d':t==='lot'?'#374650':t==='sand'?'#a48767':'#254842'
   g.fill()
 }
 for(const {loops} of water.waters)for(let i=0;i<loops.length;i++){
   polygon(loops[i].flat())
   g.fillStyle=i===0?'#326f8d':'#254842';g.fill()
 }
 function fillLot(rings,ink){
   g.beginPath()
   for(const points of rings){
     g.moveTo(...points[0])
     for(let k=1;k<points.length;k++)g.lineTo(...points[k])
     g.closePath()
   }
   g.fillStyle=ink;g.fill('evenodd')
 }
 if(scale>.2){
   for(const [type,,shape] of survey)if(type==='drive'||type==='gravel')
      fillLot(shape,type==='drive'?'#35474f':'#354642')
   g.fillStyle='#405057'
   for(const [x,z,w,d,r,,,p] of map.buildings){
     const key=[x,z].join(),site=homeAt.get(key)||loopSites.get(key)
     if(site){
       g.save();g.translate(x,z);g.rotate(site.yaw)
       if(site.townStructure===4623||site.townStructure===4571){polygon(site.outline.flat());g.closePath();g.fill()}
       else for(const [l,t,u,v]of site.parts)g.fillRect(l,t,u-l,v-t)
       g.restore()
     }else if(p.length){polygon(p);g.fill()}
     else{g.save();g.translate(x,z);g.rotate(r);g.fillRect(-w/2,-d/2,w,d);g.restore()}
   }
 }
 g.lineCap=g.lineJoin='round'
 for(const [type,,shape] of survey)if(type==='return'||type==='collar')fillLot(shape,'#84969b')
 for(const [,t,p] of chart){
   if(t<0||t===0&&scale<.2)continue
   polygon(p);g.lineWidth=Math.max([5,8.6,10,12,14][t],(t>1?1.8:1)/scale)
   g.strokeStyle=t===0?'#52646b':t===1?'#84969b':'#c7c9c0';g.stroke()
 }
 for(const [type,,shape] of survey)if(type==='island')fillLot(shape,'#254842')
 fs.writeFileSync('Unity/Assets/Resources/'+name+'.png',canvas.toBuffer('image/png'))
}
render('PioneerValley',-10800,-9300,.125,4096,2930)
render('Central',-4608,-5184,.4,4096,4096)
