// TOA09 3515. Preserve each registered deck, path, pad and contact.
// Thresholds, footing dimensions, stair runs, rail design and finishes
// are estimates. Reuse the scored concrete and timber vocabulary at 3528.
import {height} from '../../../scripts/graded-height.mjs'
import {plane} from '../../../scripts/site-tools.mjs'

const top=.420,run=.280,half=.560,apron=.014
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
const dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])
const timber=['#927057','#9a795d','#967357','#a07d60','#8c6950']
const stain='#805d45',cap='#ac8964',shade='#644b3c'
const samples=(a,b)=>Array.from({length:65},(_,i)=>height(...mix(a,b,i/64)))

// Work from the bottom edge at the actual terrain, including crossfall.
// At 3820 the difference across the toe alone exceeds eight centimetres.
function profile(base,level,n){
 const low=Math.min(...base),high=Math.max(...base)
 const drop=Math.max((level-base[32])/n,(level-low-.1745)/(n-1))
 const min=level-(n-1)*drop-high,max=level-(n-1)*drop-low
 if(drop<=.175&&min>=.085&&max<=.175)return {drop,min,max}
}
export function layout3515(record){
 const {structure,anchor:[x,y,z],yaw:a,attached,pad}=record
 if(structure!==3515||x!==141.8||z!==-406.5||attached.length!==12||pad.id!==2363)
   throw Error('Review 3515 registration')
 const c=Math.cos(a),s=Math.sin(a)
 const xy=(u,v)=>[x+c*u-s*v,z+s*u+c*v]
 const local=([X,Z])=>[(X-x)*c+(Z-z)*s,(Z-z)*c-(X-x)*s]
 const get=id=>attached.find(q=>q.id===id)
 const find=id=>get(id).geometry.coordinates[0]
 const decks=[3835,3833,3831,3828,3824,3820].map(id=>{
   const ring=find(id)[0].slice(0,-1)
   const uv=ring.map(local),us=uv.map(q=>q[0]),vs=uv.map(q=>q[1])
   const r=Math.max(...us),u=Math.min(...us),l=Math.min(...vs),h=Math.max(...vs)
   const [wall,v]=get(id).estimatedDeckAccessUV
   if(ring.length!==4||Math.abs(wall-r)>.0003||Math.abs(v-(l+h)/2)>.0003)
     throw Error('Review 3515 deck '+id)
   for(let n=2;n<=9;n++){
     const end=u-(n-1)*run
     const risers=profile(samples(xy(end,v-half),xy(end,v+half)),y+top,n)
     if(risers)return {id,ring,u,r,l,h,v,n,end,...risers}
   }
   throw Error('Review 3515 first step '+id)
 })
 const fronts=[[3321,2,.910,.285],[3322,3,.910,.285],[3255,3,.790,.275]].map(([route,n,landing,tread])=>{
   const {privateWalk:id,wallEndpointIndex:idx}=get(route)
   // Unlike the other two centerlines, 3255 ends at its door.
   const [door,bend,approach]=idx===0?find(route):find(route).slice().reverse()
   const [A,B,C,D]=find(id)[0],length=.5*(dist(A,D)+dist(B,C))
   if(dist(mix(A,B,.5),door)>.085||dist(mix(D,C,.5),bend)>.085)
     throw Error('Review 3515 path ordering '+route)
   const edge=d=>[mix(A,D,d/length),mix(B,C,d/length)]
   const last=landing+tread*(n-1),tie=id===1703?apron:.031
   const risers=profile(samples(...edge(last)).map(k=>k+tie),y+top,n)
   if(length-last<.15||!risers)throw Error('Review 3515 front grade '+id)
   return {route,id,n,door,bend,approach,length,edge,landing,tread,last,tie,...risers}
 })
 return {x,y,z,a,xy,local,find,fronts,decks,pad:pad.geometry.coordinates[0][0].slice(0,-1)}
}

