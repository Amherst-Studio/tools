// A surveyed strip from East Pleasant to High. Work in metres along the
// revised centerline. Both sides of a tile boundary evaluate the same section.
import plan from '../src/chestnut-fronts.json' with {type:'json'}
import map from './map-native.mjs'
import {clamp,mix} from '../src/geo.js'
import {Model} from '../src/models.js'
import {utility,overhead} from './lane-walks.mjs'
import {edgeWidth} from './widths.mjs'
import {height} from './graded-height.mjs'
import {plane} from './site-tools.mjs'
import {protectWalk} from './curb-margins.mjs'

// A selection of wider, long private approaches. Park well inside the
// lot, away from through lanes, the public walk, and the porch route.
const occupants=new Map([[3160,44],[3137,47],[3128,48],[3141,45],[3147,49],[3114,46],[3110,45],
    [3117,44],[3099,46],[3120,48],[3097,44],[3108,49],[3080,46],[3049,47],[3035,44]])
export const chestnut=map.roads.filter(r=>r[1]>=0)[857][2]
const v=chestnut,stations=[0],legs=[],normals=[]
for(let i=2;i<v.length;i+=2){
 const a=v[i]-v[i-2],b=v[i+1]-v[i-1],l=Math.hypot(a,b)
 stations.push(stations.at(-1)+l)
 legs.push([a/l,b/l])
}
for(let i=0;i<stations.length;i++){
 const [a,b]=legs[Math.max(i-1,0)],[c,d]=legs[Math.min(i,legs.length-1)]
 const m=1+a*c+b*d
 normals.push([-(b+d)/m,(a+c)/m])
}
function frame(s){
 const k=Math.max(1,stations.findIndex(d=>d>=Math.min(s,stations.at(-1))))
 const f=(s-stations[k-1])/(stations[k]-stations[k-1])
 const [x,z]=[0,1].map(i=>mix(v[2*k+i-2],v[2*k+i],f))
 const [nx,nz]=[0,1].map(i=>mix(normals[k-1][i],normals[k][i],f))
 return {x,z,nx,nz,r:edgeWidth(1,v,2*k,f)/2+.065,at:t=>[x+nx*t,z+nz*t]}
}
const ramps=plan.drives.map(([id,side,rows])=>{
 const [s,w]=rows[0]
 return {id,side,rows,s,w,half:w/2+.34}
})
export const yardParking=ramps.filter(t=>occupants.has(t.id)&&t.rows.length>=3).map(({id,rows,side})=>{
 const [s,,d]=rows[1]
 return [occupants.get(id),...frame(s).at(side*d)]
})
const hasWalk=(s,side)=>s<628?side===1:side===-1
// Ease the plow lines between measured stations and keep a continuous
// grass margin wide enough for the pole line. Separate the two banks.
const walks=plan.walks.filter(([d,w,id])=>d>10&&d<839&&(id===157||w<7))
function section(s,side,r){
 const walk=hasWalk(s,side)
 let center=5.54,id=null
 if(walk){
   let low,high
   for(const a of walks){
      if((side===-1)!==(a[2]===157))continue
      if(a[0]<=s)low=a
      else {high=a;break}
   }
   low??=high;high??=low
   center=mix(low[1],high[1],clamp((s-low[0])/Math.max(.1,high[0]-low[0])))
   id=low[2]
 }
 const width=walk?1.46:0
 const edge=walk?Math.max(1.07,center-r-width/2):.32
 let gap=99
 for(const t of ramps)if(t.side===side)gap=Math.min(gap,Math.abs(t.s-s)-t.half)
 // Low returns at the entrances of the cross streets.
 const end=Math.min(Math.abs(s-73)-4.6,Math.abs(s-170)-4.6,Math.abs(s-52)-3.5,s-7)
 const bend=clamp((s-598)/12)*clamp((663-s)/11)
 const cut=clamp(Math.min(gap,side===1?end:99)/1.26)
 const high=mix(walk?.106:.061,.142,bend)
 return {id,width,edge,walk,h:mix(.032,high,cut*cut*(3-2*cut)),gap}
}
export function chestnutProfile(sign,A,B){
 for(let p of [A,B])if(!p.chestnut){
   const q=section(p.dist,sign,frame(p.dist).r)
   Object.assign(p,q,{chestnut:true})
 }
}
// Driveway surfaces use their own terrain-clipped mesh. They meet the
// curb lip flush. The walking strip continues over them at a lower grade.
export function chestnutFronts(blocks,occupied){
 const models=new Map()
 function block(x,z){
   const key=[Math.floor(x/144),Math.floor(z/144)].join()
   if(!blocks.has(key))blocks.set(key,{mesh:new Model(),instances:[]})
   const b=blocks.get(key)
   if(!models.has(key)){b.mesh.frame();models.set(key,b)}
   return b
 }
 function pave(m,points,kind,id){
   plane(points,poly=>{
      for(let k=2;k<poly.length;k++){
         const tri=[poly[0],poly[k-1],poly[k]]
         const [[x,z],[u,t],[a,b]]=tri,area=(u-x)*(b-z)-(t-z)*(a-x)
         if(Math.abs(area)<.0000001)continue
         if(area>0)tri.reverse()
         const j=m.pos.length
         for(const [x,z,h]of tri){
            m.pos.push(x,height(x,z)+h,z)
            m.col.push(kind,(.8*x+.6*z)/5.19+id*.13,(-.6*x+.8*z)/5.19)
         }
         protectWalk(m.pos,j)
      }
   })
 }
 let footprint=0
 for(const {id,side,s,half,w,rows}of ramps){
   const {x,z}=frame(s),m=block(x,z).mesh
   const ring=(station,width,radius,h)=>[-1,1].map(k=>{
      const u=station+k*width/2,f=frame(u)
      return [...f.at(side*(typeof radius==='function'?radius(f,u):radius)),h]
   })
   const join=(a,b,kind=-2)=>pave(m,[a[0],a[1],b[1],b[0]],kind,id)
   const walk=hasWalk(s,side)
   let start=ring(s,half*2+.28,f=>f.r+.228,.029)
   let last=ring(s,w,(f,u)=>f.r+(walk?section(u,side,f.r).edge+.06:1.03),.024)
   join(start,last,id===3108?-3:-2)
   if(walk)last=ring(s,w,(f,u)=>{
       const q=section(u,side,f.r)
       return f.r+q.edge+q.width-.08
   },.023)
   // Stay clear of the current building footprints if the historic
   // pavement extended beyond the modelled garage.
   const strip=rows.slice(1)
   if(!strip.length)strip.push([s,w,10.5])
   for(const [mid,span,r]of strip){
      const width=Math.min(span,w+1.4)
      const end=ring(mid,width,r,.023)
      if([...end,frame(mid).at(side*r)].some(([x,z])=>occupied(x,z)))break
      join(last,end,id===3137?-27:-2);last=end;footprint++
      if(r===14&&occupants.has(id)){
         const [a,,D]=rows[1]
         const [X,Z]=frame(a).at(side*D)
         const [u,v]=frame(mid).at(side*r)
         const dx=u-X,dz=v-Z,angle=Math.atan2(dx,-dz)+(id%3===1?Math.PI:0)
         const size=.918+(id%5)*.014
         let good=true
         for(const side of [-1,1])for(let t=-2.65;t<=2.8;t+=.64){
            const x=X+t*Math.sin(angle)+side*1.16*Math.cos(angle)
            const z=Z-t*Math.cos(angle)+side*1.16*Math.sin(angle)
            if(occupied(x,z))good=false
         }
         if(good)block(X,Z).instances.push([occupants.get(id),X,height(X,Z)+.012,Z,angle,size,1,size])
      }
   }
 }
 const poles=new Map(),chain=[]
 for(const [fid,type,x,z,a]of schoolPoles){
    const b=block(x,z),m=b.mesh
    ;(b.solids??=[]).push([x,z,.338,.338,a,[]])
    m.frame(x,height(x,z),z,a)
    utility(m,fid,type==='POLE-LT')
    poles.set(fid,[-.911,0,.911,0].map((u,i)=>m.point(u,i===3?6.58:10.039,0)))
    chain.push(fid)
 }
 overhead([chain],poles,block)
 console.log('Chestnut',ramps.length,'aprons',footprint,'lot sections',poles.size,'utility poles')
}

function placePoles(){
 const out=[]
 for(const [s,sign,fid,type]of plan.poles){
    // Fit a slender pole in the verge instead of through the path.
    // Exclude the compound landing, return and drive tapers.
    if([10121,10303].includes(fid))continue
    const offset=({10305:1.4,10255:1.17,10257:-.86,10220:-.64})[fid]||0
    const t=s+offset,f=frame(t),q=section(t,sign,f.r)
    const d=q.walk?Math.min(q.edge-.37,.74):.95
    if(q.gap<.44)throw Error('Check driveway at pole '+fid+' '+q.gap)
    const [x,z]=f.at(sign*(f.r+d)),a=Math.atan2(f.z-z,f.x-x)
    out.push([fid,type,x,z,a])
 }
 return out
}
export const schoolPoles=placePoles()
