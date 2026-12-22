import {ortho} from './metric-aerial.mjs'
import {createCanvas} from '@napi-rs/canvas'
import {writeFileSync as write,mkdirSync} from 'node:fs'
import {sites} from './wayside-data.mjs'
import {readWayside} from './read-wayside.mjs'
const {spans}=readWayside()
const folder='output/wayside-study/'
mkdirSync(folder,{recursive:true})
const cases=[['pleasant',15607],['strong',9009],['puffer',6090],['sunderland',5566],['montague',5817],
 ['henry',5941],['puffton',4899],['university',12342],['lincoln',12923],['main',15048],['belchertown',14044],['rolling',5296]]
const n=398,w=78,s=n/w,canvas=createCanvas(n*3+60,(n+51)*4+130),g=canvas.getContext('2d')
g.fillStyle='#faf9f2';g.fillRect(0,0,canvas.width,canvas.height)
const label=(msg,x,y,sz)=>{g.fillStyle='#193531';g.font='bold '+sz+'px Arial';g.fillText(msg,x,y)}
label('Amherst    /    Roadside lights and timber poles',16,40,29)
label('2009 positions on the 2025 aerial    •    North up, 78 m    •    Blue = pole    •    Gold = light    •    Lines are estimates',17,74,18)
const rows=[]
for(const [i,[key,id]] of cases.entries()){
 const [,kind,x,z,a,name]=sites.get(id)
 const x0=15+i%3*(n+15),z0=122+Math.floor(i/3)*(n+51)
 const tile=await ortho(x-w/2,z-w/2,w,n)
 g.drawImage(tile,x0,z0)
 label(name+'     /     '+id,x0,z0-10,21)
 g.save();g.translate(x0+n/2,z0+n/2);g.beginPath();g.rect(-n/2,-n/2,n,n);g.clip()
 for(const [a,b] of spans){
    const l=sites.get(a),r=sites.get(b)
    if(Math.abs(l[2]-x)>100||Math.abs(l[3]-z)>100)continue
    g.beginPath();g.moveTo((l[2]-x)*s,(l[3]-z)*s);g.lineTo((r[2]-x)*s,(r[3]-z)*s)
    g.strokeStyle='#95e6fd';g.lineWidth=1.6;g.stroke()
 }
 for(const [,type,u,v] of sites.values()){
   if(Math.abs(u-x)>40||Math.abs(v-z)>40)continue
   g.beginPath();g.arc((u-x)*s,(v-z)*s,7.1,0,2*Math.PI)
   g.lineWidth=4.3;g.strokeStyle='#14242b';g.stroke()
   g.lineWidth=2.6;g.strokeStyle=type==='POLE'?'#69dfff':'#ffce48';g.stroke()
 }
 g.restore()
 const dx=Math.cos(a),dz=Math.sin(a)
 const view=(t,h,r,aim,label,span,fov)=>{
    const v=[x+dx*r-dz*t,z+dz*r+dx*t,x+dx*aim-dz*span,z+dz*aim+dx*span]
    rows.push([key+label,...v.map(r=>r.toFixed(3)),h,fov,label==='lamp'?7.74:1.99])
 }
 view(-23,2.28,6.6,4.12,'',14.3,56)
 view(19,2.54,6,4,'return',-19.1,56)
 if(kind!=='POLE')view(-5,3.7,8,1.09,'lamp',0,49)
}
label('Reference    /    MassGIS, spring 2025 • Town of Amherst, University of Massachusetts Amherst and Infotech, 2009',14,canvas.height-18,16)
write(folder+'alignment.jpg',canvas.toBuffer('image/jpeg',95))
write('scripts/wayside-views.csv',rows.map(a=>a.join(',')).join('\n')+'\n')
