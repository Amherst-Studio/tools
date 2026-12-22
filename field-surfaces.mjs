// Artwork in metres, oriented with the old long straight. No aerial pixels in
// the player. Mipmapped, worn paint avoids a forest of coplanar line decals.
import {createCanvas,GlobalFonts} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
import {random} from '../src/geo.js'
const pi=Math.PI,root='Unity/Assets/Resources/'
GlobalFonts.registerFromPath('node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff','Field')
export const oval={half:46.74,inside:33.68,lane:1.125}
const chalk='#edece2',secondary='#d3c295',line='#e4e6d5'
function canvas(file,W,H,w,h,ox=w/2,oz=h/2){
 const rnd=random(1798+W+H+file.length)
 const out=createCanvas(W,H),c=out.getContext('2d')
 c.scale(W/w,H/h);c.translate(ox,oz)
 const fill=(color,x,y,s,t)=>{c.fillStyle=color;c.fillRect(x,y,s,t)}
 const stroke=(color,width)=>{c.strokeStyle=color;c.lineWidth=width;c.stroke()}
 function path(color,width,...ps){
  c.beginPath();c.moveTo(...ps[0]);for(let i=1;i<ps.length;i++)c.lineTo(...ps[i])
  stroke(color,width)
 }
 function arc(color,width,x,y,r,a=0,b=2*pi){
  c.beginPath();c.arc(x,y,r,a,b);stroke(color,width)
 }
 function box(color,width,x,y,x1,y1){
  c.beginPath();c.rect(x,y,x1-x,y1-y);stroke(color,width)
 }
 function stain(x,y,s,t,tint){
  c.save();c.translate(x,y);c.scale(s,t)
  const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,tint);g.addColorStop(1,tint.slice(0,7)+'00')
  fill(g,-1,-1,2,2);c.restore()
 }
 function lawn(){
  fill('#6b803f',-ox,-oz,w,h)
  for(let x=-ox;x<w-ox;x+=9)fill('#2b43101c',x,-oz,4.5,h)
  for(let y=-oz;y<h-oz;y+=5.2)fill('#aec4750c',-ox,y,w,2.6)
  for(let i=0;i<w*h*.22;i++){
   let x=rnd()*w-ox,y=rnd()*h-oz,r=.42+rnd()**3*6.8
   stain(x,y,r,r*.82,i%4===0?'#bc995d3d':i%2?'#24371d37':'#cbcd7230')
  }
 }
 function crack(x,y,a,n){
  const p=[[x,y]]
  for(let j=0;j<n;j++){x+=Math.cos(a)*.18+rnd()*.15-.075;y+=Math.sin(a)*.2+rnd()*.14-.07;p.push([x,y])}
  path('#32262168',.034,...p)
 }
 function save(grit=1){
  const bmp=c.getImageData(0,0,W,H),data=bmp.data
  // Grain, cracks, tiny skids, worn paint edges and uneven binder.
  const scale=[4,14,43,145].map(size=>{
   let a=Math.ceil(W/size)+1,b=Math.ceil(H/size)+1,noise=Float32Array.from({length:a*b},()=>rnd()-.5)
   return (x,y)=>{
    let u=x/size,v=y/size,p=(u|0)+(v|0)*a;u%=1;v%=1
    return (noise[p]*(1-u)+noise[p+1]*u)*(1-v)+(noise[p+a]*(1-u)+noise[p+a+1]*u)*v
   }
  })
  for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i+=4){
   const fleck=rnd(),v=(rnd()-.5)*23+scale[0](x,y)*14+scale[1](x,y)*11+scale[2](x,y)*9+scale[3](x,y)*13
   let n=v*grit+(fleck>.994?22:fleck<.009?-21:0)
   if(data[i]>180&&data[i+1]>180)n-=Math.max(0,Math.abs(v)-9)*2.25
   data[i]+=n;data[i+1]+=n;data[i+2]+=n
  }
  c.putImageData(bmp,0,0)
  writeFileSync(root+file+'.jpg',out.toBuffer('image/jpeg',97))
 }
 return {c,rnd,fill,stroke,path,box,arc,stain,lawn,crack,save}
}
function track(){
 const {c,rnd,fill,stroke,path,box,arc,stain,lawn,crack,save}=canvas('Cinder',4096,2048,182,90)
 const {half:L,inside:R,lane}=oval
 function loop(color,w,r){
   c.beginPath();c.arc(L,0,r,-pi/2,pi/2);c.arc(-L,0,r,pi/2,pi*1.5);c.closePath();stroke(color,w)
 }
 lawn()
 // The home straight runs past the tangent on the east, the back
 // straight past both tangencies. Narrow paved aprons inside each bend.
 const lanes=6*lane
 fill('#98514b',59,-15,18,30)
 for(let i=0;i<6;i++){
   const color=['#90483d','#994f42','#9c5246','#9f5447','#9b5244','#995345'][i]
   loop(color,lane+.06,R+lane*(i+.5))
   fill(color,-80.9,-R-lane*(i+1),161.8,lane+.025)
   fill(color,L-.14,R+lane*i,34.55,lane+.025)
   loop('#481e1b16',.44,R+lane*(i+.48))
 }
 for(let j=0;j<2;j++){
  c.save();c.rotate(pi*j)
  for(let k=0;k<78;k++){
    let x=rnd()*103-51
    stain(x,R+lanes*rnd(),1.4+rnd()*4,.24+rnd(),k%2?'#53282724':'#d6a87b20')
  }
  for(let k=0;k<26;k++)crack(rnd()*93-47,R+lanes*rnd(),rnd()*pi,4+rnd()*11)
  for(let k of [-46.74,-33,22,46.74]){
   for(let i=0;i<6;i++){
     let y=R+(i+.5)*lane
     fill('#d9b954bd',k,y-.09,.32,.18)
     fill('#77b5b1db',k-2.71,y-.065,.31,.13)
   }
  }
  // Lacrosse creases, restraining lines and multi-use end zones.
  c.globalAlpha=.84
  path(line,.122,[-50,-30.4],[50,-30.4],[50,30.4])
  path(chalk,.122,[18.29,-30.4],[18.29,30.4])
  path(line,.098,[9.15,-30.4],[9.15,30.4])
  path(line,.105,[18.29,-17.9],[50,-17.9])
  path(line,.105,[18.29,17.9],[50,17.9])
  arc(chalk,.12,36.58,0,2.74)
  arc(secondary,.124,36.58,0,8,pi*.68,pi*1.32)
  arc(secondary,.124,36.58,0,12,pi*.5,pi*1.5)
  path(secondary,.118,[36.58,12],[36.58,-12])
  for(let i=-2;i<=2;i++){
    let a=pi+i*.303
    path(line,.1,[36.58+7.83*Math.cos(a),7.83*Math.sin(a)],[36.58+8.37*Math.cos(a),8.37*Math.sin(a)])
  }
  stain(36.58,0,4.42,2.36,'#c39f62c9')
  for(let i=0;i<25;i++)stain(36.58+rnd()*4-2,rnd()*3-1.5,.46,.31,'#a3884f7c')
  c.restore()
 }
 arc(chalk,.115,0,0,9.15)
 path('#eee9dbcc',.118,[0,-30.4],[0,30.4])
 for(let i=0;i<=6;i++){
  let y=R+lane*i
  let paint=i===0||i===6?'#f0dfc9':'#e1cec0'
  loop(paint,i===0||i===6?.096:.074,y)
  path(paint,.076,[-80.9,-y],[-L,-y])
  path(paint,.076,[L,y],[81.1,y])
 }
 const finish=46.74
 for(const x of [finish,finish-.15,-53.26,-63.26])path(chalk,.1,[x,-R],[x,-R-lanes])
 path(chalk,.1,[L,R],[L,R+lanes])
 for(let i=0;i<6;i++){
   let r=R+lane*i
   const a=-pi/2+2*pi*lane*i/(r+.2)
   path(chalk,.094,[L+Math.cos(a)*r,Math.sin(a)*r],[L+Math.cos(a)*(r+lane),Math.sin(a)*(r+lane)])
   for(let sign of [-1,1]){
    c.save();c.translate(sign*(L-1.23),-sign*(r+lane/2));c.rotate(pi*.5*sign)
    c.fillStyle=chalk;c.font='bold 1.37px Field';c.textAlign='center';c.textBaseline='middle';c.fillText(String(i+1),0,0,.9);c.restore()
    c.save();c.translate(-sign*(L+6.1),sign*(r+lane/2));c.rotate(-pi*.5*sign)
    c.fillStyle=chalk;c.font='bold 1.36px Field';c.textAlign='center';c.textBaseline='middle';c.fillText(String(i+1),0,0,.9);c.restore()
   }
 }
 save(1)
}
function courts(){
 const {c,rnd,fill,path,box,stain,crack,save}=canvas('CourtPair',2048,2048,33.4,36.55)
 fill('#527663',-17,-19,34,38)
 for(let x of [-7.27,7.27]){
  c.save();c.translate(x,0)
  fill('#395f73',-5.485,-11.885,10.97,23.77)
  for(let i=0;i<100;i++)stain(rnd()*14-7,rnd()*32-16,1+rnd()*2,.64+rnd(),i%2?'#c8d3c91b':'#13252d1d')
  for(let i of [-1,1]){
   stain(0,11.72*i,4.23,1.9,'#cab29a42')
   path(chalk,.087,[-5.485,11.84*i],[5.485,11.84*i])
   path(chalk,.05,[-4.115,6.38*i],[4.115,6.38*i])
   path(chalk,.05,[0,11.76*i],[0,11.62*i])
   for(let side of [5.46,4.09])path(chalk,.05,[side*i,-11.875],[side*i,11.875])
   stain(6.4*i,0,.52,.44,'#132127ae')
  }
  path(chalk,.05,[0,-6.4],[0,6.4])
  for(let i=0;i<19;i++)crack(rnd()*14-7,rnd()*30-15,rnd()*pi,2+rnd()*14)
  c.restore()
 }
 for(let i of [-1,1])for(let j=0;j<5;j++){
   box('#1b2f2855',.09,-16.65+j*.07,-18.21+j*.07,16.65-j*.07,18.21-j*.07)
 }
 save(.65)
}
function diamond(small){
 const {c,fill,arc,box,path,stain,lawn,save,rnd}=canvas(small?'Softball':'Infield',2048,2048,60,60,30,52)
 const m=small?13.1:18.44,s=small?12.93:19.4,D=small?16.3:29.1
 lawn()
 c.fillStyle=small?'#bc906c':'#bb8d64'
 c.beginPath();c.moveTo(0,0)
 const f=(2*m+Math.sqrt(8*D*D-4*m*m))/4
 const a=Math.atan2(m-f,f)
 c.arc(0,-m,D,a,-pi-a,true);c.closePath();c.fill()
 c.beginPath();c.arc(0,0,small?2.8:3.95,0,pi*2);c.fill()
 c.save();c.clip()
 for(let i=0;i<160;i++)stain(rnd()*8-4,rnd()*8-4,.72,.27,'#522f244a')
 c.restore()
 for(let i=0;i<1600;i++){
   const a=rnd()*pi+pi,d=D*(.78+rnd()*.211)
   let x=d*Math.cos(a),y=d*Math.sin(a)-m
   if(Math.abs(x)<-y)stain(x,y,.23+rnd(),.23+rnd(),i%2?'#492c2027':'#fed9ac38')
 }
 for(let i=0;i<26;i++)arc('#674d3226',.04,0,-m,D-i*.157,-pi+.42,-.42)
 if(!small){
   c.save();c.translate(0,-s);c.rotate(pi/4)
   fill('#61773c',-12.35,-12.35,24.7,24.7)
   for(let i=0;i<177;i++)stain(rnd()*22-11,rnd()*22-11,2,1.66,i%2?'#3d63231e':'#d1bb6233')
   c.restore()
   c.fillStyle='#bd926a';c.beginPath();c.arc(0,-m,2.77,0,pi*2);c.fill()
 }
 else arc(chalk,.093,0,-m,2.44)
 for(let i of [-1,1]){
   path(chalk,.112,[0,0],[i*30,-30])
   box(line,.081,i*.29,-1.08,i*1.51,.8)
   stain(i*.72,-.18,.74,.68,'#854d2ca4')
   stain(i*s,-s,1.63,1.4,'#70412770')
 }
 stain(0,-m,1.9,1.56,'#8a4a2e9c')
 stain(0,-2*s,1.32,.9,'#90593667')
 save(1.15)
}
export function bakePlayingSurfaces(){track();courts();diamond(false);diamond(true)}
