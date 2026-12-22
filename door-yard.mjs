import {detachedGarden,eastFringe} from './field/east/garden.mjs'
import {approach,porchBed,retaining,bushes} from './field/hearth/approach.mjs'
import {sidewalk} from './path-clearance.mjs'
// Cherry Lane. Original garden and entrance dressing in metres.
// A narrow surface strip clipped against game geometry draws the walk.
// Broad, soft marks are baked separately, so they cost no extra road passes.
import {createCanvas} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
import {plantingKit} from './bed-plants.mjs'
import {height} from './graded-height.mjs'
import {terrainPatch} from './hillside.mjs'
import {curbGap} from './house-sites.mjs'
import {loopSites,driveGap} from './loop-sites.mjs'
import {random} from '../src/geo.js'

const rnd=random(175810),tau=2*Math.PI
const left=552,north=-1176,W=216,H=192,res=4
const field=createCanvas(W*res,H*res),g=field.getContext('2d')
g.scale(res,res);g.translate(-left,-north)
g.fillStyle='#000';g.fillRect(left,north,W,H)
g.globalCompositeOperation='lighten'
export function stamp(path,w,r,gain,b,soft=.4){
 g.beginPath();g.lineCap=g.lineJoin='round'
 path.forEach(([x,z],i)=>i?g.lineTo(x,z):g.moveTo(x,z))
 for(let i=4;i>=0;i--){
   const t=1-i*.197
   g.strokeStyle='rgb('+[r,gain,b].map(v=>Math.round(v*t)).join(',')+')'
   g.lineWidth=w+2*soft*i*.25;g.stroke()
 }
}
function bark(m,v){
 for(let [x,y,z] of v){
    m.pos.push(x,y,z);m.col.push(-27,x/3.29,z/3.29)
 }
}
function ink(m,v){
 for(let [x,y,z] of v){
   m.pos.push(x,y,z)
   m.col.push(-17,x/3.4,z/3.4)
 }
}
const {hosta,hydrangea,edgeStone}=plantingKit(rnd)
export function frontGarden(m,h,{L,R,B,C,F,P,G,K,J,edge,x,y,z,a}){
 const c=Math.cos(a),s=Math.sin(a),world=(u,v)=>[x+u*c-v*s,z+u*s+v*c]
 const box=(...q)=>m.box(...q)
 m.frame(x,y,z,a)
 // Raised wood lattice, box trim, and open gutters ending in kickouts.
 for(let [u,v] of [[edge,C-1.41],[C+1.41,R]]){
    box((u+v)/2,-.276,P+.005,v-u,1,.037,'#53473b')
    const n=Math.ceil((v-u)/.165)
    for(let i=0;i<n;i++){
       const a=u+(v-u)*i/n
       for(let d of [-1,1]){
         const x0=Math.max(u,a-.36),x1=Math.min(v,a+.36)
         m.rod([x0,d*(x0-a)-.199,P+.049],[x1,d*(x1-a)-.199,P+.049],.024,.024,'#c5b69e',4)
       }
    }
    for(let i=0;i<=n;i+=Math.ceil(n/4))box(u+(v-u)*i/n,-.23,P+.064,.112,.819,.048,'#d4cabb')
 }
 for(let u of [edge+.08,R-.08]){
    const dir=u>C?1:-1
    const foot=height(...world(u,P))+.14-y
    const pts=[[u,3.07,P+.413],[u,2.86,P+.413],[u,2.65,P+.104],[u,foot+.19,P+.104],[u+dir*.19,foot,P+.27],[u+dir*.53,foot-.05,P+.44]]
    // Discharge the garage-side downspout inside the surveyed wall.
    if(dir<0)pts.splice(3,3,[u,foot+.47,P+.104],[u+.48,foot+.16,P+.154],[u+.72,foot+.035,P+.177])
    for(let j=1;j<pts.length;j++)m.rod(pts[j-1],pts[j],.062,.062,'#dedace',7)
    for(let y of [.62,2.48])box(u,y,P+.107,.149,.041,.145,'#b8afa3')
 }
 approach(m,world,stamp,ink)
 porchBed(m,world,stamp,bark,edgeStone,hosta,hydrangea,rnd)
 {
    const side=1
    const near=C+1.77*side,far=side>0?R+.54:edge-.11,width=far-near
    const rim=t=>world(near+width*t,P+(side>0?2.22:1.12)+(side>0?.18:.067)*Math.sin(7*t)-.21*t**8)
    const inner=t=>world(near+width*t,P-.07)
    const count=Math.ceil(Math.abs(width)/.34)
    const center=[]
    for(let i=0;i<count;i++){
      const u=i/count,v=(i+1)/count,A=rim(u),D=rim(v)
      const len=Math.hypot(D[0]-A[0],D[1]-A[1])
      m.frame()
      terrainPatch(m,[A,D,inner(v),inner(u)],.023,bark)
      edgeStone(m,...rim((u+v)/2),Math.atan2(D[1]-A[1],D[0]-A[0]),len*.97)
      center.push(A)
    }
    stamp(center,.25,253,163,0,.53)
    for(let i=0;i<17;i++){
      const u=near+width*(i+.29)/17
      hosta(m,...world(u,P+(side>0?1.09:.46)+.29*rnd()),.29+.28*rnd(),i%3===0)
      if(i%5===2)hydrangea(m,...world(u,P+(side>0?.88:.49)),.43+rnd()*.28,(side+i+1)%5)
    }
 }
 retaining(m,world,stamp)
 // Small rear deck visible in the southern part of the orthophoto.
 const lo=L+1.03,hi=R-.15,mid=(lo+hi)*.5
 m.frame(x,y,z,a)
 for(let i=0;i<24;i++)box(mid,.283,B-.068-i*.143,hi-lo,.115,.14,['#ad916c','#a38768','#ac9277'][i%3])
 box(mid,.08,B-3.373,hi-lo,.331,.128,'#916d51')
 for(const [a,b] of [[lo,C-.91],[C+.91,hi]]){
   const n=Math.ceil((b-a)/2.16)
   for(let i=0;i<=n;i++){
     const u=a+i*(b-a)/n
     box(u,.48,B-3.37,.124,1.65,.124,'#e3dac6')
     box(u,1.334,B-3.37,.161,.057,.161,'#eee3cc')
   }
   for(let h of [.45,1.245])box((a+b)/2,h,B-3.37,b-a,.081,.123,'#d0c5ad')
   const rails=Math.ceil((b-a)/.13)
   for(let i=1;i<rails;i++)box(a+(b-a)*i/rails,.821,B-3.36,.038,.817,.038,'#ecdecc')
 }
 for(const u of [lo+.046,hi-.046]){
   for(let h of [.45,1.245])box(u,h,B-1.69,.121,.082,3.39,'#e5dac8')
   for(let i=1;i<26;i++)box(u,.821,B-i*.13,.041,.817,.041,'#ecdecc')
 }
 for(let i=0;i<2;i++){
   box(C,.141-i*.135,B-3.56-i*.318,1.821,.15,.326,'#a87d60')
   box(C,.224-i*.135,B-3.56-i*.318,1.874,.035,.35,'#d3a682')
 }
 // A slatted picnic table beneath the west windows.
 const t=C-3.18
 for(let j=-3;j<=3;j++)box(t,1.097,B-1.799+j*.119,1.916,.045,.112,'#9e6644')
 for(let sign of [-1,1]){
   box(t,.784,B-1.799+sign*.716,1.916,.059,.326,'#a6744e')
   for(let leg of [-1,1])m.rod([t+leg*.713,.343,B-1.799+sign*.571],[t+leg*.713,1.07,B-1.799-sign*.33],.063,.063,'#724a35',4)
   box(t+sign*.713,.698,B-1.799,.089,.128,1.624,'#704e37')
 }
 for(let i=0;i<3;i++){
   const u=C+2.25+i*.54,v=B-2.625
   m.rod([u,.34,v],[u,.698,v],.164,.238,'#965339',12)
   m.rod([u,.679,v],[u,.732,v],.259,.26,'#b47154',12)
   for(let j=0;j<11;j++)m.ball(u+.17*Math.sin(j*2.4),.82+.064*rnd(),v+.17*Math.cos(j*2.4),.138,.124,.14,['#814d2b','#8a3520','#ba7633'][i],true,rnd)
 }
}
// Basket on the outer edge of the apron. Rotate the overhang toward the
// centre line and measure rim height over the actual sloping pavement.
export function driveBasket(m,h){
 const [cx,cz,u,v]=h.drive.edges[12],dx=-u,dz=-v,r=Math.hypot(dx,dz)
 let near=0,far=7
 for(let i=0;i<16;i++){
    const q=(near+far)/2
    if(driveGap(h.drive.surface,cx+q*dx/r,cz+q*dz/r)<.36)near=q
    else far=q
 }
 const x=cx+dx*far/r,z=cz+dz*far/r
 if(driveGap(h.drive.surface,x-1.25*dx/r,z-1.25*dz/r)>-.55)throw Error('Basket misses pavement')
 h.drive.hoop=[x,z]
 const a=Math.atan2(dx,-dz),y=height(x,z),rim=height(x-1.25*dx/r,z-1.25*dz/r)+3.05-y
 m.frame(x,y,z,a)
 const rod=(p,q,d,color,n=6)=>m.rod(p,q,d,d,color,n)
 const steel='#333a3b',bolt='#7c7a6c',orange='#bc4322'
 m.box(0,.008,0,.345,.18,.344,'#7f807c')
 m.box(0,1.73,0,.125,3.49,.124,steel)
 for(let s of [-1,1]){
   rod([0,rim-.49,0],[s*.41,rim+.43,.75],.049,steel)
   rod([0,rim+.39,0],[s*.39,rim+.26,.75],.033,bolt)
   m.box(s*.852,rim+.387,.78,.061,1.065,.081,steel)
   m.box(0,rim+.387+s*.493,.78,1.69,.061,.082,steel)
   m.box(0,rim+.263+s*.214,.836,.617,.042,.032,orange)
   m.box(s*.29,rim+.263,.836,.04,.468,.032,orange)
 }
 m.box(0,rim+.389,.776,1.664,.958,.064,'#d2d3c7')
 m.box(0,rim,.926,.224,.07,.239,orange)
 const net=(j,i)=>[Math.sin(tau*j/24)*(.234-.018*i),rim-i*.082,1.248+Math.cos(tau*j/24)*(.234-.018*i)]
 for(let j=0;j<24;j++){
   rod(net(j,0),net(j+1,0),.012,orange)
   for(let k=0;k<5;k++)if((j+k)%2===0)for(let s of [-1,1])rod(net(j,k),net(j+s,k+1),.0045,'#e5dfce',3)
 }
 m.frame(x+.28,height(x+.28,z+.55)+.118,z+.55,.78)
 m.ball(0,0,0,.122,.122,.122,'#aa5128',true,rnd)
 for(let i=0;i<24;i++)for(let s of [0,1]){
   const p=k=>[Math.cos(tau*k/24)*.12*s,Math.sin(tau*k/24)*.12,Math.cos(tau*k/24)*.12*(1-s)]
   rod(p(i),p(i+1),.0045,'#331e17',3)
 }
}
import peaks from '../src/yard-peaks.json' with {type:'json'}
const yards=Array.from(loopSites.values(),detachedGarden)
// Treat the height of each crown as measured, the stem location and species
// as estimates. Avoid ridges, the apron hanging over a bay and open lawn.
function allow([x,z,h]){
 if(curbGap(x,z)<1.92)return false
 if(x>646&&x<682&&z> -1048&&z< -997)return false
 if(x>688&&x<710&&z> -1039&&z< -1001)return false
 if(x>646&&x<668&&z< -1142)return false
 for(const site of yards){
   const [u,v]=site.local(x,z)
   if(site.parts.some(([l,a,r,b])=>u>l-3.12&&u<r+3.12&&v>a-3.12&&v<b+3.12))return false
   if(driveGap(site.drive.surface,x,z)<1.54)return false
   if(site.drive.surface.walk&&driveGap(site.drive.surface.walk,x,z)<.76)return false
 }
 return true
}
export function gardenStrip(m,h,plants){
 const {world,drive,parts,yaw}=h
 // Foundation shadow, road apron and the slight depression where grass
 // meets asphalt. RGB channels carry contact, bare soil and yard character.
 for(const [l,t,r,b] of parts){
   const ring=[[l,t],[r,t],[r,b],[l,b],[l,t]].map(p=>world(...p))
   stamp(ring,.73,255,110,40,1.89)
 }
 if(drive.surface.walk){
    const path=drive.surface.walk.ring
    stamp([...path,path[0]],.139,192,118,39,.392)
 }
 // Use the whole outer boundary, including the parking wings. The
 // clockwise direction of a ring in the plan need not match the lawn.
 const grain=drive.surface.grain||drive.surface,fringe=random(57277+h.id*1331)
 for(const [a,b] of drive.surface.lines){
   const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)
   if(d<.04||curbGap((a.x+b.x)*.5,(a.z+b.z)*.5)<.29)continue
   const path=[[a.x,a.z],[b.x,b.z]]
   stamp(path,.14,207,159,67,.61)
   stamp(path,.035,241,213,107,.21)
 }
 const east=h.townStructure===4571,walk=east?grain.walk:drive.surface.walk
 // Retain seed stations on the original boundary. Replant only the
 // clumps covered by the extended threshold along the outer apron edge.
 for(const [a,b] of grain.lines){
   const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)
   if(d<.04||curbGap((a.x+b.x)*.5,(a.z+b.z)*.5)<.29)continue
   const side=driveGap(grain,(a.x+b.x)*.5+.054*dz/d,(a.z+b.z)*.5-.054*dx/d)>0?1:-1
   for(let k=0;k<d*3.2;k++){
     const t=fringe(),r=side*(.047+.25*fringe()),x=a.x+t*dx+r*dz/d,z=a.z+t*dz-r*dx/d
     if(curbGap(x,z)<.52||sidewalk(x,z,.17)||driveGap(grain,x,z)<.02||
        walk&&driveGap(walk,x,z)<.08)continue
     let X=x,Z=z
     if(!east&&grain!==drive.surface){
        const gap=driveGap(drive.surface,x,z)
        if(gap<.23&&gap<driveGap(grain,x,z)-.001){
          const [u]=h.local(x,z)
          const patch=h.world(-12.95-.24*Math.sin(u*5.7)**2,.68+(u+12.9)*.135)
          X=patch[0];Z=patch[1]
        }
     }
     // Replant only the original apron fringe buried by the retaining
     // return and path, keeping every seeded blade and adjacent lot.
     if(h.x===662){
       const [u,v]=h.local(X,Z)
       if(u> -7.16&&u< -6.72&&v>4.55&&v<8.60){
         const a=-5.47+.93*(v-4.55)
         ;[X,Z]=h.world(a,9.66+.056*Math.cos(11*u+2*v))
       }
     }
     m.frame(X,height(X,Z)-.021,Z,fringe()*tau)
     for(let q=0;q<4;q++){
       const w=.012+fringe()*.022,l=.045+fringe()*.104
       m.tri([-w,0,.015*q],[w,0,.015*q],[(fringe()-.5)*.18,l,.015*q+.04],['#677233','#82803a','#5a612b','#9a8545'][q])
     }
     if(east)eastFringe(m,h,X,Z)
   }
 }
 // Plantings share the canopy meshes. Use an irregular ribbon of mulch
 // and shade instead of placing isolated spheres in uninterrupted turf.
 for(let [id,x,y,z,a,width,r] of plants){
   if(r>.11||Math.hypot(x-h.x,z-h.z)>17)continue
   stamp([[x,z],[x+.1,z]],width*4,241,255,86,.62)
 }
 if(h.x!==662)return
 for(let [u,v,r] of [...bushes,[5.14,7.95,1.06],[7.66,7.83,.87],[9.07,7.9,1.17],[9.74,7.43,1.21]]){
   const [x,z]=world(u,v)
   plants.push([6+Math.floor(rnd()*3),x,height(x,z)-.12,z,yaw+rnd(),.254*r,.107*r,.191*r])
 }
 // Curving rear border and a row of small conifers, fitted in plan only.
 const bank=[[643.6,-1009.5],[648,-1006.1],[654.3,-1004.26],[658.44,-1003.56],[661.3,-1002.9],[663.61,-1001.73]]
 stamp(bank,.67,226,213,107,.92)
 for(let i=1;i<bank.length;i++){
   const [x,z]=bank[i-1],[u,v]=bank[i],l=Math.hypot(u-x,v-z),n=Math.ceil(l/.49)
   for(let j=0;j<n;j++)edgeStone(m,x+(u-x)*j/n,z+(v-z)*j/n,Math.atan2(v-z,u-x),l/n)
 }
 for(const [x,z] of [[644.6,-1006.67],[641.8,-1004],[642.8,-1001.83],[646.6,-1000.1],[650.5,-1000.65],[653,-999.5],[655.4,-998.91],[659.4,-998.1]]){
   plants.push([21+Math.floor(rnd()*3),x,height(x,z)-.17,z,rnd()*tau,.262,.121+rnd()*.072,.295])
 }
}
// Place shrubs in pockets beside footpaths. Avoid the stairs, parked
// vehicles, already planted beds and the grass strip beside the road.
export function pathBorders(m,plants){
 const randomPlant=random(3689391)
 const flowers=plantingKit(randomPlant,13,6)
 const clear=(x,z)=>curbGap(x,z)>3.1&&!sidewalk(x,z,.95)&&
   !plants.some(([,a,,b])=>Math.hypot(x-a,z-b)<.78)&&
   yards.every(h=>{
     if(Math.abs(x-h.x)>51||Math.abs(z-h.z)>52)return true
     const [u,v]=h.local(x,z),{surface:p}=h.drive
     return driveGap(p,x,z)>1.08&&(!p.walk||driveGap(p.walk,x,z)>.69)&&
        !h.parts.some(([l,a,r,b])=>u>l-.94&&u<r+.94&&v>a-.94&&v<b+.94)
   })
 for(const h of yards){
    const walk=h.drive.surface.walk
    if(!walk)continue
    const {step}=walk
    const [a,b]=h.local(...step)
    let group
    for(const side of [h.id%2?-1:1,h.id%2?1:-1]){
       for(let j=0;j<8;j++){
          const u=a+side*(2.31+j*.44),v=b+.41
          const [x,z]=h.world(u,v)
          if(!clear(x,z)||driveGap(walk,x,z)>2.8)continue
          // A few loose shrubs form a short crescent along the walk.
          group=[[-.14,-.77],[0,.18],[.7,.98]].map(([dx,dz])=>h.world(u+side*dx,v+dz)).filter(p=>clear(...p))
          if(group.length>=2)break
          group=null
       }
       if(group)break
    }
    if(!group)continue
    stamp(group,1.12,210,193,122,.69)
    for(const [x,z]of group){
       const size=.82+randomPlant()*.33
       plants.push([6+Math.floor(randomPlant()*3),x,height(x,z)-.13,z,randomPlant()*tau,.21*size,.083*size,.20*size])
    }
    const [x,z]=group.at(-1)
    flowers.hydrangea(m,x,z,.39+randomPlant()*.25,h.id%5)
 }
 // Town hedge 3689 on the inside curve. Do not obstruct the service
 // opening or the existing light and power cabinet at its west end.
 const arc=[[691.67,-1099.51],[690.66,-1100.52],[689.52,-1101.03],[688.87,-1101.18],[687.77,-1101.11],[687.1,-1100.86],[685.66,-1099.58]]
 stamp(arc,1.17,226,176,157,.56)
 for(let i=1;i<arc.length;i++){
   const [x,z]=arc[i-1],[a,b]=arc[i],n=Math.ceil(Math.hypot(a-x,b-z)/.83)
   for(let j=0;j<n;j++){
     const t=(j+.5)/n,u=x+(a-x)*t,v=z+(b-z)*t
     if(Math.hypot(u-688.595,v+1099.55)<1.19||Math.hypot(u-687.796,v+1097.97)<.85)continue
     plants.push([6+(i+j)%3,u,height(u,v)-.12,v,randomPlant()*tau,.195,.098+randomPlant()*.032,.19])
   }
 }
}
export function finishLots(m,plants,prepare){
 const orchard=peaks.filter(allow)
 for(const [x,z,h] of orchard)stamp([[x,z],[x+.01,z]],.71,213,129,169,.6+h*.095)
 // Clipped dark evergreen screen west of the northern garage and a
 // shorter hedge along the north-east edge of the clearing.
 for(const [x,z,u,v,n] of [[627.9,-1147,625.5,-1119.2,17],[664.6,-1157.22,667.68,-1139.22,14]]){
   stamp([[x,z],[u,v]],1.88,205,203,180,.73)
   for(let j=0;j<n;j++){
     const t=j/(n-1),a=x+(u-x)*t+rnd()*.19,b=z+(v-z)*t+rnd()*.17
     if(curbGap(a,b)<3.4)continue
     const size=n===17?.24:.14
     plants.push([21+j%3,a,height(a,b)-.1,b,rnd()*tau,size*1.22,size*(.96+.29*rnd()),size*1.23])
   }
 }
 const pixels=g.getImageData(0,0,W*res,H*res).data
 prepare?.(pixels,orchard)
 writeFileSync('Unity/Assets/Resources/YardSurface.bytes',Buffer.from(pixels))
 console.log('Cherry Lane yard crowns',orchard.length,'shrubs',plants.length)
 return orchard
}
import {ruralBox} from './postbox.mjs'
export function postBox(m,x,z,a,shade,wood){
 ruralBox(m,x,z,a,shade,wood)
 stamp([[x,z],[x+.1,z]],.45,252,240,143,.51)
 for(let j=0;j<9;j++){
   const t=j*tau/9
   hosta(m,x+.39*Math.cos(t),z+.31*Math.sin(t),.15+.16*rnd(),j%3===0)
 }
}
// A small, well-used step-through bicycle by the garage. All components
// are newly drawn. Chain stays meet the axles and the forks meet the hub.
export function cycle(m,x,z,a){
 const c=Math.cos(a),s=Math.sin(a),ground=t=>height(x+t*c,z+t*s)
 const base=height(x,z)+.046,tan=(ground(.52)-ground(-.52))/1.04
 m.frame(x,base,z,a)
 const pt=([u,h,v])=>[u,h+tan*u,v+.12*h]
 const wire=(p,q,w,col,n=5)=>m.rod(pt(p),pt(q),w,w,col,n)
 const metal='#9f9c8e',rubber='#252724',frame='#38615f',red='#98382a'
 for(let end of [-1,1]){
   const hub=[end*.52,.321,0]
   const rim=(i,r)=>[hub[0]+r*Math.cos(i*tau/32),hub[1]+r*Math.sin(i*tau/32),0]
   for(let j=0;j<32;j++){
     wire(rim(j,.302),rim(j+1,.302),.028,rubber,7)
     wire(rim(j,.275),rim(j+1,.275),.012,metal,5)
     wire([hub[0],hub[1],(j%2?.032:-.032)],rim(j,.274),.0023,metal,3)
   }
   wire([hub[0],hub[1],-.071],[hub[0],hub[1],.071],.027,metal)
 }
 const pedal=[-.08,.292,0],seat=[-.209,.79,0],neck=[.391,.783,0]
 for(let side of [-1,1]){
   const tail=[-.52,.321,side*.065]
   wire(tail,pedal,.014,frame);wire(tail,seat,.012,frame)
   wire([.52,.321,side*.061],[.422,.61,side*.041],.016,frame)
   wire([.422,.61,side*.041],neck,.017,frame)
   wire([-.08,.292,side*.065],[-.08,.292+.153*side,.08*side],.015,metal)
   m.box(...pt([-.08,.292+.153*side,.136*side]),.107,.032,.091,rubber)
   wire([.45,.942,0],[.396,.956,.278*side],.014,metal)
   wire([.396,.956,.278*side],[.41,.951,.172*side],.023,rubber)
   wire([-.527,.635,.063*side],tail,.008,metal)
 }
 wire(pedal,seat,.022,frame);wire(pedal,[.422,.61,0],.025,frame)
 wire([-.16,.545,0],neck,.019,frame)
 wire(neck,[.45,.942,0],.019,metal)
 wire([-.209,.79,0],[-.235,.882,0],.018,metal)
 wire(pedal,[-.136,.007,-.17],.009,metal)
 m.ball(...pt([-.229,.883,0]),.124,.049,.081,'#663e2b',true)
 m.box(...pt([-.51,.673,0]),.36,.027,.158,metal)
 m.box(...pt([-.705,.654,0]),.043,.063,.084,red)
}
// Varied per-lot planting along the foundation rather than aligned
// single rows. Do not put a shrub into an entry walk or a vehicle bay.
export function border(m,h,u,v,i){
 const [a,b]=h.world(u,v+.49)
 if(h.drive.worldLine.some(([x,z,w])=>Math.hypot(a-x,b-z)<w+.86))return
 const style=(h.id+i)%7
 if(style===0||style===3){
   hydrangea(m,a,b,.36+rnd()*.41,h.id%4)
 }else if(style<6){
   for(let k=0;k<2;k++)hosta(m,...h.world(u+k*.36,v+.58+rnd()*.19),.33+.19*rnd(),style===2)
 }
 stamp([[a-.15,b],[a+.15,b]],.85,180,238,61,.55)
 if(h.id%3===2||style===1)for(let j=0;j<3;j++){
   const [x,z]=h.world(u-.36+.33*j,v+1.11)
   edgeStone(m,x,z,h.yaw,.324)
 }
}
