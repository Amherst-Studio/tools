// Inspection only. The game contains no orthophotos.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import records from '../src/transit.json' with {type:'json'}
const url=JSON.parse(readFileSync('.cache/mass-ortho.json')).url
const proj=(x,z)=>[(x/82350-72.515+180)/360*524288,(1-Math.asinh(Math.tan((42.39-z/111090)*Math.PI/180))/Math.PI)/2*524288]
const tiles=new Map()
const select=records.stops.filter(s=>s.shelter==='yes'||[85,88].includes(+s.stop))
const root='output/arcade-study/'
mkdirSync(root,{recursive:true})
for(let group=0;group<3;group++){
 const scale=7,w=294,n=4,h=330
 const c=createCanvas(w*n,2*h+27),g=c.getContext('2d')
 g.fillStyle='#102020';g.fillRect(0,0,c.width,c.height)
 for(let [i,r]of select.slice(group*8,group*8+8).entries()){
  const a=Math.round(r.x),b=Math.round(r.z),[u,v]=proj(a,b),p=scale*360*82350/524288,q=scale/(proj(a,b+1)[1]-v)
  g.save();g.translate(w*(i%n)+w/2,h*Math.floor(i/n)+w/2)
  const label=(s,x,y,size=13)=>{g.fillStyle='#ebf6fc';g.font='bold '+size+'px Arial';g.fillText(s,x,y)}
  label(r.stop+'   '+r.name,-w/2+6,w/2+16,14);label(a+', '+b+'    /    5 m ticks',-w/2+6,w/2+31)
  g.beginPath();g.rect(-w/2,-w/2,w-2,w);g.clip()
  for(let X=Math.floor(u-21*scale/p);X<=Math.floor(u+21*scale/p);X++)
   for(let Y=Math.floor(v-21*scale/q);Y<=Math.floor(v+21*scale/q);Y++){
    let f='.cache/road-survey/'+X+'-'+Y+'.jpg'
    if(!existsSync(f)&&process.argv.includes('--fetch')){
       if(!url.startsWith('https://tiles.arcgis.com/'))throw Error('Unexpected provider')
       execFileSync('curl',['-fsSL','--max-time','20','--retry','2',url+'/tile/19/'+Y+'/'+X,'-o',f])
    }
    if(!existsSync(f))continue
    if(!tiles.has(f))tiles.set(f,await loadImage(f))
    g.drawImage(tiles.get(f),(X-u)*p,(Y-v)*q,p+.4,q+.4)
   }
  g.fillStyle='#ffda38'
  for(let j=-20;j<=20;j+=5)for(let k=-20;k<=20;k+=5)g.fillRect(j*scale-1,k*scale-1,2,2)
  g.strokeStyle='#4cfcfa';g.lineWidth=1.8;g.beginPath();g.arc((r.x-a)*scale,(r.z-b)*scale,5,0,2*Math.PI);g.stroke()
  g.restore()
 }
 g.fillStyle='#d0ede9';g.font='14px Arial';g.fillText('© MassGIS, Commonwealth of Massachusetts, 2025 aerial imagery     /     Cyan rings © OpenStreetMap contributors  •  ODbL',7,2*h+18)
 writeFileSync(root+'stops-'+group+'.jpg',c.toBuffer('image/jpeg',95))
}
