// Historical pole/light point locations, kept in place or omitted. Wire
// routing, fixtures, heights and finishes are illustrative, not survey data.
import {grantwoodPosts} from './north-utilities.mjs'
import records from '../src/cushman-infra.json' with {type:'json'}
import district from '../src/cushman-roofs.json' with {type:'json'}
import lane from '../src/lane-fronts.json' with {type:'json'}
import streets,{geo,lamps,trees} from './streetscape.mjs'
import {Model} from '../src/models.js'
import {curbGap,lots} from './house-sites.mjs'
import {sidewalk} from './path-clearance.mjs'
import {onPaving,yardSolids} from './gable-gardens.mjs'
import {height} from './graded-height.mjs'
import {railProps} from './railroad.mjs'
import {pinePoles,pineWalls} from './pine-fronts.mjs'
import {schoolPoles} from './chestnut-fronts.mjs'
import {utility,overhead,lamp} from './lane-walks.mjs'

const key=(x,z)=>[Math.floor(x/144),Math.floor(z/144)].join()
function block(x,z){
 const k=key(x,z)
 if(!streets.has(k))streets.set(k,{mesh:new Model(),instances:[]})
 const tile=streets.get(k)
 tile.solids??=[]
 return tile
}
function occupied(x,z,pad){
 for(const lot of lots.get(key(x,z))||[]){
   const [u,v]=lot.local(x,z)
   if(lot.parts.some(([l,t,r,b])=>u>l-pad&&u<r+pad&&v>t-pad&&v<b+pad))return true
 }
 // Older unfitted houses and other structures in the same district.
 return geo.local(x,z).homes.some(([u,v,w,d])=>(x-u)**2+(z-v)**2<(Math.hypot(w,d)*.5+pad)**2)
}
const onNorthLine=new Set([4003,3995,...grantwoodPosts.values()])
const old=[...lane.hardware,...pinePoles,...schoolPoles]
const walls=[...railProps,...pineWalls,...yardSolids]
const roads=new Set(district.homes.map(h=>h.road))
export const furniture=[],spans=[]
// The 2009 fixture inventory predates the roundabout. Its pole
// locations include what is now a pedestrian island.
for(const [id,type,x,z] of records){
 if(onNorthLine.has(id))continue // Continuous line in north-utilities.
 if(Math.hypot(x+353.53,z-937.95)<48)continue
 const q=geo.nearest(x,z,1)
 if(!q||!roads.has(q.name)||q.d>12||q.d<3.5)continue
 const gap=curbGap(x,z),near=([u,v],d)=>(u-x)**2+(v-z)**2<d*d
 if(gap<1.12||gap>6.25||sidewalk(x,z,.54)||onPaving(x,z,.65)||occupied(x,z,1.55))continue
 if(old.some(([n,,u,v])=>id===n||near([u,v],8))||furniture.some(p=>near([p[2],p[3]],11)))continue
 if(lamps.some(p=>near(p,9))||trees.some(p=>near(p,3.5)))continue
 if(walls.some(b=>near(b,Math.hypot(b[2],b[3])*.5+.63)))continue
 furniture.push([id,type,x,z,Math.atan2(q.z-z,q.x-x),q.name])
}
// Short, approximately parallel, same-side runs. One connection at most
// in either direction, with no aerial shortcut across a bend or roof.
const poles=furniture.filter(p=>p[1]!=='LIGHT')
const links=[],used=new Set()
for(let i=0;i<poles.length;i++)for(const b of poles.slice(i+1)){
 const a=poles[i],dx=b[2]-a[2],dz=b[3]-a[3],d=Math.hypot(dx,dz)
 if(a[5]!==b[5]||d>60||d<14||Math.cos(a[4]-b[4])<.75)continue
 const across=p=>Math.cos(p[4])*dx+Math.sin(p[4])*dz
 if(Math.abs(across(a))>.43*d||Math.abs(across(b))>.43*d)continue
 const side=p=>Math.sign(Math.cos(p[4])*dz-Math.sin(p[4])*dx)
 links.push({a,b,d,start:a[0]+':'+side(a),end:b[0]+':'+(-side(b))})
}
for(const {a,b,d,start,end} of links.sort((u,v)=>u.d-v.d)){
 if(used.has(start)||used.has(end))continue
 const h=height(a[2],a[3]),k=height(b[2],b[3])
 let clear=true
 for(let step=1;step<Math.ceil(d);step++){
   const t=step/Math.ceil(d),x=a[2]+(b[2]-a[2])*t,z=a[3]+(b[3]-a[3])*t
   const y=h+(k-h)*t+6.58-d*.022*4*t*(1-t)
   if(occupied(x,z,2)||y-height(x,z)<4.65||curbGap(x,z)<-.85){clear=false;break}
 }
 if(clear){spans.push([a[0],b[0]]);used.add(start);used.add(end)}
}
export function install(){
 const taps=new Map()
 for(const [id,type,x,z,angle] of furniture){
    const {mesh:m,solids}=block(x,z),width=type==='LIGHT'?.575:.338
    solids.push([x,z,width,width,angle,[]])
    m.frame(x,height(x,z),z,angle)
    if(type==='LIGHT')lamp(m)
    else{
       utility(m,id,type==='POLE-LT')
       taps.set(id,[-.911,0,.911,0].map((u,i)=>m.point(u,i===3?6.58:10.039,0)))
    }
 }
 overhead(spans,taps,block)
 console.log('Additional street fixtures',furniture.length,'wire spans',spans.length)
}
