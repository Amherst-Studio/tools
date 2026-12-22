import {appendStrongWarnings} from './field/strong/warning.mjs'
import {strongLandings} from './field/strong/landing.mjs'
// Terrain-conforming school route. In this coordinate system +z is south.
import {Model} from '../src/models.js'
import {drivewayPosts,drivewayStand,postedSchool} from './field/stand.mjs'
import {height} from './graded-height.mjs'
import {plane} from './site-tools.mjs'
import {westJoin} from './wildwood/connector.mjs'
import {schoolFrame} from './school-sites.mjs'
import {landings} from './field/crossing/landing.mjs'
import {segments,spurs} from './schoolpath-plan.mjs'
import {protectWalk} from './curb-margins.mjs'
import {createCanvas,GlobalFonts} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'

const id=([x,z])=>[Math.floor(x/144),Math.floor(z/144)].join()
const angle=([x,z],[u,v])=>Math.atan2(v-z,u-x)
const interpolate=(a,b,t)=>a.map((v,j)=>v+(b[j]-v)*t)
const lerp=(p,q,s)=>[p[0]+q[0]*s,p[1]+q[1]*s,p[2]]
const stone='#8c8983',steel='#83847e'
const file='Unity/Assets/Resources/'
export const assemblies=[
 // Outward unit direction points at the approaching player.
 [-163.82,257,-.117,.993,'school','ahead'],[-159.96,136,.11,-.99,'school','ahead'],
 [-170.77,195.67,.12,-.99,'school','left'],[-154.78,200.42,-.12,.99,'school','left'],
 [-132.67,194.55,-1,-.09,'bike'],[20.15,197.44,1,-.08,'bike'],
 [43.05,220.86,.065,-1,'bike'],[51.42,265.33,-.065,1,'bike'],
 [38.69,275.37,.065,-1,'hump'],[50.23,333,-.013,1,'hump'],
 ...drivewayPosts,
 [57.63,221.88,-.065,1,'parking'],[54.67,253,-.065,1,'parking'],
 [320.03,751.31,-.06,-1,'parking']
]
const pent=[[-.498,-.5],[.498,-.5],[.498,.105],[0,.498],[-.498,.105]]
const diamond=[[0,-.5],[.5,0],[0,.5],[-.5,0]]
const rect=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]]
const specs={school:[0,pent,.93,.93],left:[1,rect,.61,.309],ahead:[2,rect,.61,.311],bike:[3,rect,.76,.613],parking:[4,rect,.315,.46],hump:[5,diamond,1.063,1.063]}
function atlas(){
 GlobalFonts.registerFromPath(file+'barlow800.ttf','SchoolRoute')
 const im=createCanvas(1536,1024),g=im.getContext('2d')
 g.fillStyle='#666965';g.fillRect(0,0,1536,1024)
 for(const [kind,[i,shape]]of Object.entries(specs)){
   g.save();g.translate((i%3)*512+256,Math.floor(i/3)*512+256)
   const ink='#202323',paper='#f6f6ed',base=i<=2?'#d4ed29':i===5?'#ffb727':paper
   const poly=(color,p)=>{g.fillStyle=color;g.beginPath();p.forEach(q=>g.lineTo(...q));g.closePath();g.fill()}
   const rod=(r,...pts)=>{g.beginPath();g.lineWidth=r;g.lineCap='round';g.lineJoin='round';g.strokeStyle=ink;for(let p of pts)g.lineTo(...p);g.stroke()}
   const circle=(x,y,r,w=0)=>{g.beginPath();g.arc(x,y,r,0,Math.PI*2);if(w){g.strokeStyle=ink;g.lineWidth=w;g.stroke()}else{g.fillStyle=ink;g.fill()}}
   function word(label,y,h,w,color=ink){
     g.fillStyle=color;g.font='800 '+h+'px SchoolRoute';g.textAlign='center';g.textBaseline='middle';g.fillText(label,0,y,w)
   }
   g.fillStyle=base;g.fillRect(-256,-256,512,512)
   for(let [s,color]of [[456,ink],[432,base]])poly(color,shape.map(([x,y])=>[x*s,-y*s]))
   if(i===0){
     for(const [x,y,k]of [[-73,-18,.8],[53,-57,1]]){
       g.save();g.translate(x,y);g.scale(k,k)
       circle(-8,-24,26)
       rod(33,[-5,32],[-12,109],[-63,199])
       rod(34,[-4,96],[40,144],[66,208])
       rod(23,[0,26],[-52,75],[-82,61])
       rod(24,[7,23],[58,49],[61,96])
       poly(ink,[[-28,5],[16,7],[43,111],[-44,107]])
       g.fillStyle=ink;g.fillRect(52,94,47,43)
       g.restore()
     }
   }else if(i===1)poly(ink,[[-175,9],[-98,9],[90,-139],[165,-76],[-35,72],[10,141],[-161,148]])
   else if(i===2)word('AHEAD',-11,243,359)
   else if(i===3){
     g.save();g.translate(0,-63)
     for(let x of [-101,101])circle(x,0,54,13)
     rod(11,[-101,0],[-50,-73],[0,0],[-101,0])
     rod(11,[0,0],[61,-87],[101,0],[53,-111],[79,-111])
     rod(11,[-50,-74],[57,-74]);rod(12,[-73,-87],[-29,-87])
     g.restore()
     word('BIKE LANE',114,114,369)
   }else if(i===4){
     for(let j of [-177,177]){g.fillStyle='#a82627';g.fillRect(-175,j-4,350,8)}
     word('NO',-77,136,206,'#ae2127');word('PARKING',48,90,363,'#ae2127')
     rod(12,[-125,124],[126,124]);poly(ink,[[-171,124],[-103,98],[-103,150]])
     poly(ink,[[171,124],[103,98],[103,150]])
   }else{word('SPEED',-45,77,255);word('HUMP',38,78,250)}
   g.restore()
 }
 writeFileSync(file+'SchoolRoute.png',im.toBuffer('image/png'))
}
function plate(m,kind,y,flip=false){
 const [i,p,w,h]=specs[kind]
 const layer=p.map(([x,z])=>[x*w,y+z*h,.066]),back=layer.map(([x,y])=>[x,y,.047])
 for(let j=0;j<p.length;j++){
   let k=(j+1)%p.length
   for(let [x,z]of [[0,0],p[j],p[k]]){
     m.pos.push(...m.point(x*w,y+z*h,.066))
     m.col.push(-29,(i%3+.5+x*(flip?-.93:.93))/3,1-(Math.floor(i/3)+.5-z*.93)/2)
   }
   m.tri([0,y,.047],back[k],back[j],'#828485')
   m.quad(layer[j],back[j],back[k],layer[k],'#9a9e9d')
 }
 for(let t of [-.32,.26])m.rod([0,y+t*h,.065],[0,y+t*h,.074],.013,.013,steel,6)
}
function sign(m,x,z,dx,dz,type,sub){
 const post=postedSchool(x,z)
 if(post)return drivewayStand(m,post)
 m.frame(x,height(x,z),z,Math.atan2(-dx,dz))
 const high=type==='school'?2.78:type==='hump'?2.51:2.4
 m.box(0,high*.5,0,.068,high+.47,.042,steel)
 for(const t of [-1,1])m.box(.033*t,high*.5,.026,.011,high+.47,.042,'#979990')
 m.rod([0,-.18,0],[0,.084,0],.114,.102,'#988c7d',10)
 for(let i=0;i<23;i++)m.box(0,.17+i*.078,.024,.017,.017,.009,'#414540')
 plate(m,type,high)
 if(sub)plate(m,sub,high-.647)
 // Back-to-back S1-1 panels at the East Pleasant crossing. The lower
 // plaque must point towards the crossing for each approach.
 if(sub==='left'&&x<0){
   m.frame(x,height(x,z),z,Math.atan2(dx,-dz))
   plate(m,type,high)
   plate(m,sub,high-.647,true)
 }
}
function ribbon(block,name,width,level,points){
 const paved=name==='hall'||name==='court'||name==='driveway'||name==='maple'
 // The older courtyard paving uses the worn asphalt texture. Both
 // paving materials need a walk collider and a clean strip at the verge.
 const surface=!paved?-19:name==='driveway'?-28:-30
 const edge=points.map(([x,z,w=width,h=level],i)=>{
   const a=angle(points[Math.max(0,i-1)],points[i||1])
   const b=angle(points[i===points.length-1?i-1:i],points[Math.min(i+1,points.length-1)])
   const ca=Math.cos(a)+Math.cos(b),sa=Math.sin(a)+Math.sin(b),k=(w/2)/(1+Math.cos(a-b))
   return [[x-sa*k,z+ca*k,h],[x+sa*k,z-ca*k,h]]
 })
 // SWALK 7330 replaces the old fork. Keep the original route, turn and
 // ground-mask records. Join only these two rendered walk approaches.
 if(name==='maple')return
 if(name==='driveway'){
   // Keep the archived route samples intact. Replace only the surfaces
   // of the drive's two terminal junctions in their original cells.
   edge.splice(0,2)
   strongLandings(block(edge[0][0]),edge[0])
   appendStrongWarnings(block(edge[0][0]))
   edge.pop()
 }
 if(name==='hall'){
   // Rejoin both skirt edges on their 26th existing interval, about
   // 7.1 m beyond the measured connector, without shifting later seams.
   const handoff=edge[1].map((p,j)=>interpolate(p,edge[2][j],26/47))
   edge.splice(0,2,westJoin(schoolFrame('wild')),handoff)
 }
 for(let i=1;i<edge.length;i++){
   const A=edge[i-1],B=edge[i]
   plane([A[0],A[1],B[1],B[0]],cell=>{
     let m=block(cell[0])
     // Convex sections split on the exact triangles used by the car.
     for(let j=1;j+1<cell.length;j++){
       const a=cell[0],b=cell[j],c=cell[j+1]
       const d=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
       if(Math.abs(d)<1e-6)continue
       for(let [x,z,h]of d>0?[a,c,b]:[a,b,c]){
          m.pos.push(x,height(x,z)+h,z)
          const step=paved?3.17:2.07
          m.col.push(surface,x/step,z/step)
       }
       if(surface!==-28)protectWalk(m.pos,m.pos.length-9)
     }
   })
   for(let side=0;side<=1;side++){
     const a=A[side],b=B[side],n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.85))
     const at=(j,r)=>{let [x,z,y]=interpolate(a,b,j/n);return [x,height(x,z)+(r?y-.002:-.13),z]}
     for(let j=0;j<n;j++){
        const m=block(a),vs=[at(j,1),at(j+1,1),at(j+1,0),at(j,0)]
        if(side===1)vs.reverse()
        m.quad(...vs,paved?'#514d48':stone)
     }
   }
 }
 if(name==='driveway'){
   const m=block(edge.at(-1)[0]),start=m.pos.length
   landings(m,edge.at(-1))
   for(let i=start;i<m.pos.length;i+=9)
     if(m.col[i]===-6||m.col[i]===-32)protectWalk(m.pos,i)
 }
}
export function schoolRoute(blocks){
 atlas()
 const block=p=>{
   const key=id(p)
   if(!blocks.has(key))blocks.set(key,{mesh:new Model(),instances:[]})
   const m=blocks.get(key).mesh
   m.frame()
   return m
 }
 for(let part of [...segments,...spurs])ribbon(block,...part)
 for(let post of assemblies)sign(block(post),...post)
 console.log('School walk',segments.length,'links',spurs.length,'gate approaches',assemblies.length,'posts')
}
