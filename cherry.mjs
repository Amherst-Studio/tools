// Measured roof shells with original, interpretive detailing.
import {eastBytes} from './field/east/far.mjs'
import {landing,boards} from './orchard-decks.mjs'
import {yardKit,lawnFinish} from './orchard-garden.mjs'
import {stamp} from './door-yard.mjs'
import {weatherApron} from './loop-weathering.mjs'
import {pathBorders,gardenStrip,finishLots,postBox,border} from './door-yard.mjs'
import {houseMesh,loopApron} from './hillside.mjs'
import crowns from '../src/loop-trees.json' with {type:'json'}
import {loopSites,cars,driveGap} from './loop-sites.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {returnHome} from './return-home.mjs'
import {Model} from '../src/models.js'
import {random,project} from '../src/geo.js'
import {cherryWidth} from './widths.mjs'
import {grate} from './storm-inlet.mjs'
import {southReturn} from './cherry-throat.mjs'
import {stone} from './curbstone.mjs'
import {height as pavement} from './graded-height.mjs'
const path='native/data/',index=JSON.parse(readFileSync(path+'index.bin')),world=readFileSync(path+'world.bin')
const roads=JSON.parse(readFileSync(path+'routes.bin')).roads.filter(a=>a[0]==='Cherry Lane')
const loop=roads[0][2]
const closest=(x,z)=>{
 let best={d:Infinity}
 for(let i=2;i<loop.length;i+=2){
   const a=loop[i-2],b=loop[i-1],dx=loop[i]-a,dz=loop[i+1]-b
   const t=Math.min(1,Math.max(0,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)))
   const u=a+dx*t,v=b+dz*t,d=Math.hypot(u-x,v-z)
   if(d<best.d)best={x:u,z:v,d,a:Math.atan2(dz,dx)}
 }
 return best
}
const entries=[],plantings=[],lots={floors:[],rails:[],stairs:[],trees:[],walls:[]}
for(const [key,[a,b]] of Object.entries(index)){
 const [i,j]=key.split(',').map(Number)
 if(i<3||i>5||j< -9||j> -7)continue
 const data=inflateSync(world.subarray(a,a+b))
 for(const e of JSON.parse(data.subarray(4,4+data.readUInt32LE(0)))[0]){
   if(e[0]<24||e[0]>39||Math.hypot(e[1]-674,e[3]+1075)>108)continue
   entries.push(e)
 }
}
const m=new Model(),r=random(3367)
const pick=a=>a[Math.floor(r()*a.length)]
let eastDeck,eastAfter,eastEnd
for(const e of entries){
 const site=loopSites.get([e[1],e[3]].join())
 if(!site)throw Error('Unknown loop site')
 if(e[0]===39){returnHome(m,e);loopApron(m,site.drive)}
 else{
   const deck=landing(site)
   houseMesh(m,site,plantings,{postBox,border,landing:deck})
   if(site.x===705.4)eastDeck=m.pos.length/9
   boards(m,site,deck,lots,stamp)
   if(site.x===705.4)eastAfter=m.pos.length/9
 }
 gardenStrip(m,site,plantings)
 weatherApron(m,site.drive)
 if(site.x===705.4)eastEnd=m.pos.length/9
}
// Cut the verge around the actual curve. Vary the shoulder and leave openings
// where the driveways meet the street.
const edge=loop.findIndex((x,i)=>i%2===0&&x===649.7&&loop[i+1]===-1088.3)
const pathPts=[]
for(let i=edge;i<loop.length-2;i+=2)pathPts.push([loop[i],loop[i+1]])
const drives=[...loopSites.values()].map(h=>h.drive.surface)
const fromDrive=(x,z)=>Math.min(...drives.map(d=>driveGap(d,x,z)))
const at=(idx)=>pathPts[(idx+pathPts.length)%pathPts.length]
function center(i){
 const [x,z]=at(i),p=at(i-1),q=at(i+1),a=Math.atan2(q[1]-p[1],q[0]-p[0])
 return {x,z,a}
}
function offset(i,t,dist){
 const a=center(i),b=center(i+1)
 const x=(a.x-Math.sin(a.a)*dist)*(1-t)+(b.x-Math.sin(b.a)*dist)*t
 const z=(a.z+Math.cos(a.a)*dist)*(1-t)+(b.z+Math.cos(b.a)*dist)*t
 return [x,pavement(x,z),z]
}
const lift=(p,d)=>[p[0],p[1]+d,p[2]]
// The shoulder and asphalt mask use this same southern return. Fit the
// rolled end to the gravel height, leave the north driveway untouched,
// and use the loop's own edge vectors at the tie-in to avoid a crack.
function southCurb(){
 const {sample,u}=southReturn(loop,cherryWidth*.5),last=sample.length-1
 const lip=cherryWidth/2+.016
 const tangent=Math.atan2(u[1],u[0])
 const length=[0]
 for(let i=1;i<=last;i++)length.push(length[i-1]+Math.hypot(sample[i][0]-sample[i-1][0],sample[i][1]-sample[i-1][1]))
 const rows=sample.map(([x,z],i)=>{
   const p=sample[Math.max(0,i-1)],q=sample[Math.min(last,i+1)]
   const a=i===0?tangent:Math.atan2(q[1]-p[1],q[0]-p[0])
   const t=Math.min(1,length[i]/1.55),f=t*t*(3-2*t)
   function rail(start,end){
      if(i===last)return offset(2,.502,lip+end)
      const d=.006+start+(end-start)*f,u=x-d*Math.sin(a),v=z+d*Math.cos(a)
      return [u,pavement(u,v),v]
   }
   const b=rail(0,0),k=rail(.204,.312),g=rail(-.186,-.28)
   return {front:lift(b,.018+.086*f),rear:lift(k,.005+.099*f),
      low:lift(b,-.066),side:lift(k,-.066),seam:lift(b,.017+.009*f),gutter:lift(g,.014+.007*f)}
 })
 // Keep one weathered face across each block. U follows distance
 // around the bend so the joints stay perpendicular to travel.
 const units=Math.ceil(length[last]/1.42)
 for(let block=0;block<units;block++){
   const left=Math.round(last*block/units),right=Math.round(last*(block+1)/units)
   const span=length[right]-length[left],unit=(6+block*2)%8
   for(let i=left+1;i<=right;i++){
      const p=rows[i-1],q=rows[i]
      function panel(a,b,c,d,lo,hi,slot=unit,reverse=true){
         const begin=m.col.length
         stone(m,a,b,c,d,slot,lo,hi,reverse)
         const origin=m.col[begin+1],width=m.col[begin+4]-origin
         const s=length[i-1]-length[left],ds=length[i]-length[i-1]
         for(let j=begin+1;j<m.col.length;j+=3){
            m.col[j]=origin+(width*s+(m.col[j]-origin)*ds)/span
         }
      }
      panel(p.front,q.front,q.rear,p.rear,.52,.878)
      panel(p.low,q.low,q.front,p.front,.24,.52)
      panel(p.rear,q.rear,q.side,p.side,.878,.98)
      panel(p.seam,q.seam,q.gutter,p.gutter,.219,.011,unit+1,false)
   }
 }
}
southCurb()
const leaves=['#96502c','#bd7732','#d08929','#70372a','#c1944a','#986f3c']
const caps=['#827767','#8c8173','#746e62','#918779']
for(let i=0;i<pathPts.length;i++){
 const {x,z,a}=center(i)
 m.frame()
 for(let s of [-1,1]){
  const curb=s*(cherryWidth/2+(i===2&&s>0 ? .016 : .01))
  for(let j=0;j<4;j++){
    const f=j*.25+.002,g=f+.246
    const u=offset(i,f,curb),v=offset(i,g,curb),w=offset(i,g,curb+.312*s),k=offset(i,f,curb+.312*s)
    // The approach from the west crosses the outside arc. Terminate
    // both kerb and gutter before entering the width of that street.
    if([u,v,w,k].some(([x,,z])=>project(x,z,{x:631.4,z:-1095.9},{x:649.7,z:-1088.3}).d<cherryWidth*.5+.06&&x<649.7))continue
    const rise=([a,,b])=>{
      const d=fromDrive(a,b)
      const t=Math.max(0,Math.min(1,(d-.32)/1.18))
      return .029+.075*t*t*(3-2*t)
    }
    const ha=rise(u),hb=rise(v),near=Math.min(ha,hb)<.104
    const unit=2*caps.indexOf(pick(caps))+(s<0?1:0)
    // Preserve both seeded choices for the seven superseded stones so
    // leaves, gutters and yard details elsewhere keep their positions.
    const gutter=Math.floor(r()*8)
    if(s>0&&(i<2||i===2&&j<2))continue
    stone(m,lift(u,ha),lift(v,hb),lift(w,hb),lift(k,ha),unit,.52,.878,s>0)
    stone(m,lift(u,-.066),lift(v,-.066),lift(v,hb),lift(u,ha),unit,.24,.52,s>0)
    stone(m,lift(w,-.066),lift(k,-.066),lift(k,ha),lift(w,hb),unit,.98,.878,s>0)
    // Weathered gutter with small local chips and iron drain covers.
    stone(m,lift(u,.026),lift(v,.026),lift(offset(i,g,curb-.28*s),.021),lift(offset(i,f,curb-.28*s),.021),gutter,.219,.011,s<0)
    if(!near&&s<0&&i%9===2&&j===2){
     const heading=Math.atan2(v[2]-u[2],v[0]-u[0])
     const [gx,,gz]=m.frame(u[0],u[1],u[2],heading).point(.42,0,.266)
     grate(m,gx,gz,heading,true)
    }
  }
  for(let j=0;j<95;j++){
    const d=cherryWidth/2-.04-r()**3*3.1,pt=offset(i,r(),s*d)
    const u=pt[0],v=pt[2],y=pt[1]+.044
    const size=.016+r()*.046,ang=r()*6.28
    const color=pick(leaves)
    m.frame(u,y,v,ang)
    // Scattered folded maple leaves. Alternate the curl without consuming
    // the random stream used for the remaining lot details.
    const fold=.17*size,center=[0,fold,.09*size],foot=[0,0,-size*.77]
    for(const k of [-1,1]){
      const tip=[0,.11*size,size*1.24],base=[k*size*.4,0,.42*size]
      m.tri(center,base,tip,color)
      m.tri(center,[k*size,.12*size,.57*size],base,color)
      m.tri(center,[k*.58*size,.035*size,-.18*size],[k*size,.12*size,.57*size],color)
      m.tri(foot,[k*.69*size,.055*size,-.46*size],center,color)
    }
  }
  m.frame()
  if(i%3===0){
    let start=r()*.68
    for(let k=0;k<11;k++){
      const end=start+r()*.051-.017
      const r1=s*(3.38-k*.24),r2=s*(3.38-(k+1)*.24)
      m.quad(lift(offset(i,start,r1),.022),lift(offset(i,end,r2),.022),lift(offset(i,end+.008,r2),.022),lift(offset(i,start+.008,r1),.022),'#262323')
      start=end
    }
  }
 }
}
// Short split-rail fence and layered, individually placed foundation planting.
function fence(points){
 let last=null
 for(const [x,z] of points){
  const y=pavement(x,z)
  m.frame(x,y,z)
  m.box(0,.533,0,.132,1.238,.153,'#a68967')
  m.box(0,1.15,0,.165,.054,.193,'#726450')
  if(last){
   m.frame()
   for(let level of [.34,.805])m.rod([last[0],last[1]+level,last[2]],[x,y+level,z],.087,.074,'#947859',5)
  }
  last=[x,y,z]
 }
}
// Keep the earlier rail motif on the lawn beyond the return. The old
// cross-lot segments crossed the side-entry apron on the west lot.
fence([[631.3,-1049.1],[632.2,-1051.2],[633.1,-1053.3],[634,-1055.4]])
function planting(x,z,w,d,height){
 if(fromDrive(x,z)<w+.31)return
 const near=closest(x,z),limit=4.72+Math.max(w,d)*1.33
 if(near.d<limit){
  x=near.x+(x-near.x)*limit/near.d
  z=near.z+(z-near.z)*limit/near.d
 }
 const shape=plantings.length%3
 plantings.push([6+shape,x,pavement(x,z)-.09,z,(r()-.5)*.53,w*.235,height*.106+.008,d*.234])
}
for(let i=0;i<13;i++)planting(629+i*1.39,-1049.8-i*.94,.98,.84,.59+r()*.66)
for(let i=0;i<11;i++)planting(622+r()*7,-1069+r()*10,1.24,1.08,1.16)

