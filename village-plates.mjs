// Side by side registration sheets, for offline review only.
import fs from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {homeAt} from './house-sites.mjs'
import map from './map-native.mjs'
import {width} from './widths.mjs'
const out='output/entries-study/'
const rows=JSON.parse(fs.readFileSync(out+'player.json'))
const pixel=(x,z)=>[(x/82350+107.485)/360*2**27,(1-Math.asinh(Math.tan((42.39-z/111090)*Math.PI/180))/Math.PI)*2**26]
const roads=map.roads.filter(r=>r[1]>=0)
const w=600,s=9.36
for(let h of homeAt.values())if(h.village!==undefined){
 const c=createCanvas(1320,872),g=c.getContext('2d'),id=h.village
 const row=rows[id]
 function label(t,x,y,size=20,color='#f7f1dc'){
   g.fillStyle=color;g.font=size+'px Arial';g.fillText(t,x,y)
 }
 g.fillStyle='#102526';g.fillRect(0,0,1320,872)
 label('AMHERST     /     STREET ATLAS        •        '+String(id+1).padStart(2,'0')+'  OF  12',42,39,16,'#a5c4ba')
 label(h.name,40,90,40)
 label(h.road+'    /    '+h.record,689,83,22)
 const {x,z}=h
 const [cx,cy]=pixel(x,z),dx=pixel(x+1,z)[0]-cx,dy=pixel(x,z+1)[1]-cy
 for(let side=0;side<2;side++){
   g.save()
   g.translate(40+side*640,110);g.beginPath();g.rect(0,0,w,w);g.clip()
   for(let a=Math.floor((cx-w*.5*dx/s)/256);a<=(cx+w*.5*dx/s)/256;a++)
   for(let b=Math.floor((cy-w*.5*dy/s)/256);b<=(cy+w*.5*dy/s)/256;b++){
     const path='.cache/road-survey/'+a+'-'+b+'.jpg'
     g.drawImage(await loadImage(path),w*.5+(a*256-cx)*s/dx,w*.5+(b*256-cy)*s/dy,256*s/dx+.4,256*s/dy+.4)
   }
   if(side){
     g.fillStyle='#011c21aa';g.fillRect(0,0,w,w)
     g.save();g.translate(w/2,w/2);g.scale(s,s);g.translate(-x,-z)
     function shape(p,fill,stroke,sw=.17,closed=true){
       g.beginPath();g.moveTo(...p[0]);for(let pt of p.slice(1))g.lineTo(...pt)
       if(closed)g.closePath()
       if(fill){g.fillStyle=fill;g.fill()}
       if(stroke){g.lineWidth=sw;g.strokeStyle=stroke;g.stroke()}
     }
     const [name,t,p]=roads[h.way]
     const w0=width(t,name,p)
     const widths=Array.isArray(w0)?w0:Array(p.length/2).fill(w0)
     for(let k=2;k<p.length;k+=2){
       let x=p[k-2],z=p[k-1],u=p[k]-x,v=p[k+1]-z,d=Math.hypot(u,v)*2
       const edge=(j,s)=>[p[j]-s*v*widths[j/2]/d,p[j+1]+s*u*widths[j/2]/d]
       shape([edge(k-2,1),edge(k,1),edge(k,-1),edge(k-2,-1)],'#49c3d693')
       shape([[x,z],[x+u,z+v]],null,'#c2faff',.092,false)
     }
     for(let [l,t,r,b,axis,q]of h.parts){
       shape([[l,t],[r,t],[r,b],[l,b]].map(p=>h.world(...p)),'#ffce6859','#ffd17b',.225)
       shape((axis?[[q,t],[q,b]]:[[l,q],[r,q]]).map(p=>h.world(...p)),null,'#fff5af',.161,false)
     }
     if(h.outline){g.setLineDash([.43,.24]);shape(h.outline.map(p=>h.world(...p)),null,'#ffffff',.145)}
     g.restore()
   }
   g.fillStyle='#102526e6';g.fillRect(15,15,side?333:254,41)
   label(side?'Roof plan and service approach':'MassGIS   ·   Spring 2025',28,42,19)
   g.fillStyle='#102526eb';g.fillRect(15,w-60,207,42)
   label('10 m',28,w-33,17);g.fillStyle='#fff';g.fillRect(78,w-42,10*s,4);label('N ↑',177,w-33,16)
   g.restore()
 }
 label('Gold shows the model. Blue shows the access lane.'+(h.outline?' Dashes trace the 2009 record.':' No matching 2009 outline.'),40,750,20)
 label('Smallest sampled clearance   '+row.gap.toFixed(2)+' m',40,790,21,'#98dccc')
 label(h.fit[0][1]===null?'Estimated height   /   No usable lidar returns':'First roof   /   Median vertical difference   '+(h.fit[0][1]*100).toFixed(1)+' cm',680,790,20,'#98dccc')
 label('MassGIS  ·  USGS 3DEP  ·  © OpenStreetMap contributors, ODbL  ·  Town of Amherst, UMass Amherst & Infotech Enterprises Ltd., adapted under CC BY 4.0',40,842,16,'#b5c7bf')
 fs.writeFileSync(out+'plan-'+id+'.jpg',c.toBuffer('image/jpeg',92))
}