// Six solids per deck. 3824 shares its north edge with a wall return.
// Keep the caps inside even that deck, and leave the stair opening clear.
function rails({u,r,l,h,v,end}){
 const lip=u+.055,north=l+.055,south=h-.055
 return [[lip,north,lip,v-.58],[lip,v+.58,lip,south],
   [lip,north,r-.055,north],[lip,south,r-.055,south],
   [end,v-.58,lip,v-.58],[end,v+.58,lip,v+.58]]
}
export function siteSolids3515(record){
 const {xy,a,decks}=layout3515(record)
 return decks.flatMap(d=>rails(d).map(([u,v,w,t])=>[
    ...xy((u+w)*.5,(v+t)*.5),Math.abs(w-u)+.08,Math.abs(t-v)+.08,a,[]]))
}

function triangle(m,A,B,C,kind){
 const det=(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0])
 if(Math.abs(det)<1e-7)return
 for(const [x,z,h,U,V]of det<0?[A,B,C]:[A,C,B]){
   m.pos.push(x,h,z)
   m.col.push(kind,U,V)
 }
}
function membrane(m,ring,h){
 const [a,b,c,d]=ring.map(([x,z])=>[x,z,h,x/4.75,z/4.75])
 triangle(m,a,b,c,-30)
 triangle(m,c,d,a,-30)
}
// Flat upper treads and the draped connectors use the same UV space.
// Interpolate the UVs with each cut at a terrain edge.
function slab(m,[A,B],[D,C],start,end,flat=false,close=false){
 const scale=.478*Math.min(1,dist(A,D)/dist(A,B))
 const a=[...A,start,.011,.011],b=[...B,start,.011,.489]
 const c=[...C,end,.011+scale,.489],d=[...D,end,.011+scale,.011]
 for(const tri of [[a,b,c],[c,d,a]]){
   if(flat)triangle(m,...tri,-19)
   else plane(tri,poly=>{
     const p=poly.map(([x,z,l,U,V])=>[x,z,height(x,z)+l,U,V])
     for(let i=2;i<p.length;i++)triangle(m,p[0],p[i-1],p[i],-19)
   })
 }
 const wall=(q,r)=>{
   const pt=([x,z,h],base)=>[x,base?height(x,z)-.045:flat?h:height(x,z)+h,z]
   m.quad(pt(r,true),pt(r,false),pt(q,false),pt(q,true),'#958d81')
 }
 // Each step owns its outward riser. Omit the hidden opposing face.
 wall(a,d);wall(c,b)
 if(flat||close)wall(d,c)
}

function walkway(m,outer,{id,n,drop,door,length,edge,landing,tread,last,tie},site){
 const {x,y,z,a,local}=site
 for(let i=0;i<n;i++){
   const h=y+top-i*drop
   slab(m,edge(i===0?0:landing+(i-1)*tread),edge(landing+i*tread),h,h,true)
 }
 const nSlabs=Math.ceil((length-last)/1.4)
 const joint=i=>edge(last+(length-last)*i/nSlabs)
 const lift=i=>tie+(apron-tie)*i/nSlabs
 // Only the last panel of 1714 reaches x>151, outside WalkLift's
 // seven-metre halo of (0,-3). Give the entire apron to (1,-3).
 for(let i=0;i<nSlabs;i++)slab(id===1714?outer:m,joint(i),joint(i+1),lift(i),lift(i+1))
 const [U,V]=local(door)
 m.frame(x,y,z,a)
 m.box(U+.073,top+.010,V,.142,.020,1.105,'#756551')
 m.box(U+.129,top+.021,V,.019,.004,1.085,'#b3aa9c')
 m.frame()
}

