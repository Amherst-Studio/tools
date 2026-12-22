// Rebuild the town's mapped yard details on the live 3 m grade. Styles,
// materials, wall heights and plant species are original interpretations.
import {wall1014} from './field/ridge/wall.mjs'
import green from '../src/valley-green.json' with {type:'json'}
import {onFrontage} from './frontage-surfaces.mjs'
import pleasant from '../src/pleasant-fronts.json' with {type:'json'}
import yards from '../src/gable-yards.json' with {type:'json'}
import pine from '../src/pine-fronts.json' with {type:'json'}
import {plantingKit} from './bed-plants.mjs'
import {Model} from '../src/models.js'
import {random,project,inside} from '../src/geo.js'
import {curbGap,lots} from './house-sites.mjs'
import {height} from './graded-height.mjs'
import {terrainPatch} from './hillside.mjs'
import {protectWalk} from './curb-margins.mjs'
import {sidewalk} from './path-clearance.mjs'
const used=new Set(pine.flatMap(p=>p.walls.map(q=>q[0])))
const stone=['#706e60','#8a8275','#88887c','#80786b','#655e56','#756e69']
const tiles=new Map(),near=new Map(),barriers=[]
const key=(u,v)=>[Math.floor(u/144),Math.floor(v/144)].join()
function tile(u,v){
 const k=key(u,v)
 if(!tiles.has(k))tiles.set(k,{mesh:new Model(),solids:[],plants:[]})
 return tiles.get(k)
}
function distance(x,z,t){
 if(inside(x,z,t.flat))return 0
 let d=Infinity
 for(let i=0;i<3;i++)d=Math.min(d,project(x,z,t.p[i],t.p[(i+1)%3]).d)
 return d
}
export function onPaving(x,z,pad=.5){
 return near.get([Math.floor(x/5),Math.floor(z/5)].join())?.some(t=>distance(x,z,t)<pad)||false
}
function oldApproach(u,v){
 if(onFrontage(u,v,.82))return true
 return lots.get(key(u,v))?.some(h=>h.drive&&h.drive.line.some(([x,z,w])=>{
   const [a,b]=h.world(x,z)
   return Math.hypot(a-u,b-v)<w+.85
 }))
}
let hard=0
for(const [fid,kind,tris]of yards.surfaces){
 const street=kind==='DRIVE-PAV',earth=kind==='DRIVE-UNP',join=kind==='JOIN'
 const slot=street?-2:earth?-27:-17
 const raise=street?.036:earth?.034:join?.044:.038
 for(const pts of tris){
    const xs=pts.map(a=>a[0]),zs=pts.map(a=>a[1])
    const x=(xs[0]+xs[1]+xs[2])/3,z=(zs[0]+zs[1]+zs[2])/3
    if(oldApproach(x,z))continue
    const t={street,flat:pts.flat(),p:pts.map(([x,z])=>({x,z}))}
    for(let i=Math.floor((Math.min(...xs)-1.2)/5);i<=Math.floor((Math.max(...xs)+1.2)/5);i++)
     for(let j=Math.floor((Math.min(...zs)-1.2)/5);j<=Math.floor((Math.max(...zs)+1.2)/5);j++){
       const k=[i,j].join()
       if(!near.has(k))near.set(k,[])
       near.get(k).push(t)
     }
    terrainPatch(tile(x,z).mesh.frame(),pts,raise,(m,tri)=>{
       const k=m.pos.length
       for(let [u,y,v]of tri){
          m.pos.push(u,y,v)
          // Separate from apron UVs and height to keep the mouths stable.
          if(street)m.col.push(slot,u/5.11,v/4.37)
          else if(earth)m.col.push(slot,u/3.42,v/3.42)
          else m.col.push(slot,(.8*u+.6*v)/3.41,(.8*v-.6*u)/3.41)
       }
       protectWalk(m.pos,k)
       hard++
    })
 }
}
let length=0
const records=new Set()
for(const [fid,kind,points]of [...yards.fences,...pleasant.bounds,...green.fences]){
 const hedge=kind==='HEDGE',rail=kind==='FENCE'
 if(!rail&&!hedge&&used.has(fid))continue
 const rnd=random(fid*23717+61)
 const dark=!!(fid%3),paint=dark?'#766048':'#cbc5b3',end=dark?'#8b7964':'#dfdaca'
 const top=hedge?.8+rnd()*.53:rail?.84+rnd()*.23:kind==='RETWALL'?.45+rnd()*.32:.59+rnd()*.14
 for(let leg=1;leg<points.length;leg++){
    const [x,z]=points[leg-1],[u,v]=points[leg],d=Math.hypot(u-x,v-z)
    if(d<.21)continue
    const steps=Math.ceil(d/(hedge?1.41:2.23)),w=d/steps,a=Math.atan2(v-z,u-x)
    for(let j=0;j<steps;j++){
       const t=(j+.5)/steps,X=x+t*(u-x),Z=z+t*(v-z)
       if(curbGap(X,Z)<1.16||oldApproach(X,Z)||sidewalk(X,Z,.71)||onPaving(X,Z,.55))continue
       const {mesh:m,solids,plants}=tile(X,Z)
       const base=height(X,Z)
       m.frame(X,base,Z,a)
       const rise=q=>height(X+q*Math.cos(a),Z+q*Math.sin(a))-base
       let b=rise(-w/2),c=rise(w/2)
       records.add(kind+'-'+fid);length+=w
       if(hedge){
         for(let i=0;i<2;i++){
           const dx=(i-.5)*w*.5,x1=X+Math.cos(a)*dx,z1=Z+Math.sin(a)*dx
           plants.push([6+(fid+i+j)%3,x1,height(x1,z1)-.11,z1,a+.56*rnd(),.21+rnd()*.06,.103*top+.017*rnd(),.18+rnd()*.047])
         }
         continue
       }
       const box=[X,Z,w,rail?.156:.412,a,[]]
       solids.push(box);barriers.push(box)
       // Retain all 18 original collision spans. Reconstruct the visible
       // stone course from the unsimplified 34-point line on Cherry Lane.
       if(fid===1014&&kind==='RETWALL'&&points[0][0]===470.59&&points[0][1]===-1334.367){
          if(leg===1&&j===0)wall1014(m)
          continue
       }
       if(rail){
          // Rails follow both ends of the grade, with vertical posts.
          for(let y of [.32,top-.14])m.rod([-w*.5,b+y,0],[w*.5,c+y,0],.058,.058,paint,4)
          for(let s of j===steps-1?[-1,1]:[-1]){
             const y=s<0?b:c
             m.box(s*w*.5,y+top*.5-.065,0,.128,top+.20,.128,paint)
             m.box(s*w*.5,y+top+.041,0,.156,.056,.156,end)
          }
          if(!dark&&w>.44){
            const count=Math.ceil(w/.187)
            for(let i=0;i<count;i++){
               const q=w*((i+.5)/count-.5),y=b+(c-b)*((i+.5)/count)
               m.box(q,y+top*.54,.071,.105,top*.91,.041,paint)
            }
          }
       }else{
          const depth=.26+Math.max(0,-b,-c)
          m.box(0,(top-depth)*.5-.046,0,w,top+depth-.127,.314,'#4a4741')
          for(let k=0;k<4;k++){
            const cap=k===3,dy=top/4
            for(let left=-w/2;left<w/2-.025;){
               const len=Math.min(w/2-left,(cap?.53:.28)+rnd()*.465)
               m.box(left+len/2,top-dy*(k+.5),0,len-.012,dy-.012,cap?.48:.357+.064*rnd(),stone[Math.floor(rnd()*stone.length)])
               left+=len
            }
          }
       }
    }
 }
}
export const yardSolids=barriers,yardTiles=tiles
export const totals={hard,barriers:barriers.length,records:records.size,length:+length.toFixed(1),tiles:tiles.size}

