// TOA09 private entrances and rear timber decks at 497, building 3528.
// The polygons are surveyed. Floor, thresholds, board and post dimensions,
// stair profiles, finishes and individual doors are interpretations.
import {height} from '../../../scripts/graded-height.mjs'
import {plane} from '../../../scripts/site-tools.mjs'
const deck=.560, timber=['#9b7756','#a38060','#937254','#927053','#a08162']
const stain='#806044', cap='#ae8a65',shade='#5a4533'
const mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t)
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
export function layout3528(record){
 const [x,y,z]=record.anchor,a=record.yaw,c=Math.cos(a),s=Math.sin(a)
 if(record.structure!==3528||x!==152.4||z!==-461.4||record.attached.length!==12)
   throw Error('Review court 3528 contacts')
 const xy=(u,v)=>[x+c*u-s*v,z+s*u+c*v]
 const local=([X,Z])=>[(X-x)*c+(Z-z)*s,(Z-z)*c-(X-x)*s]
 const feature=id=>record.attached.find(q=>q.id===id)
 const find=id=>feature(id).geometry.coordinates[0]
 const decks=[3858,3856,3854,3852,3851,4450].map(id=>{
   // ID 4450 starts on its outer edge. Preserve polygon vertices and
   // derive frame extents independently of ring start or source winding.
   const ring=find(id)[0].slice(0,4),uv=ring.map(local),us=uv.map(q=>q[0]),vs=uv.map(q=>q[1])
   const r=Math.max(...us),u=Math.min(...us),l=Math.min(...vs),h=Math.max(...vs)
   const [wall,v]=feature(id).estimatedDeckAccessUV
   if(Math.abs(wall-r)>.0003||Math.abs(v-(l+h)/2)>.0003)throw Error('Deck axis '+id)
   // Re-evaluate the actual first step on each candidate run. At 3854
   // the ground drops another 64 cm from the edge of the deck.
   for(let n=2;n<=13;n++){
     const end=u-(n-1)*.275
     const base=Math.min(...Array.from({length:17},(_,i)=>height(...xy(end,v-.56+i*.07))))
     const drop=(y+deck-base)/n
     if(drop<=.175)return {id,ring,r,l,u,h,v,n,drop,end}
   }
   throw Error('Review steep bank at deck '+id)
 })
 return {x,y,z,a,xy,find,local,decks}
}
function rails({r,l,u,h,v,n}){
 return [[u+.039,l+.042,u+.039,v-.58],[u+.039,v+.58,u+.039,h-.042],
   [u+.039,l+.042,r-.053,l+.042],[u+.039,h-.042,r-.053,h-.042],
   [u-(n-1)*.275,v-.58,u+.039,v-.58],[u-(n-1)*.275,v+.58,u+.039,v+.58]]
}
export function siteSolids3528(record){
 const {xy,a,decks}=layout3528(record)
 return decks.flatMap(d=>rails(d).map(([u,v,w,t])=>[
   ...xy((u+w)/2,(v+t)/2),Math.abs(w-u)+.079,Math.abs(t-v)+.079,a,[]]))
}
export function site3528(m,record,detail=true){
 const {x,y,z,a,xy,find,local,decks}=layout3528(record)
 const concrete=-19, membrane=-30
 function surface(A,B,C,D,kind){
   const scale=kind===concrete?Math.min(1,distance(A,D)/distance(A,B)):1
   const vals=[[...A,0,0],[...B,0,1],[...C,scale,1],[...D,scale,0]]
   for(const pts of [[vals[0],vals[1],vals[2]],[vals[0],vals[2],vals[3]]]){
     const [[x,z],[u,v],[w,r]]=pts
     if((u-x)*(r-z)>(v-z)*(w-x))pts.reverse()
     for(const [x,z,h,U,V]of pts){
       m.pos.push(x,h,z)
       if(kind===concrete)m.col.push(kind,.011+U*.478,.011+V*.478)
       else m.col.push(kind,x/4.75,z/4.75)
     }
   }
 }
 function concreteBox(A,B,C,D,h){
   const t=[A,B,C,D].map(p=>[...p,y+h])
   surface(...t,concrete)
   m.frame()
   for(let i=0;i<4;i++){
     const [x,z]=t[i],[u,v]=t[(i+1)%4]
     m.quad([u,height(u,v)-.06,v],[u,y+h,v],[x,y+h,z],[x,height(x,z)-.06,z],'#958d80')
   }
 }
 function taper(A,B,C,D,start,end){
   // Run the scores across the walk. Interpolate the original slab UVs
   // when cutting at terrain triangles to avoid false diagonal joints.
   const scale=Math.min(.478,.478*distance(A,D)/distance(A,B))
   const a=[...A,start,0,0],b=[...B,start,0,1],c=[...C,end,1,1],d=[...D,end,1,0]
   for(const tri of [[a,b,c],[c,d,a]])
     plane(tri,poly=>{
       const p=poly.map(([x,z,k,U,V])=>[x,z,height(x,z)+k,U,V])
       for(let i=2;i<p.length;i++){
         const [a,b,c]=[p[0],p[i-1],p[i]]
         if(Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))<1e-7)continue
         const q=[a,b,c]
         if((b[0]-a[0])*(c[1]-a[1])>(b[1]-a[1])*(c[0]-a[0]))q.reverse()
         for(const [x,z,h,U,V]of q){m.pos.push(x,h,z);m.col.push(concrete,U*scale,.011+V*.478)}
       }
     })
   m.frame()
   for(const [q,r] of [[A,D],[B,C]]){
     const pt=([x,z],k)=>[x,height(x,z)+k,z]
     const side=[pt(q,-.045),pt(q,start),pt(r,end),pt(r,-.045)]
     if(q===B)side.reverse()
     m.quad(...side,'#968e80')
   }
 }
 // First edge on the wall, last edge on the mapped private walk.
 // 1791 has only one metre between the entrance and the shared walk.
 // Its compact step arrangement is a hypothesis. Do not extend slab 1791.
 for(const [id,route,steps,run,tread]of [[1791,3242,4,.32,.2],[1750,3243,3,.91,.285],[1745,3244,4,.91,.285]]){
   const [A,B,C,D]=find(id)[0],length=(distance(A,D)+distance(B,C))/2
   const edge=d=>[mix(A,D,d/length),mix(B,C,d/length)]
   const last=run+tread*(steps-1),landing=edge(last),start=id===1791?.014:.031
   if(length<=last)throw Error('Stoop exceeds private walk '+id)
   const rise=(y+deck-Math.min(...Array.from({length:17},(_,i)=>height(...mix(...landing,i/16))))-start)/steps
   if(rise>.18||rise<.09)throw Error('Review front grade '+id+' '+rise)
   for(let i=0;i<steps;i++){
     const [a,b]=edge(i===0?0:run+(i-1)*tread),[d,c]=edge(run+i*tread)
     concreteBox(a,b,c,d,deck-i*rise)
   }
   const count=Math.ceil((length-last)/1.4)
   for(let i=0;i<count;i++){
     const [u,v]=edge(last+(length-last)*i/count),[w,r]=edge(last+(length-last)*(i+1)/count)
     taper(u,v,r,w,start-(start-.014)*i/count,start-(start-.014)*(i+1)/count)
   }
   const [u,v]=local(find(route).toSorted((p,q)=>distance(p,A)-distance(q,A))[0])
   m.frame(x,y,z,a)
   m.box(u+.073,deck+.01,v,.142,.02,1.10,'#7a7063')
   m.box(u+.129,deck+.021,v,.019,.004,1.085,'#b5ada1')
 }
 // At the silhouette switch a plank is far smaller than a pixel. Retain
 // the landings and top rails. Only the attached cell needs tread contact.
 if(!detail){
   m.frame(x,y,z,a)
   for(const d of decks){
     const {u,r,v,l,h,n,drop}=d
     m.box((r+u)*.5,deck-.102,v,r-u,.211,h-l,stain)
     // Keep the near mesh's 275 mm runs and finished tread elevations.
     // One folded strip with two side triangles per tread closes the
     // profile against the light. The landing box supplies the top riser.
     for(let i=1;i<n;i++){
       const out=u-i*.275,back=out+.275,H=deck+.004-drop*i
       const base=H-drop-(i===n-1?.044:0),left=v-.56,right=v+.56
       const A=[out,H,left],B=[out,H,right],C=[back,H,right],D=[back,H,left]
       const L=[out,base,left],R=[out,base,right]
       m.quad(A,B,C,D,timber[(i+1)%5])
       m.quad(L,R,B,A,stain)
       m.tri(L,A,D,shade)
       m.tri(R,C,B,shade)
     }
     for(const V of [l+.042,h-.042]){
       const foot=height(...xy(u+.039,V))-y-.025
       m.box(u+.039,(deck+.987+foot)/2,V,.084,deck+.987-foot,.084,stain)
       m.box((u+r)/2,deck+.936,V,r-u,.066,.079,cap)
     }
   }
   m.frame()
   return
 }
 // The narrow joints expose the dark waterproof membrane. This continuous
 // surface supplies native player contact four mm below the plank tops.
 m.frame(x,y,z,a)
 for(const d of decks){
   const {ring,r,l,u,h,v,n,drop}=d
   surface(...ring.map(p=>[...p,y+deck]),membrane)
   const width=r-u,span=h-l
   m.box((r+u)/2,deck-.105,v,width-.035,.2,span-.03,shade)
   m.box(u+.026,deck-.102,v,.042,.164,span,stain)
   m.box(r-.081,deck+.01,v,.156,.02,1.58,'#72685d')
   const rows=19
   for(let j=0;j<rows;j++)m.box((r+u)/2,deck-.008,l+span*(j+.5)/rows,
     width,.024,span/rows-.004,timber[j%timber.length])
   for(let i=1;i<n;i++){
     const U=u-(i-.5)*.275,H=deck-drop*i
     surface(...[[U-.1375,v-.56],[U-.1375,v+.56],[U+.1375,v+.56],[U+.1375,v-.56]]
      .map(t=>[...xy(...t),y+H]),membrane)
     m.box(U,H-.021,v,.275,.05,1.12,timber[(i+1)%5])
     const base=i===n-1?H-drop-.04:H-drop-.018
     m.box(U-.103,(H-.019+base)/2,v,.032,H-.019-base,1.09,stain)
   }
   const posts=new Set()
   for(const [u0,v0,u1,v1]of rails(d)){
     const steps=u0<u,lim=steps?(n-1)*drop:0
     const start=[u0,deck+.951-lim,v0],finish=[u1,deck+.951,v1]
     for(const [U,H,V]of [start,finish]){
       const tag=U+','+V
       if(posts.has(tag))continue
       posts.add(tag)
       const foot=height(...xy(U,V))-y-.06
       m.box(U,(foot+H)/2,V,.08,H-foot,.08,stain)
       m.box(U,H+.021,V,.104,.042,.104,cap)
     }
     if(steps){
       for(const [o,R]of [[.01,.031],[-.104,.014],[-.982,.066]]){
         const q=start.slice(),p=finish.slice()
         q[1]+=o;p[1]+=o;m.rod(q,p,R,R,o<-.5?shade:cap,6)
       }
     }else{
       const w=Math.abs(u1-u0),z=Math.abs(v1-v0)
       for(const [o,t]of [[-.015,.045],[-.832,.057]])
         m.box((u0+u1)/2,finish[1]+o,(v0+v1)/2,w||.074,t,z||.074,cap)
     }
     const count=Math.ceil(Math.hypot(v1-v0,u1-u0)/.137)
     for(let i=1;i<count;i++){
       const [U,H,V]=mix(start,finish,i/count)
       const bottom=steps?-.964:-.842,top=steps?0:-.034
       m.box(U,H+(bottom+top)/2,V,.036,top-bottom,.036,'#927050')
     }
   }
 }
 m.frame()
}