function rear(m,d,site,detail){
 const {u,r,l,h,v,n,drop,ring,id}=d,{xy,y}=site
 const w=r-u,span=h-l
 if(detail){
   membrane(m,ring,y+top)
   m.box((r+u)/2,top-.105,v,w-.035,.2,span-.03,shade)
   m.box(u+.026,top-.102,v,.042,.164,span,stain)
   m.box(r-.081,top+.01,v,.156,.020,w>1?1.88:1.72,'#736755')
   const rows=Math.round(span/.147)
   for(let i=0;i<rows;i++)m.box((r+u)/2,top-.008,l+span*(i+.5)/rows,
       w,.024,span/rows-.004,timber[(id+3*i)%5])
 }else m.box((r+u)*.5,top-.102,v,w,.212,span,stain)
 // Preserve the individual step silhouette and the same nose positions
 // at distance, with no second set of contacts.
 for(let i=1;i<n;i++){
   const out=u-run*i,back=out+run,H=top-drop*i
   const tint=timber[(i+id)%5],left=v-half,right=v+half
   const base=H-drop-(i===n-1?.055:.015)
   if(detail){
     membrane(m,[xy(out,left),xy(out,right),xy(back,right),xy(back,left)],y+H)
     m.box((out+back)/2,H-.021,v,run,.05,2*half,tint)
     m.box(out+.037,(H-.019+base)/2,v,.032,H-.019-base,1.09,stain)
   }else{
     const A=[out,H+.004,left],B=[out,H+.004,right],C=[back,H+.004,right],D=[back,H+.004,left]
     const L=[out,base,left],R=[out,base,right]
     m.quad(A,B,C,D,tint);m.quad(L,R,B,A,stain)
     m.tri(L,A,D,shade);m.tri(R,C,B,shade)
   }
 }
 const posts=new Set()
 for(const [u0,v0,u1,v1]of rails(d)){
   const stairs=u0<u
   const a=[u0,top+.951-(stairs?(n-1)*drop:0),v0],b=[u1,top+.951,v1]
   for(const [U,H,V]of [a,b]){
     const key=U+','+V
     if(posts.has(key)||(!detail&&U>u+.056))continue
     posts.add(key)
     const foot=height(...xy(U,V))-y-.054
     m.box(U,(foot+H)*.5,V,.08,H-foot,.08,stain)
     if(detail)m.box(U,H+.021,V,.104,.042,.104,cap)
   }
   if(stairs){
     for(const [o,R]of detail?[[.01,.031],[-.104,.014],[-.982,.066]]:[[.01,.032]]){
       const q=a.slice(),p=b.slice()
       q[1]+=o;p[1]+=o;m.rod(q,p,R,R,o<-.5?shade:cap,detail?6:4)
     }
   }else{
     const w=Math.abs(u1-u0),z=Math.abs(v1-v0)
     for(const [o,t]of detail?[[-.015,.045],[-.832,.057]]:[[-.015,.045]])
       m.box((u0+u1)*.5,b[1]+o,(v0+v1)*.5,w||.074,t,z||.074,cap)
   }
   if(!detail)continue
   const count=Math.ceil(Math.hypot(v1-v0,u1-u0)/.132)
   for(let i=1;i<count;i++){
     const [U,H,V]=mix(a,b,i/count)
     const bottom=stairs?-.964:-.842,upper=stairs?0:-.034
     m.box(U,H+(bottom+upper)/2,V,.036,upper-bottom,.036,'#8c6b52')
   }
 }
}

// Near: use a separate fresh Model as outer, merge it on (1,-3).
// Far: leave outer unspecified so nothing disappears during streaming.
export function site3515(m,record,detail=true,outer=m){
 const site=layout3515(record),{x,y,z,a,fronts,pad,decks}=site
 m.frame();outer.frame()
 for(const front of fronts)walkway(m,outer,front,site)
 // CONC_PAD 2363 has no evidence of an entry or fixture. The measured
 // southern edge follows its own skew; do not extend a sidewalk here.
 slab(m,[pad[0],pad[3]],[pad[1],pad[2]],.024,.024,false,true)
 m.frame(x,y,z,a)
 for(const d of decks)rear(m,d,site,detail)
 m.frame()
}
