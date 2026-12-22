// Local analysis, orthos never enter game data. Street-facing image axes
// match the wall generators including the sign on their local Z coordinate.
import {readFileSync as read,writeFileSync as write,existsSync as exists} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createCanvas,loadImage} from '@napi-rs/canvas'
const url=JSON.parse(read('.cache/mass-ortho.json')).url
const cases=JSON.parse(read('.cache/maple/evidence.json'))
const proj=(x,z)=>[(x/82350-72.515+180)/360*524288,(1-Math.asinh(Math.tan((42.39-z/111090)*Math.PI/180))/Math.PI)/2*524288]
const out='output/maple-study/'
const k=20,w=k*38,h=k*32
const c=createCanvas(w*2,h*cases.length),g=c.getContext('2d')
const border=(shape,stroke,width=2)=>{
 g.beginPath();for(const [u,v]of shape)g.lineTo(u*k,v*k)
 g.closePath();g.lineWidth=width;g.strokeStyle=stroke;g.stroke()
}
for(const [index,q]of cases.entries()){
 const {x,z,yaw,parts}=q.site,[u,v]=proj(x,z),sx=k*360*82350/524288,sy=k/(proj(x,z+1)[1]-v)
 const top=index*h
 g.fillStyle='#243238';g.fillRect(0,top,w*2,h)
 for(let j=0;j<2;j++){
   g.save();g.beginPath();g.rect(j*w,top,w,h);g.clip()
   g.translate(j*w+w/2,top+h/2)
   if(j===0){
     g.save();g.rotate(-yaw)
     for(let a=Math.floor(u-540/sx);a<=Math.floor(u+540/sx);a++)
     for(let b=Math.floor(v-540/sy);b<=Math.floor(v+540/sy);b++){
       const file='.cache/road-survey/'+a+'-'+b+'.jpg'
       if(!exists(file)&&process.argv.includes('--fetch')){
         if(!url.startsWith('https://tiles.arcgis.com/'))throw Error('Provider')
         execFileSync('curl',['-fsSL','--max-time','23',url+'/tile/19/'+b+'/'+a,'-o',file])
       }
       g.drawImage(await loadImage(file),(a-u)*sx,(b-v)*sy,sx+.28,sy+.28)
     }
     g.restore()
   }else{
     for(const [a,b,y,type]of q.points){
       g.fillStyle=type===2?'#ae7f63':y>12?'#627e53':y<1.6?'#867557':'hsl('+Math.max(0,240-21*y)+',70%,67%)'
       g.fillRect(k*a-2.4,k*b-2.4,5,5)
     }
     for(let a=-18;a<19;a++){
        g.strokeStyle=a%5?'#ffffff17':'#ffffff4d'
        g.lineWidth=1;g.beginPath();g.moveTo(k*a,-h/2);g.lineTo(k*a,h/2);g.moveTo(-w/2,k*a);g.lineTo(w/2,k*a);g.stroke()
        g.fillStyle='white';g.font='14px Arial'
        if(a%5===0){g.fillText(a,a*k-7,13*k);g.fillText(a,-18.7*k,a*k+4)}
     }
   }
   if(!process.argv.includes('--bare')){
     border(q.wall,'#ffb846',3)
     border(q.drive,'#edebdf',2);border(q.walk,'#dddacf',1.5)
     for(let [l,t,r,b]of parts)border([[l,t],[r,t],[r,b],[l,b]],'#25fbe4')
   }
   g.fillStyle='#142932cc';g.fillRect(-w/2,-h/2,w,38)
   g.fillStyle='white';g.font='bold 18px Arial'
   g.fillText(j===0?q.site.road+'   /   '+q.ref+'    •    MassGIS 2025':'USGS 2015    /    Amber = town walls     •     Cyan = Cedar',-w/2+17,-h/2+25)
   g.restore()
 }
}
write(out+(process.argv.includes('--bare')?'plain':'historical')+'.jpg',c.toBuffer('image/jpeg',94))
