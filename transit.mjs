import {createCanvas,GlobalFonts} from '@napi-rs/canvas'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Model} from '../src/models.js'
import {sites,excluded} from './transit-sites.mjs'
const folder='Unity/Assets/Resources/',check=process.argv.includes('--verify')
const out=[],D=2048,metal='#323a3e',rail='#50595a',edge='#778080',silver='#a7a9a6'
GlobalFonts.registerFromPath(folder+'barlow800.ttf','Bus Lettering')
const atlas=createCanvas(D,D),g=atlas.getContext('2d')
g.fillStyle='#e2e1da';g.fillRect(0,0,D,D)
function int(n){const b=Buffer.alloc(4);b.writeInt32LE(n);out.push(b)}
function floats(data){assert(data.every(Number.isFinite));out.push(Buffer.from(Float32Array.from(data).buffer))}
// Parametric lower corner on the sign. The outline and lettering have
// separate geometry so the blue panel keeps its silhouette in profile.
const shape=[[0,1],[0,0]]
for(let i=0;i<=12;i++){
 const a=i*Math.PI/24
 shape.push([1-.725*Math.cos(a),.465*Math.sin(a)])
}
shape.push([1,1])
function card(m,face,index,{stop,routes},onPad){
 const x=index%16*128,y=(index>>4)*256,navy='#173862',paper='#f1f1e8',red='#9a2334'
 const label=(s,x,y,size,w,color=paper)=>{
   g.fillStyle=color;g.font='800 '+size+'px "Bus Lettering"';g.fillText(s,x,y,w)
 }
 g.save();g.translate(x,y);g.textAlign='center';g.textBaseline='middle'
 g.fillStyle=navy;g.fillRect(0,0,128,256)
 g.fillStyle=paper;g.beginPath();g.moveTo(39,30);g.lineTo(122,30);g.lineTo(122,130)
 g.bezierCurveTo(83,132,52,164,39,197);g.fill()
 g.fillStyle=red;g.fillRect(0,0,128,35);label('BUS STOP',64,19,23,109)
 label('Stop ID',21,51,10,29);label(stop,21,64,13,30)
 label('PVTA',80,69,33,70,navy);label('NO',80,103,16,54,red);label('PARKING',80,118,16,71,red)
 const step=Math.min(26,150/Math.max(1,routes.length))
 routes.forEach((r,i)=>label(r,21,238-step*(routes.length-1-i),Math.min(23,step*1.1),29))
 g.restore()
 const corner=([a,b],d)=>[(a-.5)*.472,2.076+b*.944,d]
 const faceAt=k=>{
   const uv=shape[k]
   face.push(...m.point(...corner(uv,.043)),(x+3+122*uv[0])/D,1-(y+3+250*(1-uv[1]))/D)
 }
 for(let i=1;i+1<shape.length;i++){
    faceAt(0);faceAt(i);faceAt(i+1)
    m.tri(corner(shape[0],.026),corner(shape[i+1],.026),corner(shape[i],.026),silver)
 }
 for(const [i,a] of shape.entries()){
   const b=shape[(i+1)%shape.length]
   m.quad(corner(a,.026),corner(b,.026),corner(b,.043),corner(a,.043),silver)
 }
 for(const h of onPad?[2.368,2.703]:[2.16,2.83])m.box(-.172,h,.047,.016,.016,.01,edge)
}
function post(m,sign,i,{p,pole:s}){
 m.frame(s.x,s.y,s.z,s.yaw+Math.PI/2)
 m.rod([0,-.34,0],[0,2.972,0],.034,.03,'#828782',10)
 if(s.onPad){
   // The socket meets the landing. A collar seats the galvanized tube
   // and the flag's narrow mounting strip sits directly over the post.
   m.rod([0,-.073,0],[0,.012,0],.098,.091,rail,16)
   m.rod([0,.012,0],[0,.014,0],.091,.049,edge,16)
   m.rod([0,.013,0],[0,.068,0],.05,.044,edge,12)
   m.rod([0,.068,0],[0,.071,0],.044,.032,silver,12)
   for(let j=0;j<4;j++){
     const x=.069*Math.cos(j*Math.PI/2),z=.069*Math.sin(j*Math.PI/2)
     m.rod([x,.011,z],[x,.023,z],.012,.012,silver,6)
     m.rod([x,.023,z],[x,.025,z],.012,0,edge,6)
   }
   for(const h of [2.368,2.703]){
     m.rod([0,h-.019,0],[0,h+.019,0],.039,.039,edge,10)
     m.box(0,h,-.041,.026,.027,.013,silver)
   }
 }else m.rod([0,-.19,0],[0,.045,0],.086,.065,rail,10)
 m.box(0,1.08,.031,.042,2.07,.007,silver)
 for(let i=0;i<20;i++)m.box(0,.14+i*.098,.035,.013,.018,.003,rail)
 if(s.onPad)m.frame(...m.point(.172,0,0),s.yaw+Math.PI/2)
 card(m,sign,i,p,s.onPad)
}
function shelter(m,glass,{p,roof:s}){
 m.frame(s.x,s.y,s.z,s.yaw)
 const b=(...args)=>m.box(...args)
 const downtown=['0095','0096','0110','0112','0113'].includes(p.stop)
 const enamel=downtown?'#212d32':'#405258'
 // Side and rear panes use distances in metres for the safety frit pattern.
 function pane(x,z,u,v){
    const L=Math.hypot(x-u,z-v)
    for(const [a,h]of [[0,.19],[0,2.35],[1,2.35],[1,2.35],[1,.19],[0,.19]])
      glass.push(...m.point(x+(u-x)*a,h,z+(v-z)*a),a*L,h)
 }
 b(0,-.344,0,3.98,.634,1.94,'#938d83')
 b(0,-.036,0,4,.072,1.96,'#b9b6a9')
 for(const x of [-1,1]){
   for(const z of [-.778,.778]){
     b(x*1.8,.053,z,.155,.106,.155,metal)
     b(x*1.8,1.227,z,.089,2.39,.089,enamel)
     b(x*1.8,.152,z,.105,.06,.105,rail)
   }
   pane(x*1.8,-.778,x*1.8,.778)
   for(const y of [.18,.97,2.342])b(x*1.8,y,0,.06,.049,1.55,enamel)
   b(x*1.8,1.26,.24,.048,2.18,.05,enamel)
   b(x*1.86,2.421,0,.128,.177,1.79,enamel)
 }
 pane(-1.8,.778,1.8,.778)
 for(const x of [-.6,.6])b(x,1.26,.778,.054,2.21,.065,enamel)
 for(const y of [.18,.97,2.342])b(0,y,.778,3.6,.05,.059,enamel)
 // Recessed soffit, folded roof edges, transverse ribs, rain channel.
 b(0,2.462,0,3.86,.091,1.82,rail)
 b(0,2.398,0,3.58,.034,1.55,'#8d918b')
 for(const z of [-.873,.873]){
    b(0,2.422,z,3.85,.18,.09,enamel)
    b(0,2.522,z,3.91,.037,.118,rail)
    b(0,2.344,z,3.83,.027,.109,metal)
 }
 for(let i=-5;i<=5;i++){
    b(.349*i,2.526,0,.033,.047,1.72,edge)
    b(.349*i,2.362,0,.041,.057,1.6,enamel)
 }
 // A slatted seat with rounded arm rails, clear of the boarding opening.
 if(p.bench!=='no'){
   for(const x of [-1.09,-.15,.79]){
      b(x,.222,.416,.088,.44,.147,metal);b(x,.024,.416,.165,.047,.36,rail)
      b(x,.392,.371,.09,.077,.531,metal)
      const loop=[[x,.427,.133],[x,.602,.133],[x,.66,.19],[x,.66,.57],[x,.607,.619],[x,.41,.619]]
      for(let i=1;i<loop.length;i++)m.rod(loop[i-1],loop[i],.022,.022,metal,7)
   }
   for(let i=0;i<8;i++)b(-.15,.453,.15+.063*i,2.1,.046,.051,i%2?rail:enamel)
   for(let i=0;i<5;i++)b(-.15,.564+.074*i,.621+i*.013,2.09,.06,.045,i%2?rail:enamel)
 }
}
int(1);int(sites.length)
let count=0
for(const [i,site] of sites.entries()){
 const {pole,roof,p}=site,m=new Model(),glass=[],sign=[]
 assert(i<128&&Math.hypot(pole.x-p.x,pole.z-p.z)<9)
 post(m,sign,i,site)
 floats([pole.x,pole.z])
 int(roof?p.bench==='no'?1:2:0)
 if(roof){
   count++;assert.equal(p.shelter,'yes')
   floats([roof.x,roof.z,roof.y,Math.cos(roof.yaw),Math.sin(roof.yaw)])
   shelter(m,glass,site)
 }
 assert(m.pos.length===m.col.length&&m.pos.length%9===0&&m.pos.length/3<65535)
 int(m.pos.length*8);floats(m.pos);floats(m.col)
 for(const mesh of [glass,sign]){assert(mesh.length%15===0);int(mesh.length/5);floats(mesh)}
}
assert.equal(count,21);assert.equal(sites.length,79)
assert.equal(sites.find(s=>s.p.stop==='0110').roof.x,-359.876)
assert.deepEqual(excluded.map(e=>e[0]),['8001'])
const body=Buffer.concat(out)
for(const [name,data]of [['Transit.bytes',body],['TransitCards.png',atlas.toBuffer('image/png')]]){
 const path=folder+name
 if(check)assert(readFileSync(path).equals(data),'Rebake '+name)
 else writeFileSync(path,data)
}
if(!check){
 mkdirSync('output/arcade-study',{recursive:true})
 writeFileSync('output/arcade-study/transit.json',JSON.stringify({sites,excluded},null,1)+'\n')
}
console.log(sites.length+' boarding signs, '+count+' shelters, '+body.length+' bytes. Omitted '+excluded.map(e=>e.join(' ')))
