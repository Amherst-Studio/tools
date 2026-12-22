// Original detail stamps, in a 4 by 4 atlas. The large cracks are drawn
// as tapering fracture trees. The pixel grid never sets the bend spacing.
import {createCanvas} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
import {random,clamp} from '../src/geo.js'
const W=2048,N=W/4,atlas=createCanvas(W,W),dest=atlas.getContext('2d')
const tau=Math.PI*2,r=random(89742)
const chip=(n=1)=>n*(2*r()-1)
const grey=(v,t=0)=>'rgb('+[v+t,v,v-t].map(x=>Math.round(clamp(x,0,255))).join(',')+')'
for(let id=0;id<16;id++){
 const tile=createCanvas(N,N),g=tile.getContext('2d')
 g.lineJoin='round';g.lineCap='round'
 function line(pts,w,c,loop=false){
   g.beginPath()
   for(let p of pts)g.lineTo(...p)
   if(loop)g.closePath()
   if(w){g.lineWidth=w;g.strokeStyle=c;g.stroke()}
   else{g.fillStyle=c;g.fill()}
 }
 function ring(x,y,R,c,w=0){
    g.beginPath();g.arc(x,y,R,0,tau)
    if(w){g.lineWidth=w;g.strokeStyle=c;g.stroke()}
    else{g.fillStyle=c;g.fill()}
 }
 function jag(a,b,z,rough){
    if(!z)return [a,b]
    const x=b[0]-a[0],y=b[1]-a[1],f=.5+chip(.137),v=chip(rough)
    const m=[a[0]+x*f-y*v,a[1]+y*f+x*v]
    return jag(a,m,z-1,rough*.94).slice(0,-1).concat(jag(m,b,z-1,rough*.94))
 }
 function polygon(poly,n,v){
    return poly.flatMap((p,k)=>jag(p,poly[(k+1)%poly.length],n,v).slice(0,-1))
 }
 function fissure(a,b,wide,n,branch=0){
    // Elongated strips are stretched along X in world space.
    const dx=b[0]-a[0],dy=b[1]-a[1]
    const pts=jag(a,b,n,branch?.27:.155).map(([x,y])=>[x,clamp(y,14,498)])
    if(branch<2){
       for(let k=1;k<pts.length-1;k++){
          if(r()>(branch===0?.046:.096))continue
          const p=pts[k],hand=r()<.5?-1:1
          const q=[clamp(p[0]+dx*chip(.17)+hand*dy*.23,24,488),clamp(p[1]+dy*chip(.13)-hand*dx*(.08+r()*.24),22,490)]
          fissure(p,q,wide*.45,n-2,branch+1)
       }
    }
    for(let i=1;i<pts.length;i++){
       const len=i/pts.length,scale=wide*(.82+.42*r())*Math.min(1,(1-len)*8+.16,branch?1:len*8)
       const pair=[pts[i-1],pts[i]]
       line(pair,scale*1.74,grey(69+r()*9,-1))
       line(pair,scale,grey(34+r()*14,1))
       line(pair,scale*.28,'#18191d')
    }
 }
 if(id<4){
    const shape=[
     [[27,31],[483,31],[482,477],[27,480]],
     [[65,75],[257,75],[264,40],[461,42],[488,439],[47,466]],
     [[23,43],[475,39],[481,473],[27,480]],
     [[67,49],[366,29],[459,108],[486,296],[398,468],[129,447],[31,382],[48,237]]
    ][id]
    const outer=polygon(shape,6,id===3?.073:.017)
    line(outer,13,'#545357',true)
    line(outer,7,'#333334',true)
    line(outer,0,grey([66,79,86,70][id],-3))
    g.save();g.clip()
    for(let j=0;j<120;j++){
       const x=r()*512,y=r()*512,b=8+r()*159
       const dark=r()<.5?'0,0,0':'255,255,255'
       const grad=g.createRadialGradient(x,y,1,x,y,b)
       grad.addColorStop(0,'rgba('+dark+',.057)');grad.addColorStop(1,'rgba('+dark+',0)')
       g.fillStyle=grad;g.fillRect(x-b,y-b,2*b,2*b)
    }
    for(let j=0;j<3200;j++){
       const p=outer[Math.floor(r()*outer.length)]
       ring(p[0]+chip(8),p[1]+chip(8),1+r()*1.8,grey(47+r()*39))
    }
    if(id===2)fissure([23,251],[320,284],4,6)
    g.restore()
 }else if(id<8){
    fissure([23,190+chip(57)],[492,298+chip(64)],[5.8,4.1,3.3,7.3][id-4],7)
 }else if(id<12){
    const center=[258+chip(34),253+chip(54)]
    for(let k=0;k<5;k++){
       const a=k*tau/5+chip(.31)
       fissure(center,[255+(165+r()*67)*Math.cos(a),255+(133+r()*86)*Math.sin(a)],3.3+3*r(),6)
    }
    if(id!==9)for(let k=0;k<5;k++){
       const a=k*tau/5+chip(.13)
       line(jag([253+116*Math.cos(a),256+147*Math.sin(a)],[253+116*Math.cos(a+1.34),256+147*Math.sin(a+1.34)],5,.19),2,'#3b3836')
    }
 }else if(id<14){
    // Cast cover with a broken repair collar, concentric seat, machined
    // lip, traction lugs, recessed lifting holes and a stamped center.
    const circ=Array.from({length:29},(_,i)=>[256+(221+chip(13))*Math.cos(i*tau/29),256+(218+chip(11))*Math.sin(i*tau/29)])
    const apron=polygon(circ,3,.26)
    line(apron,6,'#3e3c3c',true);line(apron,0,id===12?'#555357':'#474543')
    for(let j=0;j<14;j++){
       let a=r()*tau,x=Math.cos(a),y=Math.sin(a)
       line(jag([256+x*105,256+y*105],[256+x*218,256+y*218],4,.17),2+3*r(),'#333335')
    }
    for(let [rad,c]of [[153,'#24211f'],[146,'#6d6254'],[141,'#4b443c'],[129,'#9d8974'],[127,'#151513'],[118,'#887767'],[114,'#373430']])ring(256,256,rad,c)
    g.save();g.translate(256,256);g.rotate(.73)
    for(let a=-6;a<=6;a++)for(let b=-6;b<=6;b++){
       if(Math.hypot(a,b)>6.38||Math.hypot(a,b)<1.6)continue
       g.fillStyle='#1b1917';g.fillRect(a*16-6,b*16-4,13,13)
       g.fillStyle='#998c79';g.fillRect(a*16-6,b*16-6,12,11)
       g.fillStyle=grey(81+r()*18,11);g.fillRect(a*16-6,b*16-4,12,10)
    }
    g.restore()
    for(let s of [-1,1]){
       ring(256,256+94*s,11,'#766b5b');ring(256,256+94*s,8,'#11110f')
    }
    ring(256,256,25,'#9d907c',3);ring(256,256,19,'#675e52')
 }else{
    // Long sealed joints, with irregular hand-laid edges.
    const pts=jag([22,239],[489,266],7,.044)
    line(pts,15,'#484647');line(pts,9,'#343438')
    line(pts,3,'#29292b')
    for(let j=26;j<pts.length-7;j+=19)fissure(pts[j],[pts[j][0]+chip(12),pts[j][1]+chip(186)],2.3,5,1)
 }
 const im=g.getImageData(0,0,N,N),d=im.data
 for(let n=0;n<d.length;n+=4){
   if(!d[n+3])continue
   const u=n/4%N,v=Math.floor(n/4/N)
   const cap=clamp((Math.min(u,v,N-1-u,N-1-v)-6)/7)
   const value=chip(13)+chip(8)+(r()>.978?25:0)
   for(let j=0;j<3;j++)d[n+j]+=value
   d[n+3]*=cap
 }
 g.putImageData(im,0,0)
 dest.drawImage(tile,(id%4)*N,Math.floor(id/4)*N)
}
writeFileSync('Unity/Assets/Resources/AsphaltWork.png',atlas.toBuffer('image/png'))
