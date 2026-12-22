// Village Park 3515. Axes [u,h,v] in metres, relative to the registered
// storefront anchor. The 24-corner collider retains the raw town footprint.
// Only the roof aligns sub-millimetre survey scatter to common stations.
export function property3515(record){
 const {structure,osm,anchor:[x,y,z],yaw,localRing,worldRing,sections}=record
 if(structure!==3515||osm!==217241424||x!==141.8||z!==-406.5||
    localRing.length!==24||worldRing.length!==24||sections.map(t=>t.id).join('')!=='ABCD')
    throw Error('Check the 3515 building registration')
 const c=Math.cos(yaw),s=Math.sin(yaw)
 const world=([u,h,v])=>[x+c*u-s*v,y+h,z+s*u+c*v]
 const [, ,width,depth]=record.alignment.proposedCollider
 const collider=[x,z,width,depth,yaw,worldRing.flat()]
 if(localRing.some(([u,v])=>2*Math.abs(u)>=width||2*Math.abs(v)>=depth))
    throw Error('3515 collider clips the measured outline')

 function axis(k){
  const rows=[]
  for(const n of localRing.map(p=>p[k]).sort((a,b)=>a-b)){
   if(!rows.length||n-rows.at(-1)[0]>.0003)rows.push([])
   rows.at(-1).push(n)
  }
  return rows.map(row=>row.reduce((a,b)=>a+b,0)/row.length)
 }
 const U=axis(0),V=axis(1)
 if(U.length!==8||V.length!==12)throw Error('Review 3515 survey stations')
 const [a]=sections[0].planes,[bw,be]=sections[1].planes
 const [cw,ce]=sections[2].planes,[d]=sections[3].planes
 const cross=(p,q)=>(p.intercept-q.intercept)/(q.slope-p.slope)
 const bRidge=cross(bw,be),cRidge=cross(cw,ce),valley=cross(be,cw)
 const ab=cross(a,bw),cd=cross(ce,d)
 // A/B crosses just west of the B ridge, C/D just east of C's ridge.
 // The short reverse slopes are actual intersections of the fitted planes.
 if(!(ab<bRidge&&bRidge<valley&&valley<cRidge&&cRidge<cd&&cd<U[4])||
    Math.abs(V[7]-V[6]-.22169)>.00002||Math.abs(valley+.94126)>.00001)
    throw Error('Review the 3515 ridge or overlap fit')
 U.push(ab,bRidge,valley,cRidge,cd)
 U.sort((a,b)=>a-b)
 // The high shed starts before the outside step. Last consistent C
 // observation v=10.11585, first D v=10.16258. See transition.json.
 const head=10.14,returnU=U.find(x=>Math.abs(x+2.711)<.0002)
 if(returnU===undefined||!(head>V[8]&&head<V[9]))throw Error('Check 3515 C/D returns')
 V.push(head);V.sort((a,b)=>a-b)
 function plane(u,v){
  const B=u<bRidge?bw:be,C=u<cRidge?cw:ce
  if(v<sections[0].along[1])return a
  if(v<sections[2].along[0])return B
  // Two measured returns enclose a 22 cm strip. Use the higher of the
  // opposing gables in this overlap. Three lidar hits cannot establish
  // the exact valley detail. No extra dormer or notch is assumed.
  if(v<sections[1].along[1])return u<valley?B:C
  if(v>head&&u>returnU&&u<cd)return d
  return v<sections[2].along[1]?C:d
 }
 // A horizontal ray between successive perimeter stations intersects
 // this particular stepped building exactly twice, even at the overlap.
 function extent(v){
  const at=[]
  for(let i=0;i<localRing.length;i++){
   const [u1,v1]=localRing[i],[u2,v2]=localRing[(i+1)%localRing.length]
   if((v1>v)===(v2>v))continue
   const k=U.findIndex(u=>Math.abs(u-u1)<.0002&&Math.abs(u-u2)<.0002)
   if(k<0)throw Error('3515 off-axis edge')
   at.push(k)
  }
  if(at.length!==2)throw Error('Review 3515 ring topology')
  return at.sort((a,b)=>a-b)
 }

 const base=5.04,faces=[],edges=new Map(),stations=new Map()
 const emit=(tag,p,q,r,plane)=>faces.push({tag,local:[p,q,r],world:[p,q,r].map(world),plane})
 const vertex=(i,j,p)=>{
  const key=i*V.length+j
  if(!stations.has(key))stations.set(key,new Set([base]))
  // Intersection solves can disagree in their final floating-point bit.
  const h=Math.round((p.slope*U[i]+p.intercept)*1e7)/1e7
  stations.get(key).add(h)
  return {key,h,at:t=>[U[i],t,V[j]]}
 }
 for(let j=0;j<V.length-1;j++){
  const v=(V[j]+V[j+1])/2,[west,east]=extent(v)
  for(let i=west;i<east;i++){
   const p=plane((U[i]+U[i+1])/2,v)
   const quad=[vertex(i,j,p),vertex(i,j+1,p),vertex(i+1,j+1,p),vertex(i+1,j,p)]
   const surface=quad.map(q=>q.at(q.h)),foot=quad.map(q=>q.at(base))
   for(const [l,m,n]of [[0,1,2],[2,3,0]]){
    emit('roof',surface[l],surface[m],surface[n],p)
    emit('underside',foot[n],foot[m],foot[l])
   }
   for(let k=0;k<4;k++){
    const a=quad[k],b=quad[(k+1)%4],key=[a.key,b.key].sort((a,b)=>a-b).join('/')
    if(!edges.has(key))edges.set(key,[])
    edges.get(key).push([a,b])
   }
  }
 }
 // Close each exposed edge once. Splitting the two vertical sides at
 // *all* incident elevations seals junctions where a tall rim, a low
 // return and an exposed gable meet on the same vertical line.
 const stack=(p,lower)=>[...stations.get(p.key)].filter(y=>y>=lower&&y<=p.h).sort((a,b)=>a-b).map(p.at)
 for(const adjacent of edges.values()){
  if(adjacent.length>2)throw Error('Non-manifold 3515 span')
  const rim=adjacent.length===1
  let [[a,b],[r,l]=[{h:base},{h:base}]]=adjacent
  if(!rim&&(a.key!==l.key||b.key!==r.key))throw Error('3515 reversed span')
  if((a.h-l.h)*(b.h-r.h)<0)throw Error('3515 missing plane intersection')
  if(a.h<l.h||b.h<r.h)[a,b,r,l]=[r,l,a,b]
  if(a.h===l.h&&b.h===r.h)continue
  const left=stack(a,l.h),right=stack(b,r.h),tag=rim?'rim':'step'
  for(let i=1;i<left.length;i++)emit(tag,left[i],left[i-1],right.at(-1))
  for(let i=1;i<right.length;i++)emit(tag,right[i-1],right[i],left[0])
 }
 const station=n=>U.find(u=>Math.abs(u-localRing[n][0])<.0002)
 const middle=station(3),Cedge=station(19)
 function appendRoof(m){
  m.frame()
  for(const f of faces){
   if(f.tag!=='roof'){
    m.tri(...f.world,f.tag==='step'?'#a29683':f.tag==='rim'?'#b5a38d':'#746f66')
    continue
   }
   // Use square texels. The 1024-pixel slate atlas has dark course
   // seams at rows 987 and 281. Restart there along existing transverse
   // stations so the bright ridge strip never repeats on a long shed.
   const p=f.plane,metres=6.88
   const split=(p===a||p===be)?valley:middle
   const east=p.slope<0,lower=east&&f.local.some(([u])=>u>split)
   const origin=east?split:p===bw?U[0]:Cedge
   const seam=1-(lower?281:987)/1024
   for(let i=0;i<3;i++){
    const [u,,v]=f.local[i]
    m.pos.push(...f.world[i])
    const run=Math.hypot(1,p.slope)*(east?origin-u:u-origin)
    m.col.push(-10,v/metres,seam+run/metres)
   }
  }
 }
 return {faces,collider,appendRoof}
}
