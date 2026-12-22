// Diagnostic only, separate from the Unity project and the offline game.
import fs from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {execFileSync} from 'node:child_process'
export async function reference({white,materials,trees,hall,cars},options={}){
 const {dir='output/civic-study/',title='Town Hall and North Common',file='overlay',scale=7,extent=128,left=-411,north=1573,buildings=[hall],section='01',district=false,market=null}=options
 fs.mkdirSync(dir,{recursive:true})
 fs.mkdirSync('.cache/road-survey',{recursive:true})
 const size=extent*scale,margin=46,gap=26,W=2*margin+2*size+gap,H=size+296
 const out=createCanvas(W,H),g=out.getContext('2d')
 const aerial=createCanvas(size,size),ctx=aerial.getContext('2d')
 ctx.scale(scale,scale)
 function tile(x,z){
   const lat=(42.39-z/111090)*Math.PI/180
   return [(x/82350-72.515+180)/360*524288,(1-Math.asinh(Math.tan(lat))/Math.PI)/2*524288]
 }
 const [u,v]=tile(left,north),S=360*82350/524288,T=1/(tile(left,north+1)[1]-v)
 if(!fs.existsSync('.cache/mass-ortho.json'))
   execFileSync('curl',['-fsSL','--max-time','40','https://www.arcgis.com/sharing/rest/content/items/a3bbd504c80746ac9aedc7b5ca4e0d00?f=json','-o','.cache/mass-ortho.json'])
 const url=JSON.parse(fs.readFileSync('.cache/mass-ortho.json')).url
 if(!url.startsWith('https://tiles.arcgis.com/'))throw Error('Review MassGIS aerial service')
 for(let i=Math.floor(u);i<u+extent/S;i++)for(let j=Math.floor(v);j<v+extent/T;j++){
   const path='.cache/road-survey/'+i+'-'+j+'.jpg'
   if(!fs.existsSync(path))execFileSync('curl',['-fsSL','--max-time','24','--retry','2',url+'/tile/19/'+j+'/'+i,'-o',path])
   ctx.drawImage(await loadImage(path),(i-u)*S,(j-v)*T,S+.04,T+.04)
 }
 const ink='#122427',paper='#fcf9ed',light='#c0d4c8',gold='#ffc870',blue='#5ae3fa',green='#99f49a',pink='#fd8b88'
 const label=(x,y,text,size=20,c=paper,bold=false)=>{
   g.fillStyle=c;g.font=(bold?'bold ':'')+size+'px Arial';g.fillText(text,x,y)
 }
 g.fillStyle=ink;g.fillRect(0,0,W,H)
 label(margin,66,title,48,paper,true)
 label(W-343,65,'AMHERST     /     '+section,22,gold,true)
 label(margin,124,'Spring 2025     ·     MassGIS aerial',25,light,true)
 const east=margin+size+gap
 label(east,124,market?'Mac game     ·     Curbs and signal posts':district?'Mac game     ·     Footprints and streets':'Mac game     ·     Street surfaces and roof',25,light,true)
 for(const x of [margin,east]){
   g.drawImage(aerial,x,150)
   g.fillStyle=ink;g.fillRect(x+16,166,163+10*scale,48)
   label(x+30,198,'↑ N',23,paper,true)
   g.fillStyle=paper;g.fillRect(x+90,188,scale*10,4);label(x+107+10*scale,197,'10 m',21)
 }
 g.fillStyle='#10222566';g.fillRect(east,150,size,size)
 g.save();g.translate(east,150);g.scale(scale,scale);g.translate(-left,-north)
 g.beginPath();g.rect(left,north,extent,extent);g.clip()
 function shade(tris,color){
    g.beginPath()
    for(let tri of tris){
      let [a,b,c]=tri
      if((c[0]-a[0])*(b[1]-a[1])<(b[0]-a[0])*(c[1]-a[1]))[b,c]=[c,b]
      g.moveTo(...a.slice(0,2));g.lineTo(...b.slice(0,2));g.lineTo(...c.slice(0,2));g.closePath()
    }
    g.fillStyle=color;g.fill()
 }
 shade([...materials.get(-6),...materials.get(-19)],paper+'c9')
 shade([...materials.get(-17),...materials.get(-18)],gold+'b9')
 if(market){
   shade(market.bands,gold+'ee')
   for(const [x,z]of market.mast){
     g.beginPath();g.arc(x,z,.61,0,Math.PI*2);g.fillStyle=pink;g.fill()
     g.lineWidth=.132;g.strokeStyle=ink;g.stroke()
   }
 }else shade(materials.get(district?-20:-16),pink+'c9')
 shade(white,blue)
 g.lineWidth=.36
 for(const b of buildings){
    g.beginPath()
    for(let k=0;k<b[5].length;k+=2)g.lineTo(b[5][k],b[5][k+1])
    g.closePath();g.strokeStyle='#fff8ef'
    if(district){g.fillStyle=pink+'66';g.fill()}
    g.stroke()
 }
 if(district){
    g.lineWidth=.49;g.strokeStyle=gold
    for(const [a,b,c]of materials.get(-20)){
       g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.lineTo(c[0],c[1]);g.stroke()
    }
 }
 for(const [,x,,z]of trees){
   g.beginPath();g.arc(x,z,.82,0,Math.PI*2);g.fillStyle=green;g.fill();g.strokeStyle=ink;g.stroke()
 }
 for(const [,x,,z,t]of cars){
   g.save();g.translate(x,z);g.rotate(t);g.fillStyle='#10222599';g.fillRect(-.92,-2.25,1.84,4.5);g.strokeStyle=blue;g.strokeRect(-.92,-2.25,1.84,4.5);g.restore()
 }
 g.restore()
 if(market){
   fs.writeFileSync(dir+'market.png',aerial.toBuffer('image/png'))
   const top=createCanvas(size,size)
   top.getContext('2d').drawImage(out,east,150,size,size,0,0,size,size)
   fs.writeFileSync(dir+'market-paint.png',top.toBuffer('image/png'))
 }
 const y=H-91
 for(const [x,color,key]of [[margin,paper,'Sidewalks & steps'],[383,gold,market?'Crossings & pavers':district?'Signs & pavers':'Walks & plaza'],[702,green,market||district?'Tree wells':'Mature trees'],[1010,pink,market?'Signal posts':district?'New facades':'Clay roof tiles'],[1340,blue,district?'Parked cars':'White paint & parked cars']]){
    g.fillStyle=color;g.fillRect(x,y-18,24,22);label(x+36,y,key,24,paper,true)
 }
 label(margin,H-37,'© MassGIS, Commonwealth of Massachusetts     /     © OpenStreetMap contributors     /     USGS 3DEP     •     Placement estimates include canopy centres and parking bays.',20,light)
 fs.writeFileSync(dir+file+'.png',out.toBuffer('image/png'))
}
