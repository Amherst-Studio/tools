// 4591. Roof coordinates and wall heights follow the survey study.
// Exterior decoration and opening sizes are inferred. See SHELL.md.
import source from '../stroll/next/roof/candidate.json' with {type:'json'}
import {height} from '../../graded-height.mjs'
const {origin:[x,z],datum:base,yaw,outline:P,sections,tucks,edges,plane}=source
const c=Math.cos(yaw),s=Math.sin(yaw)
export const world=(u,v)=>[x+c*u-s*v,z+s*u+c*v]
export const ground=(u,v)=>height(...world(u,v))-base
export const record={...source,x,z,base,worldRing:P.map(p=>world(...p))}
const lot=source.front
export function solids4591(){
 const U=P.map(p=>p[0]),V=P.map(p=>p[1])
 const l=Math.min(...U),r=Math.max(...U),t=Math.min(...V),b=Math.max(...V)
 return [[...world((l+r)/2,(t+b)/2),r-l+.004,b-t+.004,yaw,record.worldRing.flat()],...railSolids(),[720.7370277,-1113.82506439,.17,.17,yaw,[]]]
}
const runs=[...source.walls,...source.joins]
function frame(row){
 const end=row.spans[0].uv[0],start=row.spans.at(-1).uv[1]
 const a=Math.atan2(end[1]-start[1],end[0]-start[0])
 const dx=Math.cos(a),dz=Math.sin(a)
 const point=(t,h,d=0)=>[start[0]+t*dx-d*dz,h,start[1]+t*dz+d*dx]
 const local=([u,v])=>(u-start[0])*dx+(v-start[1])*dz
 return {start,a,dx,dz,point,local,length:local(end)}
}
// Measured axes for the doors. Other placements follow the spacing of
// the two stories, gable axes and short returns, in the actual wall plane.
export const openings=[]
function aperture(name,q,y,w=.966,h=1.386,type='window'){
 const wall=typeof name==='number'?'ring'+name:name
 const {start,a,dx,dz,point}=frame(runs.find(row=>row.name===wall))
 const t=Math.abs(dx)>.5?(q-start[0])/dx:(q-start[1])/dz
 const [u,,v]=point(t,y)
 openings.push({wall,type,u,v,y,w,h,a})
}
aperture(10,lot.entry.axis[0],.88,1.12,2.165,'door')
aperture(14,lot.garage.center[0],.504,4.93,2.14,'garage')
aperture(21,-8.8712,.82,.96,2.105,'rear')
for(const u of [6.815,7.995,10.388])aperture(10,u,1.47,1.002,1.514)
for(const u of [7.99,10.38])aperture('upperFront',u,4.611,.937,1.157)
aperture('upperGable',4.573,4.611,1.015,1.235)
for(const y of [1.453,4.348])for(const u of [.372,1.978])aperture(12,u,y,.944,1.44)
for(const u of [-5.728,-4.489])aperture(14,u,3.537,1.014,1.348)
for(const v of [-4.89,-2.69,-.47,1.61])aperture(15,v,1.476,.842,1.212)
aperture(15,-1.456,4.075,.95,1.35)
for(const u of [-7.395,-4.997,-2.623])aperture(16,u,1.452,.954,1.314)
for(const y of [1.484,4.323]){
 for(const u of [.587,3.531,5.022])aperture(u<2?18:20,u,y)
 for(const v of [-5.169,-.657,2.505])aperture(v< -3?3:7,v,y)
}
for(const u of [7.424,8.63])aperture(0,u,1.497,.959,1.353)
aperture(1,-8.178,1.445,.847,1.333)
aperture('rearReturn',8.069,4.673,1.03,1.109)