function driveway(x,z){
 return near.get([Math.floor(x/5),Math.floor(z/5)].join())?.some(t=>t.street&&distance(x,z,t)<.22)
}
// Driveways are mapped. Garage doors are fitted, never address records.
// Reserve the front entry before looking for a bay against a paved wing.
export function overheadBay(h,e,solid){
 let best
 for(const [i,p]of solid.entries()){
   const [l,t,r,v,axis,mid,top,pitch]=p
   const ground=u=>height(...h.world(u,v))-h.base
   if(r-l<3.52||v<-.5||i===e.i&&r-l<8)continue
   for(let u=l+1.76;u<r-1.75;u+=.22){
     if(i===e.i&&Math.abs(u-e.u)<3.8)continue
     if(i===e.i&&u>e.l&&u<e.r&&Math.abs(u-e.u)<6.24)continue
     if(solid.some(([a,b,c,d])=>d>v+.13&&u>=a-1.87&&u<=c+1.87))continue
     if(Math.abs(ground(u-1.48)-ground(u+1.48))>.29)continue
     if(top-pitch*(axis?Math.abs(mid-u)+1.67:Math.abs(mid-v))-ground(u)<2.57)continue
     if(![.39,1.72,3.05].every(s=>[-1.2,0,1.2].every(dx=>driveway(...h.world(u+dx,v+s)))))continue
     const score=-Math.abs((r+l)*.5-u)+(i>0?2.8:0)
     if(!best||score>best.score)best={u,v,score,width:2.79,wing:h.parts[i]}
   }
 }
 return best
}
const bark=(m,t)=>{for(const [x,y,z]of t){m.pos.push(x,y,z);m.col.push(-27,x/3.29,z/3.29)}}
export const accents={bays:0,beds:0,hostas:0,blossoms:0}
export function frontBeds(m,h,{entry,opening}){
 if(opening?.wing)accents.bays++
 const rng=random(h.id*85027+191),{edgeStone,hosta,hydrangea}=plantingKit(rng,11,4)
 const forward=h.world,door=entry.u
 const allowed=(u,v,i)=>{
   if(h.townStructure===3496&&i===0&&Math.abs(u+6.22)<1.97)return false
   if(h.annex){
     const {part:[l,t,r,b],angle}=h.annex,c=Math.cos(angle),s=Math.sin(angle)
     const a=c*u+s*v,d=c*v-s*u
     if(a>l-.74&&a<r+.74&&d>t-.74&&d<b+.74)return false
   }
   if(!entry.side&&Math.abs(u-door)<1.8&&Math.abs(v-entry.d)<4.6)return false
   if(opening&&!opening.side&&Math.abs(opening.u-u)<2.11)return false
   if(h.parts.some(([a,b,c,d],k)=>k!==i&&u>a-.61&&u<c+.61&&v>b-.45&&v<d+.52))return false
   const [x,z]=forward(u,v)
   return !onFrontage(x,z,.7)&&!onPaving(x,z,.59)&&curbGap(x,z)>1.54&&!sidewalk(x,z,.54)
 }
 // Low beds under the first-storey windows. Keep openings free all the
 // way out to the last step, especially on hillside walkouts.
 for(const [i,[l,t,r,b]]of h.parts.entries()){
    if(b<.1||r-l<2.5||i>2)continue
    const n=Math.max(3,Math.round((r-l-.47)/.47)),stride=(r-l-.47)/n
    const clump=rng()<.6,flower=Math.floor(rng()*5)
    const edge=u=>b+1.39+.17*Math.sin(u*1.31)+.115*Math.cos(u*.68)
    let last=-1
    for(let j=0;j<n;j++){
       const a=l+.235+j*stride,d=a+stride,u=(a+d)/2,v=edge(u)
       if(![.33,.97,v-b].every(off=>allowed(u,b+off,i)))continue
       const p=forward(a,edge(a)),q=forward(d,edge(d))
       m.frame()
       terrainPatch(m,[forward(a,b+.08),p,q,forward(d,b+.08)],.023,bark)
       edgeStone(m,...forward(u,v),h.yaw+Math.atan2(edge(d)-edge(a),stride),stride-.011)
       if(last+1!==j||last===-1)accents.beds++
       last=j
       if((h.id+j)%3===0){
          hosta(m,...forward(u,v-.28),.37+.21*rng(),!clump)
          accents.hostas++
       }
       if(clump&&(h.id+j)%10===2){
          hydrangea(m,...forward(u,v-.52),.37+rng()*.23,flower)
          accents.blossoms++
       }
    }
 }
}