// Mapped lighting and the western utility run are now in lane-walks.mjs.
// Ground debris under the tree canopy. Small groups of windblown
// leaves, broken branches, shade-tolerant ferns and uneven stone.
const forest=random(44376)
for(let j=0;j<175;j++){
 const a=forest()*Math.PI*2,d=10+16*forest()**.49
 const x=681.45+d*Math.sin(a),z=-1073.5+d*Math.cos(a)
 m.frame(x,pavement(x,z)-.04,z,a)
 if(j%9===0){
   const tint=['#514439','#574434','#473326'][j%5%3]
   m.rod([-1,.11,0],[.49,.17,.11],.106,.079,tint,7)
   m.rod([.45,.17,.11],[1.48,.08,-.26],.073,.04,tint,7)
   m.rod([.05,.14,.1],[.52,.52,.48],.042,.016,tint,5)
 }else if(j%6===1){
   m.ball(0,.061,0,.22+forest()*.32,.091+forest()*.23,.23+forest()*.32,'#766c5e',true,forest)
 }else{
   const green=['#5d652a','#67652d','#475423','#806929'][j%4]
   for(let q=0;q<15;q++){
     const t=forest()*6.28,s=Math.sin(t),c=Math.cos(t),w=.02+forest()*.055
     const h=.17+forest()*.32,l=.17+forest()*.45
     const A=[0,0,0],B=[s*l*.54,h,c*l*.54],C=[s*l,h*.73,c*l]
     for(let side of [-1,1]){
       let edge=[B[0]+side*w*c,h-.021,B[2]-side*w*s]
       m.tri(A,B,edge,green);m.tri(B,C,edge,green)
     }
   }
 }
}
pathBorders(m,plantings)
yardKit(m,loopSites,lots,stamp)
const orchard=finishLots(m,plantings,(pixels,orchard)=>lawnFinish(pixels,loopSites,lots,orchard,plantings))
const hoop=[...loopSites.values()].find(site=>site.x===662).drive.hoop
const gardens=plantings.filter(([,x,,z])=>fromDrive(x,z)>.20&&!drives.some(d=>d.walk&&driveGap(d.walk,x,z)<.32))
writeFileSync('Unity/Assets/Resources/LoopPlants.json',JSON.stringify({crowns,cars,plantings:gardens,orchard,hoop,lots}))
const header=Buffer.alloc(4+entries.length*8)
header.writeUInt32LE(entries.length)
entries.forEach((entry,i)=>{header.writeFloatLE(entry[1],4+8*i);header.writeFloatLE(entry[3],8+8*i)})
const payload=Buffer.concat([header,Buffer.from(new Float32Array(m.pos).buffer),Buffer.from(new Float32Array(m.col).buffer)])
writeFileSync('Unity/Assets/Resources/Cherry.bytes',payload)
writeFileSync('Unity/Assets/Resources/East.bytes',eastBytes(m,entries,eastDeck,eastAfter,eastEnd))
console.log(pathPts.length,'segments,',m.pos.length/9,'triangles,',payload.length,'bytes')