const trim='#ebe4d4',rim='#ded7c8',soffit='#c4bfb1',shadow='#6a655c'
const foundation='#8a8479',bed=-3.30,lip=.020,course=.151,thickness=.145
const move=([u,h,v],dy)=>[u,h+dy,v]
const lerp=(a,b,s)=>a.map((x,i)=>x+(b[i]-x)*s)
function texture(m,ps,slot,map){
 for(let j=2;j<ps.length;j++)for(const p of [ps[0],ps[j-1],ps[j]]){
   m.pos.push(...m.point(...p));m.col.push(slot,...map(p))
 }
}
function roof(m,detail){
 // The roof pitch runs down V except on the cross gables. Keep courses
 // level across both slopes and continuous through each concealed lap.
 function uv(key){
   const [a,b]=plane[key],cross=!!a
   const stem=key.split('.')[0],fold=edges.find(e=>e.kind==='ridge'&&e.face.split('.')[0]===stem)
   const origin=fold?fold.start[cross?0:2]:0
   // The lower projection shares the exact same left pitch as the tall
   // gable. Take its texture phase across the seam, then over the ridge.
   const phase=stem==='step'?uv('mainCross.left')(fold.start)[1]:0
   return ([u,,v])=>[(cross?-v:u)/5.68,phase+((cross?u:v)-origin)*Math.hypot(1,a||b)/6.42]
 }
 for(const p of [...Object.values(sections),...tucks]){
   const map=uv(p.plane)
   for(const indices of p.triangles){
     const face=indices.map(i=>p.positions[i])
     if(p.plane==='stack'){m.tri(...face,'#817769');continue}
     texture(m,face,-10,map)
     m.tri(...face.slice().reverse().map(q=>move(q,-thickness)),soffit)
   }
 }
 // Carry the apron of each partly concealed roof to its wall. These
 // short edges disappear from the study's overhead projection but show
 // below the higher eaves at walking height.
 const tuck=k=>tucks.find(p=>p.plane===k).positions
 const folded=(key,j,axis,limit)=>{
   const points=tuck(key),start=points[j],end=points[(j+1)%points.length]
   const endT=(limit-start[axis])/(end[axis]-start[axis])
   if(endT<=0||endT>=1)throw Error('4591 rake beyond tuck '+key)
   return {kind:'rake',start,end:lerp(start,end,endT)}
 }
 const extra=[
   folded('backLow',5,2,P[20][1]+.008),
   folded('step.right',2,2,runs.find(r=>r.name==='upperGable').spans[0].uv[0][1]+.002),
   ...['garage.rear','garageCross.right'].map(key=>{
     const points=tuck(key),rear=key==='garage.rear'
     return {kind:'rake',start:points[rear?2:3],end:points[rear?3:0]}
   })
 ]
 const front=tuck('frontLow')
 extra.push({kind:'rake',start:lerp(front.at(-1),front[0],
   (P[12][1]-.008-front.at(-1)[2])/(front[0][2]-front.at(-1)[2])),end:front[0]})
 const all=edges.concat(extra),perimeter=all.filter(e=>['eave','rake','overlapEdge'].includes(e.kind))
 const outward=({start:a,end:b})=>{
   const d=Math.hypot(b[2]-a[2],b[0]-a[0])
   return [(a[2]-b[2])/d,(b[0]-a[0])/d]
 }
 function mitre(e,point){
   const [u,v]=outward(e)
   const neighbor=perimeter.find(other=>other!==e&&[other.start,other.end].some(p=>
     Math.hypot(p[0]-point[0],p[1]-point[1],p[2]-point[2])<.00001))
   if(!neighbor)return [u,v]
   const [a,b]=outward(neighbor),div=1+a*u+b*v
   return div>.5?[(u+a)/div,(v+b)/div]:[u,v]
 }
 for(const e of all){
   const {start:a,end:b,kind,face,other}=e
   if(['eave','rake','overlapEdge'].includes(kind)){
     const A=mitre(e,a),B=mitre(e,b)
     const at=(p,w,h)=>[p[0]+(p===a?A:B)[0]*w,p[1]+h,p[2]+(p===a?A:B)[1]*w]
     // The narrow metal drip finishes the shingle edge. No boards bridge
     // from the eaves to the lower roof at the tuck-under returns.
     const profile=detail?[[0,-thickness],[.012,-thickness],[.012,-.038],[.018,-.038],[.018,-.014],[0,0]]:[[0,-thickness],[0,0]]
     for(let j=1;j<profile.length;j++){
       const p=profile[j-1],q=profile[j]
       m.quad(at(a,...p),at(b,...p),at(b,...q),at(a,...q),!detail||j===2?rim:j>=4?'#777269':shadow)
     }
   }
   if(detail&&kind==='stackJoint'){
     const [du,dv]=outward(e),[sa,sb]=plane[other],w=.072
     const wrap=([u,h,v],t,dh)=>[u+t*du,h+dh+t*(sa*du+sb*dv),v+t*dv]
     const lo=e.lowerStart,hi=e.lowerEnd
     m.quad(wrap(lo,.004,.008),wrap(hi,.004,.008),wrap(hi,.004,.147),wrap(lo,.004,.147),'#6d6864')
     m.quad(wrap(lo,w,.006),wrap(hi,w,.006),wrap(hi,.004,.008),wrap(lo,.004,.008),'#767371')
   }
   if(!detail||!['ridge','valley'].includes(kind))continue
   // Form both sides of the metal lining or cap from the actual slopes.
   // Keep the ends shy of the neighboring fascias and rake returns.
   const ridge=kind==='ridge'
   for(const [k,p,q] of [[face,a,b],[other,b,a]]){
     const [sa,sb]=plane[k],t=Math.hypot(q[2]-p[2],q[0]-p[0])
     const du=(q[2]-p[2])/t,dv=(p[0]-q[0])/t
     const w=Math.min(t*.038,ridge?.068:.032)
     const edge=(x,r)=>[x[0]+du*r,x[1]+r*(du*sa+dv*sb)+(!r&&ridge?.029:.007),x[2]+dv*r]
     const u=lerp(p,q,.105/t),v=lerp(q,p,.105/t)
     m.quad(edge(u,0),edge(v,0),edge(v,w),edge(u,w),ridge?'#5b5958':'#686863')
   }
 }
 // The projecting brick shaft meets the measured cap perimeter. Neither
 // the number of flues nor a decorative metal cowl is known.
 const cap=sections.stack.positions
 const centre=cap.reduce(([u,v],[x,,z])=>[u+x/cap.length,v+z/cap.length],[0,0])
 const cast=([u,y,v],d,h)=>[u+(u-centre[0])*d,y+h,v+(v-centre[1])*d]
 const shape=[[.0,-.178],[.06,-.178],[.06,-.118],[.107,-.118],[.107,-.038],[0,0]]
 for(let k=0;k<cap.length;k++){
   const a=cap[k],b=cap[(k+1)%cap.length]
   for(let h=1;h<shape.length;h++){
     const p=shape[h-1],q=shape[h]
     m.quad(cast(a,...p),cast(b,...p),cast(b,...q),cast(a,...q),h>3?'#a79c8b':'#64594e')
   }
 }
}
function clip(poly,sign){
 const q=[]
 for(let j=0;j<poly.length;j++){
   const p=poly[j],b=poly[(j+1)%poly.length],a=sign(p),c=sign(b)
   if(a>=0)q.push(p)
   if(a*c<0)q.push(lerp(p,b,a/(a-c)))
 }
 return q
}
function between(poly,l,r){return clip(clip(poly,p=>p[1]-l),p=>r-p[1])}
function facade(m,row,detail){
 const {length,point,local}=frame(row)
 const holes=openings.filter(o=>o.wall===row.name).map(o=>{
   const t=local([o.u,o.v]);return [t-o.w/2,t+o.w/2,o.y,o.y+o.h]
 })
 const shaft=row.spans[0].high==='stack',exterior=row.spans[0].low===null
 const plinth=['ring10','ring11','ring12','ring13'].includes(row.name)?.717:.304
 // Jambs always face inward. A dark back closes each opening behind
 // the independently detailed panes, doors and weather seals.
 for(const [l,r,y,h] of holes){
   if(l<.114||r>length-.114)throw Error('Opening near return '+row.name)
   const rect=[[l,y],[r,y],[r,h],[l,h]]
   for(let j=0;j<4;j++){
     const p=rect[j],q=rect[(j+1)%4]
     m.quad(point(...p,lip),point(...q,lip),point(...q,-.163),point(...p,-.163),shadow)
   }
   m.quad(...rect.map(p=>point(...p,-.167)),'#24252a')
 }
 const mapped=(u,h)=>[(.5+(u-length*.5)/Math.max(18.8,length+.75))*.25,(3.512+(h-plinth)*.045)*.25]
 function surface(p,material,h=0){
   for(let j=2;j<p.length;j++){
     const a=p[0],b=p[j-1],c=p[j]
     if((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])<1e-6)continue
     for(const v of [a,b,c]){
       const d=material==='board'&&detail?lip*(1-(v[1]-h)/course):0
       const xyz=point(...v,d)
       if(material==='board'){
         m.pos.push(...m.point(...xyz));m.col.push(-1,...mapped(...v))
       }else if(material==='shaft'){
         m.pos.push(...m.point(...xyz));m.col.push(-15,v[0]/3.64,v[1]/2.35)
       }else throw Error('Unexpected 4591 finish '+material)
     }
   }
 }
 function plain(p,col){
   for(let j=2;j<p.length;j++){
     const a=p[0],b=p[j-1],c=p[j]
     if((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])>1e-6)m.tri(...[a,b,c].map(q=>point(...q)),col)
   }
 }
 for(const span of row.spans){
   const l=local(span.uv[1]),r=local(span.uv[0])
   const h=t=>span.upperY[1]+(span.upperY[0]-span.upperY[1])*(t-l)/(r-l)
   const floor=t=>span.low?span.lowerY[1]+(span.lowerY[0]-span.lowerY[1])*(t-l)/(r-l)-.106:bed
   const ceiling=t=>h(t)-(shaft?.058:.084)
   if(!(l<r))throw Error('Reverse span '+row.name)
   const points=[l,r,...holes.flatMap(([a,b])=>[a,b]).filter(x=>x>l&&x<r)].sort((u,v)=>u-v)
   for(let i=1;i<points.length;i++){
     const a=points[i-1],b=points[i],mid=(a+b)*.5
     if(b-a<.0001)continue
     const blanks=holes.filter(([p,q])=>mid>p&&mid<q).sort((a,b)=>a[2]-b[2])
     let prev=Math.max(floor(a),floor(b))+.106
     for(const [,,bottom,head] of blanks){
       if(bottom<prev||head>Math.min(h(a),h(b))-.27)
         throw Error('Aperture elevation '+row.name+' '+[a,b,prev,bottom,head,h(a),h(b)])
       prev=head+.16
     }
     const panel=[[a,floor(a)],[b,floor(b)],[b,ceiling(b)],[a,ceiling(a)]]
     if(shaft){surface(panel,'shaft');continue}
     for(let j=0;j<=blanks.length;j++){
       const lo=j?blanks[j-1][3]:Math.min(floor(a),floor(b))
       const hi=j<blanks.length?blanks[j][2]:Math.max(ceiling(a),ceiling(b))
       const body=between(panel,lo,hi)
       plain(clip(body,p=>plinth-p[1]),foundation)
       if(!detail){surface(clip(body,p=>p[1]-plinth),'board');continue}
       const start=Math.max(0,Math.floor((lo-plinth)/course))
       for(let k=start;plinth+k*course<hi;k++){
         const low=plinth+k*course,board=between(body,low,low+course)
         surface(board,'board',low)
         for(let j=0;j<board.length;j++){
           const p=board[j],q=board[(j+1)%board.length]
           if(q[0]-p[0]>.0002&&Math.abs(p[1]-low)+Math.abs(q[1]-low)<1e-6)
             m.quad(point(...p),point(...q),point(...q,lip),point(...p,lip),shadow)
         }
       }
     }
   }
   if(shaft)continue
   function band(a,b,bottom,top,offset,col){
     const at=(t,fn,d)=>point(t,fn(t),d)
     m.quad(at(a,bottom,offset),at(b,bottom,offset),at(b,top,offset),at(a,top,offset),col)
     m.quad(at(a,bottom,-.003),at(b,bottom,-.003),at(b,bottom,offset),at(a,bottom,offset),shadow)
     for(const [i,t] of [a,b].entries()){
       if((i&&Math.abs(t-r)<.000001&&r<length-.000001)||
         (!i&&Math.abs(t-l)<.000001&&l>.000001))continue
       const cap=[at(t,bottom,-.003),at(t,bottom,offset),at(t,top,offset),at(t,top,-.003)]
       m.quad(...(i?cap.reverse():cap),col)
     }
   }
   // Trim below roof and along each post. Return boards stop just short
   // of the overlying course. Rise through the soffit by 55 mm.
   if(!row.name.startsWith('lowerGable')){
     const frieze=t=>h(t)-.266
     band(l,r,frieze,ceiling,.026,rim)
     for(const [a,b] of [[l,Math.min(.104,r)],[Math.max(l,length-.104),r]]){
       if(b-a<.001)continue
       band(a,b,t=>exterior?plinth-.03:floor(t)+.04,frieze,.038,trim)
     }
   }
 }
 return holes.length
}

