// Original sawn and weathered boards, map sign and trail markers.
// All dimensions below are in atlas pixels. Geometry uses metre units.
import {createCanvas,GlobalFonts} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
import {random} from '../src/geo.js'
import rules from '../Unity/Assets/Resources/RoadRules.json' with {type:'json'}
import site from '../src/pond-shore.json' with {type:'json'}
export function surfaces(){
 const r=random(71310),W=2048,c=createCanvas(W,W),g=c.getContext('2d')
 GlobalFonts.registerFromPath('node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff','Notice')
 GlobalFonts.registerFromPath('node_modules/@fontsource/barlow/files/barlow-latin-600-normal.woff','Park')
 const pine='#184139',cream='#fff6d4'
 g.fillStyle=pine;g.fillRect(0,0,W,W)
 for(let i=0;i<9;i++){
   g.save();g.translate(0,i*112)
   g.fillStyle=['#8c735a','#75624d','#af9370','#907457','#a3896e','#6e5841','#867866','#385947','#436650'][i]
   g.fillRect(0,0,W,112);g.beginPath();g.rect(0,0,W,112);g.clip()
   let knotX=r()*1630+200,knotY=20+r()*72
   for(let j=0;j<780;j++){
     let a=r()*W-300,y=r()*120-3,b=a+60+r()**2*1320
     g.strokeStyle=r()<.52?'rgba(50,30,22,.16)':'rgba(237,203,159,.14)'
     g.lineWidth=.48+r()**3*1.8
     g.beginPath()
     for(let x=a;x<b;x+=8){
       const off=(y-knotY)*Math.exp(-((x-knotX)**2/5100+(y-knotY)**2/360))
       g.lineTo(x,y+Math.sin(x*.007+i*.5+y*.04)*2+off*1.85+(r()-.5)*1.3)
     }
     g.stroke()
   }
   for(let j=0;j<18;j++){
     g.strokeStyle='rgba(48,31,24,.21)';g.lineWidth=1.4
     g.beginPath();g.ellipse(knotX+r()*3,knotY,j*2+.01,.65*j+.1,0,0,2*Math.PI);g.stroke()
   }
   for(let j=0;j<63;j++){
     let x=r()*W,y=r()*112
     g.fillStyle=r()>.1?'#3c2c2329':'#30282387'
     g.beginPath();g.moveTo(x,y);g.lineTo(x+r()*35,y-1.4);g.lineTo(x+r()*94+41,y-.15);g.fill()
   }
   for(let j=0;j<4;j++){
     g.fillStyle=j%2?'#ffe7c258':'#291a123e';g.fillRect(0,[3,6,102,105][j],W,2)
   }
   g.restore()
 }
 function type(t,x,y,size,color=cream,font='Notice',align='center',limit=W){
    g.textAlign=align;g.fillStyle=color;g.font='bold '+size+'px '+font;g.fillText(t,x,y,limit)
 }
 function rect(x,y,w,h,tone){g.fillStyle=tone;g.fillRect(x,y,w,h)}
 rect(0,1024,1260,1016,cream)
 rect(14,1038,1232,174,pine)
 type('TOWN OF AMHERST    •    CONSERVATION AREA',56,1093,36,'#d3d9af','Park','left')
 type('PUFFER’S POND',53,1180,94,cream,'Notice','left')
 type('NORTH BEACH',1201,1177,51,'#e4c27f','Notice','right')
 rect(30,1231,1200,661,'#d4dcb8')
 const at=(x,z)=>[657+(x+232)*1.91,1566+(z+2972)*1.82]
 function route(pts,color,w,fill=false){
   g.lineJoin='round';g.lineCap='round';g.beginPath()
   for(const p of pts)g.lineTo(...at(...p))
   if(fill){g.closePath();g.fillStyle=fill;g.fill()}
   g.strokeStyle=color;g.lineWidth=w;g.stroke()
 }
 g.save();g.beginPath();g.rect(30,1231,1200,661);g.clip()
 for(let i=0;i<240;i++){
   g.beginPath();g.arc(30+r()*1200,1231+r()*661,6+r()*58,0,2*Math.PI)
   g.fillStyle=i%2?'#f5ecc52c':'#396e5016';g.fill()
 }
 let pond=[]
 for(let j=0;j<rules.pond.length;j+=2)pond.push(rules.pond.slice(j,j+2))
 route(pond,'#337477',5,'#6caaab')
 route(site.channel.points,'#6caaab',12)
 route([[-351,-2854],[-448,-2834],[-512,-2781]],'#6caaab',10)
 for(const p of [site.entry.points,[[-510,-3010],[-431,-2922],[-391,-2856],[-388,-2834],[-309,-2793]],[[-309,-2793],[-169,-2842],[-38,-2891],[111,-2928]]]){
  route(p,'#776f58',23);route(p,'#fff6d4',16)
 }
 for(const p of [site.jackson.points,site.frost.points,site.south.points,site.spur.points]){
  route(p,'#fff4bd',14);route(p,'#9b5428',8)
 }
 g.restore()
 for(const [t,x,z] of [['NORTH BEACH',-366,-3017],['SOUTH BEACH',-180,-2920],['FALLS',-351,-2849]]){
   const [x0,y0]=at(x,z);rect(x0-88,y0-21,176,42,pine);type(t,x0,y0+11,29)
 }
 type('H. H. JACKSON TRAIL',670,1294,32,'#384b30')
 type('PUFFER’S',628,1516,47,pine);type('POND',628,1559,47,pine)
 type('MILL ST',128,1759,33,pine);type('STATE STREET',933,1852,32,pine)
 const [e,s]=at(-431,-2991)
 g.fillStyle='#9f3520';g.beginPath();g.arc(e,s,23,0,2*Math.PI);g.fill()
 type('YOU ARE HERE',e,s-39,31,'#832f1e')
 type('N',1176,1298,48,pine);rect(1171,1313,10,62,pine)
 type('Please stay on marked trails',51,1970,43,pine,'Park','left')
 type('© OpenStreetMap contributors',1208,1970,27,pine,'Park','right')
 for(const [j,t] of ['NORTH BEACH','JACKSON TRAIL','PUFFER’S POND'].entries()){
   const y=1032+178*j
   rect(1280,y,750,160,cream);rect(1288,y+8,734,144,pine)
   type(t,1655,y+115,102,cream,'Notice','center',678)
 }
 rect(1282,1578,324,440,cream);rect(1296,1592,296,412,'#205674')
 type('P',1444,1842,269,'#f8efe0')
 type('POND',1444,1958,84)
 rect(1627,1578,392,440,cream)
 type('KEEP',1823,1712,124,'#822e23');type('GATE',1823,1830,124,'#822e23');type('CLEAR',1823,1958,124,'#822e23')
 const im=g.getImageData(0,0,W,W)
 for(let i=0;i<im.data.length;i+=4){
   const k=(r()-.5)*(i<W*4096?25:13)
   for(let j=0;j<3;j++)im.data[i+j]+=k
 }
 g.putImageData(im,0,0)
 writeFileSync('Unity/Assets/Resources/TrailBoards.png',c.toBuffer('image/png'))
}
export function panel(m,p,rect){
 const [x,y,w,h]=rect
 for(let j of [0,1,2,2,3,0]){
   m.pos.push(...m.point(...p[j]))
   m.col.push(0,(x+(j===1||j===2?w:0))/2048,1-(y+(j<2?h:0))/2048)
 }
}
export function plank(m,x,y,z,w,h,d,variant=0){
 const a=x-w/2,b=x+w/2,l=z-d/2,r=z+d/2,u=y+h/2,v=y-h/2
 function face(p,q,t){
    if(t>q){p.push(p.shift());[q,t]=[t,q]}
    const U=Math.min(1999,Math.max(55,q*676)),V=Math.min(102,Math.max(30,t*570))
    panel(m,p,[10+Math.abs(Math.sin(x*23+y*63+z*17))*(2022-U),variant*112+56-V/2,U,V])
 }
 face([[a,v,r],[b,v,r],[b,u,r],[a,u,r]],w,h)
 face([[b,v,l],[a,v,l],[a,u,l],[b,u,l]],w,h)
 face([[a,u,l],[a,u,r],[b,u,r],[b,u,l]],d,w)
 face([[b,v,l],[b,v,r],[a,v,r],[a,v,l]],d,w)
 face([[a,v,l],[a,v,r],[a,u,r],[a,u,l]],d,h)
 face([[b,v,r],[b,v,l],[b,u,l],[b,u,r]],d,h)
}
