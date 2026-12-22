// Rural lanes leading to Puffer's Pond. Historic driveway sections and
// utilities are stored by distance along the re-registered centerlines.
import map,{survey} from './map-native.mjs'
import fronts from '../src/pine-fronts.json' with {type:'json'}
import {geography,clamp,project,random,inside} from '../src/geo.js'
import {Model} from '../src/models.js'
import {utility,overhead} from './lane-walks.mjs'
import {edgeWidth,lineWidth} from './widths.mjs'
import {height} from './graded-height.mjs'
import {lots} from './house-sites.mjs'
import {terrainPatch} from './hillside.mjs'
import {protectWalk} from './curb-margins.mjs'
const geo=geography(map),roads=map.roads.filter(r=>r[1]>=0)
const oldLots=[...new Set([...lots.values()].flat())].filter(l=>l.z< -2120)
const aprons=oldLots.filter(h=>h.drive).map(h=>h.world(...h.drive.line.at(-1)))
const crosses=survey.points.filter(a=>a[2]< -2100&&a[3].highway==='crossing')
const near=(x,z,u,v,r)=>Math.abs(x-u)<r&&Math.hypot(x-u,z-v)<r
const occupied=(x,z)=>geo.local(x,z).homes.some(([u,v,w,d,a,,,p])=>{
 if(Math.hypot(x-u,z-v)>Math.hypot(w,d)+2)return false
 return p.length?inside(x,z,p):Math.abs((x-u)*Math.cos(a)+(z-v)*Math.sin(a))<w/2+.54&&
     Math.abs((z-v)*Math.cos(a)-(x-u)*Math.sin(a))<d/2+.54
})
function clear(p,x,z,r){
 return !occupied(x,z)&&geo.local(x,z).lines.every(l=>{
   if(l.path===p)return true
   const q=project(x,z,l.a,l.b)
   return q.d>=lineWidth(l,q)/2+r
 })
}
function sampleWay(id){
 const [name,t,p]=roads[id],legs=[],offsets=[]
 let s=0
 for(let k=2;k<p.length;k+=2){
    const x=p[k-2],z=p[k-1],dx=p[k]-x,dz=p[k+1]-z,d=Math.hypot(dx,dz)
    legs.push({s,x,z,u:dx/d,v:dz/d,k,d});s+=d
 }
 for(let i=0;i<=legs.length;i++){
    const a=legs[Math.max(0,i-1)],b=legs[Math.min(i,legs.length-1)]
    const m=1+a.u*b.u+a.v*b.v
    offsets.push([-(a.v+b.v)/m,(a.u+b.u)/m])
 }
 function at(dist){
    const l=legs.find(q=>q.s+q.d>=dist)||legs.at(-1)
    const d=dist-l.s,f=d/l.d,k=l.k/2
    const a=offsets[k-1],b=offsets[k]
    const nx=a[0]*(1-f)+b[0]*f,nz=a[1]*(1-f)+b[1]*f
    const x=l.x+l.u*d,z=l.z+l.v*d
    return {x,z,nx,nz,r:edgeWidth(t,p,l.k,f)*.5+.065,pt:w=>[x+nx*w,z+nz*w]}
 }
 return {name,t,p,at,length:s}
}
// Plow routes 87, 89, 195-197 and 394-397. The path changes sides at
// the marked Pine Hollow crossing and again on the east approach.
export function pineSide(x){
 return x>491||x< -1177?0:x< -503.3||x>=26.7?1:-1
}
const sections=new Map()
export const pinePoles=[],pineWalls=[],pineCars=[],pineRamps=[]
for(const data of fronts){
 const road=sampleWay(data.id),{name,at,p}=road
 const isPine=name==='Pine Street',ramps=[],posts=[]
 sections.set(p,{...road,ramps,posts,data,isPine})
 for(const [fid,sign,rows,dirt]of data.drives){
    const [s,w]=rows[0],f=at(s)
    const [x,z]=f.pt(sign*(f.r+.43))
    if(aprons.some(([a,b])=>near(x,z,a,b,8.2)))continue
    if(!clear(p,x,z,w*.5+.9)||crosses.some(([,a,b])=>near(x,z,a,b,w*.5+2.7)))continue
    if(ramps.some(a=>a.sign===sign&&Math.abs(a.s-s)<(w+a.w)*.5+.3))continue
    const walk=isPine&&pineSide(x)===sign
    const ramp={fid,s,w,sign,x,z,dirt,walk,sections:[]}
    for(const [t,width,r]of rows.slice(1)){
        const q=at(t),span=Math.min(width,w+1.1)
        if([-1,0,1].some(a=>!clear(p,...at(t+a*span/2).pt(sign*r),.96)))break
        ramp.sections.push([t,span,r])
    }
    // A blocked entrance at an outbuilding still gets a dropped lip.
    ramps.push(ramp);pineRamps.push(ramp)
 }
 for(const [s,sign,radius,fid,kind]of data.posts){
    const f=at(s),walk=isPine&&pineSide(f.x)===sign
    const rad=walk?f.r+.835:clamp(radius,f.r+1.13,f.r+3.25)
    for(const delta of [0,-.8,.8,-1.6,1.6,-2.5,2.5]){
       const t=s+delta,q=at(t),[x,z]=q.pt(sign*rad)
       if(!clear(p,x,z,1.13)||crosses.some(([,u,v])=>near(x,z,u,v,6.3)))continue
       if(aprons.some(([a,b])=>near(x,z,a,b,4.8)))continue
       if(ramps.some(a=>a.sign===sign&&Math.abs(a.s-t)<a.w*.5+1.66))continue
       if(pinePoles.some(([i,,u,v])=>fid===i||near(u,v,x,z,9)))continue
       const row=[fid,kind,x,z,Math.atan2(q.z-z,q.x-x)]
       posts.push(row);pinePoles.push(row);break
    }
 }
}
// Retain the mesh profile produced from the plow paths. A low curb
// connects each driveway to the roadway without erasing the walking strip.
export function pineProfile(p,sign,A,B){
 const q=sections.get(p)
 if(!q?.isPine)return
 for(const e of [A,B]){
   const s=e.dist
   let d=6
   for(const r of q.ramps)if(r.sign===sign)d=Math.min(d,Math.abs(s-r.s)-r.w*.5)
   const {x,z,r,pt}=q.at(s),[u,v]=pt(sign*(r+.53))
   for(const [a,b]of aprons)if(near(x,z,a,b,10))d=Math.min(d,Math.hypot(u-a,v-b)-2.1)
   e.edge=clamp(e.edge,1.17,2.1)
   e.pineCut=clamp((d-.15)/1.36)
 }
}
function asphalt(m,points,kind,fid){
 terrainPatch(m,points,.026,(mesh,tri)=>{
    const k=mesh.pos.length
    for(const [x,y,z]of tri){
       mesh.pos.push(x,y,z)
       mesh.col.push(kind,(.8*x+.6*z)/5.19+fid*.13,(-.6*x+.8*z)/5.19)
    }
    protectWalk(mesh.pos,k)
 })
}
function mailbox(m,id,theta,x,z){
 const color=['#485150','#704036','#63716d','#304663','#3f423e'][id%5]
 m.frame(x,height(x,z),z,theta)
 m.box(0,.493,0,.116,1.23,.114,'#907658')
 m.box(0,.949,.042,.155,.09,.571,'#b4997b')
 m.box(0,1.108,.12,.241,.201,.514,color)
 m.rod([0,1.2,-.136],[0,1.2,.376],.121,.121,color,12)
 m.box(0,1.12,.382,.208,.185,.018,'#272c2b')
 m.box(0,1.228,.396,.045,.022,.026,'#b5aca2')
 m.box(-.128,1.247,.025,.017,.186,.021,'#b84232')
 m.box(-.128,1.326,-.012,.021,.062,.083,'#c24933')
 m.frame()
}
const tiles=new Map()
function block(x,z){
 const k=[Math.floor(x/144),Math.floor(z/144)].join()
 if(!tiles.has(k))tiles.set(k,{mesh:new Model(),instances:[],solids:[]})
 const value=tiles.get(k)
 value.mesh.frame()
 return value
}
const taps=new Map(),lines=[]
let boxes=0
for(const {at,p,data,ramps,posts,isPine}of sections.values()){
 for(const {fid,s,w,sign,x,z,dirt,walk,sections:rows}of ramps){
    let m=block(x,z).mesh
    const ring=(t,span,dist)=>[-1,1].map(a=>at(t+a*span*.5).pt(sign*dist))
    const f=at(s),r=f.r
    let prev=ring(s,w+1.27,r+(walk?.224:-.085))
    function extend(end){
       asphalt(m,[...prev,end[1],end[0]],dirt?-27:-2,fid)
       prev=end
    }
    extend(ring(s,w,r+(walk?1.28:1.04)))
    // Driveways run under the walk. Leave enough recess to avoid
    // flickering against the pavement on a steep cross slope.
    if(walk)prev=ring(s,w,r+2.69)
    for(const [t,span,d]of rows)extend(ring(t,span,d))
    if(rows.length>1&&w>=2.75&&fid%4===1){
       const [a,,d]=rows[0],[b,,e]=rows[1]
       const [u,v]=at(a).pt(sign*d),[j,k]=at(b).pt(sign*e)
       const angle=Math.atan2(j-u,v-k)+(fid%3===0?Math.PI:0)
       let space=true
       for(const side of [-1,1])for(let t=-2.64;t<2.8;t+=.47){
          const X=u+t*Math.sin(angle)+side*1.14*Math.cos(angle)
          const Z=v-t*Math.cos(angle)+side*1.14*Math.sin(angle)
          if(!clear(p,X,Z,2.04)||Math.abs(height(X,Z)-height(u,v))>.24)space=false
       }
       if(space){
           const model=44+Math.floor(fid/4)%6
           pineCars.push([model,u,v])
           block(u,v).instances.push([model,u,height(u,v)+.014,v,angle,.965,1,.965])
       }
    }
    if(!walk&&fid%3!==0&&rows.length){
       const t=s+(w*.5+1.03)*(fid%2?1:-1),q=at(t),[a,b]=q.pt(sign*(q.r+1.14))
       if(!clear(p,a,b,1.6)||posts.some(([,,x,z])=>near(a,b,x,z,1.5)))continue
       if(ramps.some(o=>o.sign===sign&&Math.abs(o.s-t)<o.w*.5+.77))continue
       mailbox(block(a,b).mesh,fid,Math.atan2(a-q.x,q.z-b),a,b)
       boxes++
    }
 }
 let last
 for(const [fid,kind,x,z,a]of posts){
    const {mesh:m,solids}=block(x,z)
    solids.push([x,z,.338,.338,a,[]])
    m.frame(x,height(x,z),z,a)
    utility(m,fid,kind==='POLE-LT')
    taps.set(fid,[-.911,0,.911,0].map((u,i)=>m.point(u,i===3?6.58:10.039,0)))
    if(last&&near(x,z,last[2],last[3],62))lines.push([last[0],fid])
    last=[fid,kind,x,z]
 }
 const stone=['#716f64','#76756d','#89857b','#918e83','#726f68','#686963','#847e72','#847b6d']
 for(const [id,kind,profile]of data.walls){
    const rng=random(id*419)
    const top=kind==='STONEWALL'?.64:.805
    const points=profile.map(([s,sign,d])=>at(s).pt(sign*d))
    for(let i=1;i<points.length;i++){
       const [x,z]=points[i-1],[X,Z]=points[i]
       const d=Math.hypot(X-x,Z-z),a=Math.atan2(Z-z,X-x)
       if(d<.22)continue
       const n=Math.ceil(d/2.5),w=d/n
       for(let j=0;j<n;j++){
          const t=(j+.5)/n,u=x+(X-x)*t,v=z+(Z-z)*t
          if(!clear(p,u,v,2)||ramps.some(r=>r.sections.some(([s,W,D])=>near(u,v,...at(s).pt(D*r.sign),W*.5+1.17))))continue
          if(oldLots.some(l=>l.drive&&l.drive.line.some(([x,z,w])=>near(u,v,...l.world(x,z),w+1.42))))continue
          const {mesh:m,solids}=block(u,v),base=height(u,v)
          const wall=[u,v,w,.47,a,[]];solids.push(wall);pineWalls.push(wall)
          m.frame(u,base,v,a)
          m.box(0,top/2-.175,0,w,top+.3,.374,'#514f47')
          for(let h=0;h<5;h++){
             const cap=h===4,s=top/5
             let t=-w*.5
             while(t<w*.5-.035){
                const L=Math.min(w*.5-t,(cap?.62:.26)+rng()*.47)
                m.box(t+L*.5,top-(4.5-h)*s,0,L-.014,s-.014,
                   cap?.55:.427+.072*rng(),stone[Math.floor(rng()*stone.length)])
                t+=L
             }
          }
       }
    }
 }
}
// The open field south of Pine has a weedy headland and parallel
// stubble in the aerial. Small clumps and stems give the verge depth.
// Skip the surveyed paths and keep the foreground clear from the lane.
const farm=map.areas.find(([kind,p])=>kind==='farm'&&inside(-483,-2289,p))?.[1]
if(!farm)throw Error('Review Pine field boundary')
const till=random(23873)
const hay=['#82724b','#755a38','#a28b55','#665334','#ac935f']
const weeds=['#767432','#8d773b','#5e6025','#747138','#8b853f']
function tuft(x,z,green){
 if(!inside(x,z,farm)||!clear(null,x,z,4.5))return
 const m=block(x,z).mesh.frame(),count=green?9:3
 const y=height(x,z),h=(green?.19:.085)*(1.1+till()*1.35)
 for(let k=0;k<count;k++){
    const r=(till()-.5)*.34,s=(till()-.5)*.34,a=till()*6.283
    const w=green?.024:.015,u=Math.cos(a)*w,v=Math.sin(a)*w
    const top=[x+r*1.68+.037,y+h*(.56+till()*.44),z+s*1.65]
    const A=[x+r-u,y-.056,z+s-v],B=[x+r+u,y-.056,z+s+v]
    const c=(green?weeds:hay)[Math.floor(till()*5)]
    m.tri(A,B,top,c);m.tri(B,A,top,c)
 }
}
for(let x=-549;x< -390;x+=.46){
 const edge=-2328-(x+503)*.157
 if(till()>.22)tuft(x,edge+9.4+till()*2.6,true)
 if(till()>.41)tuft(x+.2,edge+9.8+till()*1.9,true)
}
for(let x=-550;x< -392;x+=.854){
 for(let d=0;d<22;d+=1.92){
    if(till()>.62)continue
    const z=-2314.6-(x+503)*.157+d+till()
    tuft(x+.218*d,z,false)
 }
}
overhead(lines,taps,block)
export function pondRoadside(blocks){
 for(const [key,value]of tiles){
    const current=blocks.get(key)
    if(!current){blocks.set(key,value);continue}
    for(const k of ['pos','col'])current.mesh[k]=current.mesh[k].concat(value.mesh[k])
    current.instances.push(...value.instances)
    ;(current.solids??=[]).push(...value.solids)
 }
 console.log('Pond approaches',{aprons:pineRamps.length,poles:pinePoles.length,spans:lines.length,boxes,wallSections:pineWalls.length,cars:pineCars.length})
}