// The four nodes are TOA09 7741, in order from its upper landing.
// Ground at the foot ranges from −1.071 to −.961. Two class 1 returns
// near the top at +.81 and +.83 define a plausible small platform.
// The number, material and subdivision of these treads are interpreted.
const stepCorners=[[6.1650314,-9.48222991],[6.16474853,-8.26015443],
                   [3.39691787,-8.29746041],[3.41360453,-9.51935886]]
const station=(f,t)=>lerp(lerp(stepCorners[3],stepCorners[0],f),lerp(stepCorners[2],stepCorners[1],f),t)
const stop=.734,flight=9,pitch=.186,top=.82
const levels=Array.from({length:flight+1},(_,i)=>[i*stop/flight,i===flight?1:(i+1)*stop/flight,top-(flight-i)*pitch])
const coord=([u,v],h)=>[u,h,v]
export const stairs4591=levels.map(([l,r,h])=>[station(l,0),station(l,1),station(r,1),station(r,0)].map(p=>coord(p,h)))
function railSolids(){
 const rows=[]
 for(const f of [.043,.957]){
   const a=station(.005,f),b=station(.948,f)
   rows.push([...world(...lerp(a,b,.5)),Math.hypot(a[0]-b[0],a[1]-b[1]),.104,
      yaw+Math.atan2(b[1]-a[1],b[0]-a[0]),[]])
 }
 return rows
}
function service(m,detail){
 for(const [i,p] of stairs4591.entries()){
   texture(m,p,-30,([u,,v])=>[u/2.41,v/2.41])
   for(let k=0;k<4;k++){
     const a=p[k],b=p[(k+1)%4],h=a[1],bot=k===0&&i?stairs4591[i-1][0][1]:bed
     if(k===2)continue
     m.quad(move(a,bot-h),move(b,bot-h),move(b,-.045),move(a,-.045),foundation)
     m.quad(move(a,-.045),move(b,-.045),b,a,'#b5afa1')
   }
 }
 const metal='#394144',shade='#222828'
 for(const f of [.043,.957]){
   const to=(s,h)=>coord(station(s,f),h)
   const line=s=>top+.917+Math.min(0,(s-stop)*flight/stop*pitch)
   function post(b,t,r){
     m.rod(b,t,r,r,metal,detail?8:5)
   }
   for(const [a,b] of [[.021,stop],[stop,.927]]){
     post(to(a,line(a)),to(b,line(b)),.029)
     if(detail)post(to(a,line(a)-.654),to(b,line(b)-.654),.013)
   }
   for(const s of [.021,stop,.927]){
     const foot=s<stop?top-flight*pitch:top
     post(to(s,foot-.018),to(s,line(s)),.038)
     if(detail){
       m.rod(to(s,foot-.003),to(s,foot+.028),.051,.046,shade,8)
       m.ball(...to(s,line(s)),.039,.037,.039,metal,true)
     }
   }
   if(detail)for(const [j,[a,b,y]] of levels.entries()){
     const n=j===flight?5:2
     for(let k=0;k<n;k++){
       const f=a+(b-a)*(k+.5)/n
       if(f<.045||f>.907||Math.abs(f-stop)<.017)continue
       post(to(f,y-.014),to(f,line(f)),.012)
     }
   }
 }
}
export function home4591(m,detail=true){
 m.frame(x,base,z,yaw)
 const count=()=>m.pos.length/9,start=count()
 roof(m,detail)
 const roofEnd=count()
 const cuts=runs.reduce((n,r)=>n+facade(m,r,detail),0)
 if(cuts!==openings.length)throw Error('4591 unregistered opening')
 const wallEnd=count()
 service(m,detail)
 m.frame()
 return {paint:0,start,roofEnd,wallEnd,end:count(),cuts}
}
