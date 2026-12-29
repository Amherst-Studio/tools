import {hasPorch} from './porch-10484.mjs'
import {solids4571} from './field/east/house.mjs'
import {solids4623} from './field/ridge/house.mjs'
import gables from '../src/gable-roofs.json' with {type:'json'}
import village from '../src/village-plan.json' with {type:'json'}
import district from '../src/cushman-roofs.json' with {type:'json'}
import northern from '../src/north-roofs.json' with {type:'json'}
import roofs from '../src/neighborhood-roofs.json' with {type:'json'}
import {mappedDrive,onFrontage} from './frontage-surfaces.mjs'
import map from './map-native.mjs'
import {lineWidth} from './widths.mjs'
import {project,clamp} from '../src/geo.js'
const lines=[]
for(const [name,t,p] of map.roads){
 if(t<0)continue
 for(let k=2;k<p.length;k+=2){
   const a={x:p[k-2],z:p[k-1]},b={x:p[k],z:p[k+1]}
   if(Math.min(a.x,b.x)>1220||Math.max(a.x,b.x)<-1500||Math.min(a.z,b.z)>1120||Math.max(a.z,b.z)<-3350)continue
   lines.push({a,b,name,t,k,path:p})
 }
}
function nearest(x,z,street){
 let best={d:Infinity}
 for(const l of lines){
  if(street&&l.name!==street)continue
  const q=project(x,z,l.a,l.b)
  if(q.d<best.d)best={...q,r:lineWidth(l,q)*.5}
 }
 return best
}
export function curbGap(x,z){
 let d=100
 for(const l of lines){
   if(x<Math.min(l.a.x,l.b.x)-13||x>Math.max(l.a.x,l.b.x)+13||
      z<Math.min(l.a.z,l.b.z)-13||z>Math.max(l.a.z,l.b.z)+13)continue
   const q=project(x,z,l.a,l.b)
   d=Math.min(d,q.d-lineWidth(l,q)*.5)
 }
 return d
}
export const homeAt=new Map(),homeTiles=new Map(),lots=new Map()
function put(map,key,value){
 if(!map.has(key))map.set(key,[])
 map.get(key).push(value)
}
export function plot(h){
 const {x,z,yaw,parts}=h,c=Math.cos(yaw),s=Math.sin(yaw)
 const world=(u,v)=>[x+c*u-s*v,z+s*u+c*v]
 const local=(a,b)=>[(a-x)*c+(b-z)*s,(b-z)*c-(a-x)*s]
 const rects=h.townStructure===4571?solids4571():h.townStructure===4623?solids4623():parts.map(([l,t,r,b])=>[...world((l+r)/2,(t+b)/2),r-l,b-t,yaw,[]])
 // The low fourth roof covers an open porch, not a fourth room.
 if(hasPorch(h))rects.pop()
 if(h.annex){
   const {part:[l,t,r,b],angle}=h.annex
   const a=(l+r)/2,d=(t+b)/2,c=Math.cos(angle),s=Math.sin(angle)
   rects.push([...world(c*a-s*d,s*a+c*d),r-l,b-t,yaw+angle,[]])
 }
 if(h.village===0){
   rects.push([...world(8.716,-7.443),.672,6.034,yaw,[]])
   // Raised cafe terrace plus front landing, clear of both access lanes.
   rects.push([...world(-1.43,-.11),5.54,10.02,yaw,[]],[...world(4.86,13.95),2.53,1.54,yaw,[]])
 }
 const mins=parts.map(p=>p[0]),maxs=parts.map(p=>p[2])
 const gate=h.northern?h.opening:null
 const near=local(...h.near)
 let drive=h.northern||h.loop?null:mappedDrive(h,local)
 if(gate){
   const [start,end]=gate
   const candidates=parts.filter(([l,t,r,b])=>l<=start&&r>=start).sort((a,b)=>b[3]-a[3])
   let wing=candidates[0],bay=wing&&wing[2]-wing[0]>3.7&&wing[3]>-1
   let u=bay?clamp(start,wing[0]+1.8,wing[2]-1.8):start
   if(!bay)u=u<0?Math.min(u,Math.min(...mins)-2.4):Math.max(u,Math.max(...maxs)+2.4)
   let v=bay?wing[3]:0
   let {x:a,z:b,r}=nearest(...world(end,near[1]),h.road)
   let [du,dv]=local(a,b)
   const stop=Math.max(v+1,dv-r+.035)
   const width=bay&&wing[2]-wing[0]>5.85&&u-wing[0]>2.75&&wing[2]-u>2.75?4.92:3.16
   const line=[]
   for(let j=0;j<=32;j++){
     const t=j/32
     const q=u+(du-u)*(3-2*t)*t*t
     const y=v-.36+(stop-v+.36)*t
     const radius=width/2+.13-.32*Math.sin(Math.PI*t)+.59*Math.max(0,t*6-5)**2
     line.push([q,y,radius])
   }
   const [px,pz,size]=line[30]
   const mail=[px+(px>0?-1:1)*(size+.87),pz-.65]
   for(let i=0;i<35&&curbGap(...world(...mail))<1.13;i++)mail[1]-=.19
   if(curbGap(...world(...mail))<1.1)throw Error('Mailbox at road '+h.id)
   drive={wing:bay?wing:null,u,v,width,line,mail}
 }
 return {...h,local,world,rects,drive,nearLocal:near}
}
const firstInfill=roofs.homes.length+northern.homes.length
for(const [index,h] of roofs.homes.concat(northern.homes,gables.homes,district.homes,village.homes).entries()){
 const north=index>=roofs.homes.length
 const infill=index>=firstInfill&&h.village===undefined
 const lot=plot({...h,northern:north,infill,id:h.styleId??(infill?300+index-firstInfill:north?120+(index-roofs.homes.length):index)})
 const key=[Math.floor(h.x/144),Math.floor(h.z/144)].join()
 homeAt.set([h.x,h.z].join(),lot)
 put(homeTiles,key,lot)
 for(let x=Math.floor((h.x-55)/144);x<=Math.floor((h.x+55)/144);x++)
 for(let z=Math.floor((h.z-55)/144);z<=Math.floor((h.z+55)/144);z++)put(lots,[x,z].join(),lot)
}
// Suppress old automatic C-CAP asphalt and tree trunks in the portion
// of each lot occupied by the house and front garden. Preserve alpha and
// all mapped roads, footpaths, water, and the wilder edges of the lots.
// Keep Hearth's property-scale landcover while refitting 4623. The
// calibrated house, 989, 2047 and their walk masks use live geometry.
import priorYard from './field/ridge/yard.json' with {type:'json'}
function yardFrame(h){
 const c=Math.cos(h.yaw),s=Math.sin(h.yaw)
 const local=(x,z)=>[(x-h.x)*c+(z-h.z)*s,(z-h.z)*c-(x-h.x)*s]
 return {...h,local,nearLocal:local(...h.near),drive:{surveyed:true}}
}
const ridgeYard=yardFrame(priorYard)
export const yard=[111,139,67]
export function gardenAt(key,x,z){
 if(onFrontage(x,z,3.2,true))return true
 for(const home of lots.get(key)||[]){
   const lot=home.townStructure===4623&&home.record===ridgeYard.record?ridgeYard:home
   if(lot.village===0)continue
   if(Math.abs(x-lot.x)>54||Math.abs(z-lot.z)>54)continue
   const [a,b]=lot.local(x,z)
   if(b< -17||b>47||Math.abs(a)>24)continue
   if(lot.parts.some(([l,t,r,d])=>a>l-1.55&&a<r+1.55&&b>t-1.55&&b<d+2.8))return true
   if(!lot.drive||b<1)continue
   if(lot.drive.surveyed){if(b<lot.nearLocal[1]-.82&&Math.abs(a)<14.4)return true;continue}
   const path=lot.drive.line
   const t=clamp((b-path[0][1])/(path[32][1]-path[0][1]))
   const i=Math.round(t*32)
   if(Math.abs(a-path[i][0])<path[i][2]+4.6&&b<path[32][1]+2.4)return true
   if(b<lot.nearLocal[1]-.82&&Math.abs(a)<14.4)return true
 }
 return false
}
export function gardensAt(key,i,j,pixels){
 if(!lots.has(key))return
 for(let k=0;k<288*288;k++){
   const a=k*4
   if(pixels[a]!==146||pixels[a+1]!==155||pixels[a+2]!==67)continue
   if(gardenAt(key,i*144+(k%288+.5)/2,j*144+(Math.floor(k/288)+.5)/2))pixels.set(yard,a)
 }
}
export function transformHomes(key,meta){
 const sites=homeTiles.get(key)
 if(!sites)return
 const old=meta[0].length
 meta[0]=meta[0].filter(([id,x,,z])=>id<24||id>43||!homeAt.has([x,z].join()))
 if(old-meta[0].length!==sites.length)throw Error('missing house '+key)
 meta[1]=meta[1].flatMap(box=>homeAt.get([box[0],box[1]].join())?.rects||[box])
}
