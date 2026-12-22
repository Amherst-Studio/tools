// TOA09 private entrances and rear timber decks at 497, building 3531.
// The polygons are surveyed. Floor, thresholds, board and post dimensions,
// stair profiles, finishes and individual doors are interpretations.
import {height} from '../graded-height.mjs'
import {plane} from '../site-tools.mjs'
const deck=.370, timber=['#9b7756','#a38060','#937254','#927053','#a08162']
const stain='#806044', cap='#ae8a65',shade='#5a4533'
const mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t)
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
function layout(record,contact){
 const [x,y,z]=record.anchor,a=record.yaw,c=Math.cos(a),s=Math.sin(a)
 if(record.structure!==3531||x!==124.9||z!==-474.8||contact.attached.length!==10)
   throw Error('Review first court contacts')
 const xy=(u,v)=>[x+c*u-s*v,z+s*u+c*v]
 const local=([X,Z])=>[(X-x)*c+(Z-z)*s,(Z-z)*c-(X-x)*s]
 const find=id=>contact.attached.find(q=>q.id===id).geometry.coordinates[0]
 const decks=[3861,3859,3857,3853].map(id=>{
   const ring=find(id)[0].slice(0,4),[[r,l],[u],[,h]]=ring.map(local),v=(l+h)/2
   const n=Math.ceil((y+deck-height(...xy(u-1.15,v)))/.174)
   return {ring,r,l,u,h,v,n,drop:(y+deck-height(...xy(u-(n-1)*.275,v)))/n}
 })
 return {x,y,z,a,xy,find,local,decks}
}
function rails({r,l,u,h,v,n}){
 return [[u+.039,l+.042,u+.039,v-.58],[u+.039,v+.58,u+.039,h-.042],
   [u+.039,l+.042,r-.053,l+.042],[u+.039,h-.042,r-.053,h-.042],
   [u-(n-1)*.275,v-.58,u+.039,v-.58],[u-(n-1)*.275,v+.58,u+.039,v+.58]]
}
export function siteSolids(record,contact){
 const {xy,a,decks}=layout(record,contact)
 return decks.flatMap(d=>rails(d).map(([u,v,w,t])=>[
   ...xy((u+w)/2,(v+t)/2),Math.abs(w-u)+.079,Math.abs(t-v)+.079,a,[]]))
}
export function site(m,record,contact,detail=true){
 const {x,y,z,a,xy,find,local,decks}=layout(record,contact)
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
 for(const [id,route,steps,run]of [[1801,3245,3,.88],[1794,3246,1,.62],[1753,3324,2,.62]]){
   const [A,B,C,D]=find(id)[0],length=(distance(A,D)+distance(B,C))/2
   const edge=d=>[mix(A,D,d/length),mix(B,C,d/length)]
   const last=run+.285*(steps-1),center=mix(...edge(last),.5)
   const rise=(y+deck-height(...center)-.031)/steps
   for(let i=0;i<steps;i++){
     const [a,b]=edge(i===0?0:run+(i-1)*.285),[d,c]=edge(run+i*.285)
     concreteBox(a,b,c,d,deck-i*rise)
   }
   const count=Math.ceil((length-last)/1.4)
   for(let i=0;i<count;i++){
     const [u,v]=edge(last+(length-last)*i/count),[w,r]=edge(last+(length-last)*(i+1)/count)
     taper(u,v,r,w,.031-.017*i/count,.031-.017*(i+1)/count)
   }
   const [u,v]=local(find(route).toSorted((p,q)=>distance(p,A)-distance(q,A))[0])
   m.frame(x,y,z,a)
   m.box(u+.073,.38,v,.142,.02,1.10,'#7a7063')
   m.box(u+.129,.391,v,.019,.004,1.085,'#b5ada1')
 }
 // At the silhouette switch a plank is far smaller than a pixel. Retain
 // the landings and top rails. Only the attached cell needs tread contact.
 if(!detail){
   m.frame(x,y,z,a)
   for(const d of decks){
     const {u,r,v,l,h,n,drop}=d,end=u-(n-1)*.275
     m.box((r+u)*.5,deck-.102,v,r-u,.211,h-l,stain)
     m.quad([end,deck-(n-1)*drop,v-.56],[end,deck-(n-1)*drop,v+.56],
       [u,deck,v+.56],[u,deck,v-.56],timber[0])
     for(const V of [l+.042,h-.042]){
       m.box(u+.039,deck+.275,V,.084,1.43,.084,stain)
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
   m.box(r-.081,.38,v,.156,.02,1.58,'#72685d')
   const rows=19
   for(let j=0;j<rows;j++)m.box((r+u)/2,deck-.008,l+span*(j+.5)/rows,
     width,.024,span/rows-.004,timber[j%timber.length])
   for(let i=1;i<n;i++){
     const U=u-(i-.5)*.275,H=deck-drop*i
     surface(...[[U-.1375,v-.56],[U-.1375,v+.56],[U+.1375,v+.56],[U+.1375,v-.56]]
      .map(t=>[...xy(...t),y+H]),membrane)
     m.box(U,H-.021,v,.275,.05,1.12,timber[(i+1)%5])
     m.box(U-.103,H-drop/2-.019,v,.032,drop,1.09,stain)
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
