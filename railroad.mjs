// Native New England rail corridor. The track bed and signs are scenic.
// A passing train and moving barriers are outside this geometry bake.
import {track,sidings,gates} from './rail-plan.mjs'
import {Model} from '../src/models.js'
import {random,clamp} from '../src/geo.js'
import {height} from './graded-height.mjs'
import {terrainPatch} from './hillside.mjs'
import {protectWalk} from './curb-margins.mjs'
import {raised} from './site-tools.mjs'
import {sidewalk} from './path-clearance.mjs'
import map from './map-native.mjs'
import {lineWidth} from './widths.mjs'
import {geography,project} from '../src/geo.js'
const geo=geography(map)
function curbGap(x,z){
 let best=Infinity
 for(let l of geo.local(x,z).lines)if(l.t>=0){
   const q=project(x,z,l.a,l.b)
   best=Math.min(best,q.d-lineWidth(l,q)/2)
 }
 return best
}
const rnd=random(3791),steel='#57524d',running='#9b9790',iron='#312f2f',timber='#624d3d'
const post='#aeaea7',snow='#ecece2',edge='#625f57',red='#8a241d',grey='#706d66'
const ties=['#483d36','#635548','#5e5042','#423a33','#504739','#63574b']
export const railCells=new Map(),railProps=[],stations=[]
function tile(x,z){
 const key=[Math.floor(x/144),Math.floor(z/144)].join()
 if(!railCells.has(key))railCells.set(key,{mesh:new Model(),solids:[]})
 return railCells.get(key)
}
function obstacle(x,z,w,d,a){
 const row=[x,z,w,d,a,[]]
 tile(x,z).solids.push(row);railProps.push(row)
}
// A tarmac crossing is flush with the road collider. Its visible groove,
// steel and panel edges share that same terrain triangle, including at
// an oblique approach. The rails rise outside the roadway.
function cover(m,poly,h,color){
 terrainPatch(m,poly,h,(m,q)=>{
    if(typeof color==='string')m.tri(...q,color)
    else for(const [x,y,z]of q){
        m.pos.push(x,y,z)
        m.col.push(color,x/3.72,z/3.72)
    }
 })
}
function lineFrame(path,t){
 const [x,z]=path.at(t),[a,b]=path.at(t-.49),[c,d]=path.at(t+.49)
 const yaw=Math.atan2(d-b,c-a),u=Math.cos(yaw),v=Math.sin(yaw)
 return {x,z,yaw,u,v,p:(s,w)=>[x+u*s-v*w,z+v*s+u*w]}
}
function deckInfo(path,offset,h){
 const [lo,hi]=h.deck.map(d=>d+offset)
 // The road approaches in the DEM are incised, so take elevation back
 // from both abutments, then run a continuous grade across the cut.
 const y0=height(...path.at(lo-14)),y1=height(...path.at(hi+12))
 const slope=(y1-y0)/(hi-lo+26),at=t=>y0+(t-lo+14)*slope
 return {lo,hi,at,h}
}
function bridge(path,{lo,hi,at,h},side){
 const {x,z,yaw,p}=lineFrame(path,(lo+hi)*.5),span=hi-lo,Y=at((lo+hi)/2)
 const m=tile(x,z).mesh.frame(x,Y,z,yaw),depth=h.road===4740?1.06:.86
 const flange='#493b33',rust='#6a4832',stain='#756458'
 const width=side?1.93:2.02
 m.box(0,-.052,0,span+.26,.165,width*2,iron)
 for(const s of [-1,1]){
   m.box(0,-depth*.51,s*(width-.28),span+.16,depth,.159,rust)
   m.box(0,-depth+.03,s*(width-.28),span+.22,.14,.413,flange)
   m.box(0,.047,s*(width-.28),span+.26,.122,.448,stain)
   m.box(0,.154,s*(width-.18),span+.33,.153,.229,timber)
   for(let i=.42;i<span;i+=1.54)m.box(i-span/2,-depth*.48,s*(width-.149),.097,depth-.14,.164,flange)
   if(side&&s===1||!side&&h.road===4741&&s===-1)continue
   for(let y of [.59,1.09])m.box(0,y,s*width,span+.38,.063,.055,flange)
   // Exposed plates and rivets under the lip of the girder.
   for(let i=.42;i<span;i+=1.54){
      for(let y of [-.185,-depth+.18]){
        const x=i-span/2
        m.box(x,y,s*(width-.091),.173,.199,.034,stain)
        for(let q of [-1,1])m.ball(x+q*.046,y,s*(width-.072),.025,.026,.02,flange)
      }
   }
   const count=Math.ceil(span/2.1)
   for(let i=0;i<=count;i++)m.box(span*(i/count-.5),.558,s*width,.067,1.135,.082,stain)
 }
 for(let j=.2;j<span;j+=1.47)m.box(j-span/2,-.48,0,.165,.36,width*1.63,iron)
 for(const s of [-1,1]){
   const mid=s*(span/2+.79),[X,Z]=p(mid,0)
   // Retain the fill behind each bearing even where the terrain falls
   // away sharply. Taper the stone return down to the terrain on each side.
   for(let face of [-1,1]){
     const side=face*width
     const A=[mid,.03,side],B=[mid+s*12,-.08,side]
     m.quad(A,B,[B[0],-5.5,side],[mid,-6.8,side],'#57574c')
     m.quad(A,B,[B[0],-.11,side+face*.19],[mid,-.19,side+face*.19],'#827f73')
     const c=side+face*.02
     for(let j=0;j<9;j++){
        let v=.5+(j%2)*.37
        while(v<10){
           const len=.66+rnd()*.83
           m.box(mid+s*(v+len*.5),-.39-j*.48,c,len-.02,.456,.095,['#69685b','#716d5f','#59594f','#736f64'][Math.floor(rnd()*4)])
           v+=len
        }
     }
   }
   const w=1.64
   m.box(mid,-4.1,0,w,7.94,width*2+.41,'#6c685f')
   m.box(mid,-.57,0,w+.22,.88,width*2+.56,'#837b6c')
   m.box(mid,-1.09,0,w+.36,.17,width*2+.62,'#9b9081')
   for(let j=0;j<14;j++){
      let x0=-width-.17
      while(x0<width+.13){
        const a=Math.min(.79+rnd()*.91,width+.17-x0)
        m.box(mid-s*(w/2+.021),-1.38-j*.42,x0+a/2,.116,.397,a-.019,['#777568','#68675e','#6f6b5f','#827f74'][j%4])
        x0+=a
      }
   }
   obstacle(X,Z,w,width*2+.42,yaw)
 }
 // The longer northern span also crosses the river beyond State Street.
 if(h.road===4740){
   for(let s of [-1,1]){
     const mid=lo+17.6-(lo+hi)*.5
     m.box(mid,-8.92,s*1.23,1.2,16.05,1.04,grey)
     m.box(mid,-1.54,0,1.58,.93,4.55,'#77736a')
   }
 }
 return Y-depth-height(h.x,h.z)
}
function build(path,side){
 const own=gates.map(h=>({...h,axis:path.locate(h.x,h.z)})).filter(h=>h.axis.d<(side?5:1))
 const decks=own.filter(h=>h.deck).map(h=>deckInfo(path,h.axis.s,h))
 for(const b of decks){
   const clearance=bridge(path,b,side)
   stations.push({road:b.h.name,clearance,side})
 }
 const N=Math.ceil(path.s/.634),ds=path.s/N
 const rows=[]
 for(let i=0;i<=N;i++){
   const t=i*ds,{x,z,p}=lineFrame(path,t)
   const deck=decks.find(q=>t>=q.lo-14&&t<=q.hi+12)
   const crossing=own.find(h=>!h.deck&&Math.abs(t-h.axis.s)<(h.half+2.49)*Math.hypot(1,h.skew)+1.66)
   const approach=deck?Math.min(clamp((t-deck.lo+14)/11),clamp((deck.hi+12-t)/10)):0
   const bed=deck&&t>deck.lo-1.52&&t<deck.hi+1.52
   const position=(w,lift)=>{
     const [u,v]=p(0,w),base=height(u,v)
     return [u,base+(deck?(deck.at(t)-base)*approach:0)+lift,v]
   }
   rows.push({x,z,t,p,bed,crossing,position})
 }
 for(let i=1;i<rows.length;i++){
   const a=rows[i-1],b=rows[i],m=tile(a.x,a.z).mesh.frame()
   const quad=(l,r)=>[a.p(0,l),a.p(0,r),b.p(0,r),b.p(0,l)]
   const surface=(l,r,h,c)=>cover(m,quad(l,r),h,c)
   const ribbon=(l,r,y,Y,c)=>m.quad(a.position(l,y),a.position(r,Y),b.position(r,Y),b.position(l,y),c)
   const guard=quad(-2.31,2.31).flatMap(([x,z])=>[x,0,z])
   protectWalk(guard,0);protectWalk([...guard.slice(6),...guard.slice(0,3)],0)
   if(a.crossing||b.crossing){
      surface(-1.42,1.42,.028,'#555657')
      surface(-.625,.625,.031,'#61605e')
      if(i%4===0)cover(m,[a.p(0,-1.4),a.p(0,1.4),a.p(.042,1.4),a.p(.042,-1.4)],.034,iron)
      for(const f of [-1,1]){
         const w=f*.75
         surface(w-.131,w+.131,.036,iron)
         surface(w-.046,w+.046,.044,running)
      }
      continue
   }
   if(!a.bed&&!b.bed){
      ribbon(-2.16,-1.29,-.047,.102,grey)
      ribbon(1.29,2.16,.102,-.047,grey)
      ribbon(-1.33,1.33,.094,.094,'#817b70')
   }
   const slab=(q,d,w,y)=>{const [x,z]=q.p(d,w);return [x,q.position(w,y)[1],z]}
   const c=ties[Math.floor(rnd()*ties.length)]
   m.quad(slab(a,.16,-1.313,.151),slab(a,.16,1.313,.151),slab(b,-.22,1.313,.151),slab(b,-.22,-1.313,.151),c)
   for(const f of [-1,1]){
     const u=f*.75
     ribbon(u-.094,u+.094,.157,.157,iron)
     ribbon(u-.074,u-.035,.157,.283,steel)
     ribbon(u+.035,u+.074,.283,.157,steel)
     ribbon(u-.045,u+.045,.284,.284,running)
   }
 }
}
build(track,false)
for(const q of sidings)build(q,true)
// Cut the sign blades on the diagonal in the face plane. The letters are
// original geometry using the same bundled type as the school entrances.
function blade(m,text,angle,y,z,w){
 const q=new Model(),c=Math.cos(angle),s=Math.sin(angle)
 q.box(0,0,0,w,.237,.055,snow)
 const words=text.split(' ')
 if(words.length===2){
    raised(q,words[0],-.482,-.079,0,.602,.158,iron,32)
    raised(q,words[1],.482,-.079,0,.641,.158,iron,32)
 }else raised(q,text,0,-.076,0,1.45,.152,iron,34)
 for(let j=0;j<q.pos.length;j+=3){
    const u=q.pos[j],v=q.pos[j+1]
    m.pos.push(...m.point(u*c-v*s,y+u*s+v*c,z+q.pos[j+2]))
    m.col.push(q.col[j],q.col[j+1],q.col[j+2])
 }
}
function lens(m,u,y,z,r){
 const ring=(k,d,v)=>[u+Math.cos(k*Math.PI/10)*d,y+Math.sin(k*Math.PI/10)*d,z+v]
 for(let j=0;j<20;j++){
   m.tri([u,y,z],ring(j,r,0),ring(j+1,r,0),'#141719')
   m.tri([u,y,z+.035],ring(j,r*.51,.032),ring(j+1,r*.51,.032),'#551c1b')
   if(j<12)m.quad(ring(j-1,r*.58,.023),ring(j,r*.58,.023),ring(j,r*.59,.24),ring(j-1,r*.59,.24),'#212427')
 }
 m.rod([u,y,z-.185],[u,y,z-.018],.083,.133,iron,12)
}
for(const h of gates){
 if(h.deck)continue
 for(const sign of [-1,1]){
   const gate=h.control.includes('Gates')
   const near=sign>0?h.marks?.[0]:h.marks?.[1]
   const setback=Math.max(5.3,(h.half+1.63)*h.skew*-1+4.38)
   let fitted
   for(let shift of [0,-.6,.65,-1.1,1.4,-2.19,-2.63,2.52,3.41,5.1,6.7,8.4])for(let b of [1.36,1.87,2.64,3.6]){
      const offset=h.half+b,space=Math.max(setback,near?Math.abs(near[2])-.47:6.6)
      const t=h.t-sign*(space+shift),[x,z]=h.route.at(t,offset*sign)
      if(track.locate(x,z).d<2.9||sidewalk(x,z,.69)||curbGap(x,z)<1.06)continue
      const a=h.route.at(t),d=h.route.at(t+sign)
      fitted??={x,z,angle:Math.atan2(d[0]-a[0],a[1]-d[1]),t}
   }
   if(!fitted)throw Error('Signal location '+h.name)
   const {x,z,angle}=fitted,m=tile(x,z).mesh.frame(x,height(x,z),z,angle)
   const base=gate?.57:.4
   obstacle(x,z,base,base,angle)
   m.box(0,-.106,0,base+.17,.47,base+.19,'#847f74')
   m.box(0,.223,0,base,.178,base,edge)
   m.rod([0,.155,0],[0,4.68,0],.093,.068,post,12)
   m.box(0,1.24,.092,.134,1.71,.024,snow)
   m.rod([-.672,2.87,.076],[.672,2.87,.076],.054,.054,iron,9)
   m.box(0,2.88,0,.24,.24,.33,grey)
   for(const f of [-1,1]){
      for(const y of [.32,2.74,3.28,4.16])m.box(.082*f,y,0,.051,.094,.19,steel)
      lens(m,.48*f,2.88,.262,.336)
   }
   blade(m,'RAIL ROAD',.544,3.96,.127,1.79)
   blade(m,'CROSSING',-.544,3.96,.231,1.79)
   m.rod([0,4.56,0],[0,4.74,0],.136,.136,iron,12)
   m.rod([0,4.74,0],[0,4.86,0],.136,.048,iron,12)
   if(gate){
      m.box(0,1.13,0,.51,.787,.566,'#99998c')
      m.rod([-.61,1.13,.02],[.18,1.13,.02],.147,.142,grey,10)
      for(let i=0;i<12;i++)m.box(-.548,1.44+.397*i,.015,.127,.399,.131,i%2?red:snow)
      m.box(-.54,.729,.037,.22,.716,.16,steel)
   }
   stations.push({road:h.name,code:h.code,x,z,gate})
 }
}
export const railway={cells:railCells.size,metres:track.s,triangles:[...railCells.values()].reduce((n,c)=>n+c.mesh.pos.length/9,0),records:stations}
