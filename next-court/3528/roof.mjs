// 497 East Pleasant, TOA09 STRUCTURES 3528, local east/up/south (u,h,v).
// Measurement sources, fitted plane errors and licensing live in packet.json.
// Keep the model together on the anchor cell (1,-4), including the part
// west of world x=144. The 26-corner collision footprint stays unsnapped.
export function property3528(record){
 const {structure,osm,anchor:[x,y,z],yaw,localRing,worldRing,sections}=record
 if(structure!==3528||osm!==217241365||x!==152.4||z!==-461.4||
    localRing.length!==26||sections.map(s=>s.id).join('')!=='ABCDE')throw Error('Check 3528 survey')
 const c=Math.cos(yaw),s=Math.sin(yaw)
 const world=([u,h,v])=>[x+c*u-s*v,y+h,z+s*u+c*v]
 const bounds=record.alignment.proposedCollider.slice(2,4)
 if(bounds.some((d,i)=>d<=2*Math.max(...localRing.map(p=>Math.abs(p[i])))))throw Error('3528 bounds')
 const collider=[x,z,...bounds,yaw,worldRing.flat()]
 // The measured edges align to within 0.2 mm in this frame. Average
 // opposite survey stations only, leaving the 20.265 cm jog intact.
 function grid(axis){
   const groups=[]
   for(const n of localRing.map(p=>p[axis]).sort((a,b)=>a-b)){
     if(!groups.length||n-groups.at(-1)[0]>.0004)groups.push([])
     groups.at(-1).push(n)
   }
   return groups.map(row=>row.reduce((s,v)=>s+v,0)/row.length)
 }
 const U=grid(0),V=grid(1)
 if(U.length!==8||V.length!==13)throw Error('Check 3528 alignment')
 const [A,B,C,D,E]=sections
 const h=(p,u)=>p.slope*u+p.intercept
 const lowest=(section,u)=>section.planes.reduce((a,b)=>h(a,u)<h(b,u)?a:b)
 const intersection=(a,b)=>(a.intercept-b.intercept)/(b.slope-a.slope)
 const cross=intersection(B.planes[0],C.planes[0])
 const [start,end]=[C.along[0],B.along[1]]
 if(Math.abs(end-start-.20265)>.0001||Math.abs(cross+2.7346)>.0001)throw Error('Review 3528 B/C seam')
 // Add ridge and active plane-crossing stations before triangulation.
 // A near-parallel join can change sign even across a narrow projection.
 const west=U[0],east=U.at(-1),ridgeD=intersection(...D.planes)
 for(const section of sections)if(section.planes.length===2)U.push(intersection(...section.planes))
 for(let i=1;i<sections.length;i++){
   const a=sections[i-1],b=sections[i]
   for(const p of a.planes)for(const q of b.planes){
     const u=intersection(p,q)
     if(u<=west||u>=east||lowest(a,u)!==p||lowest(b,u)!==q)continue
     // The D/E intersection lies only 0.52 mm from the D ridge. Keep
     // the ridge station; an extra seam would generate zero normals.
     if(b===E&&Math.abs(u-ridgeD)<.0006)continue
     U.push(u)
   }
 }
 U.sort((a,b)=>a-b)
 function planeAt(u,v){
   if(v<B.along[0])return A.planes[0]
   if(v<start)return lowest(B,u)
   // Inference only. B and C have independent eaves at the two ends of
   // this narrow strip. Their upper envelope meets in a valley at cross.
   // Two 2015 returns differ by 4–5 cm, one by ~62 cm; no extra dormer
   // or spurious valley dip is reconstructed from that isolated return.
   if(v<end)return u<cross?C.planes[0]:lowest(B,u)
   if(v<D.along[0])return C.planes[0]
   return v<E.along[0]?lowest(D,u):E.planes[0]
 }
 function inside(u,v){
   let yes=false
   for(let i=0,j=localRing.length-1;i<localRing.length;j=i++){
     const [a,b]=localRing[i],[d,e]=localRing[j]
     if((b>v)!==(e>v)&&u<a+(d-a)*(v-b)/(e-b))yes=!yes
   }
   return yes
 }
 // The underside datum follows 3531. It is an inferred construction
 // depth, independent of the measured roof planes and collider footprint.
 const base=5.04,faces=[],cells=new Map(),knots=new Map()
 const key=(i,j)=>i+','+j
 function level(p,i,j){
   // At this single junction, meet the measured ridge by lifting the
   // fitted E edge 0.35 mm. All other plane stations are unmodified.
   const tip=p===E.planes[0]&&Math.abs(V[j]-E.along[0])<.00001&&U[i]===ridgeD
   const t=h(tip?D.planes[0]:p,U[i])
   return Math.round(t*1e7)/1e7
 }
 const face=(tag,a,b,d,plane)=>faces.push({tag,local:[a,b,d],world:[a,b,d].map(world),plane})
 for(let i=0;i<U.length-1;i++)for(let j=0;j<V.length-1;j++){
   const u=(U[i]+U[i+1])/2,v=(V[j]+V[j+1])/2
   if(!inside(u,v))continue
   const p=planeAt(u,v)
   const corners=[[i,j],[i,j+1],[i+1,j+1],[i+1,j]]
   const cap=corners.map(([a,b])=>{
     const k=key(a,b),t=level(p,a,b)
     if(!knots.has(k))knots.set(k,new Set([base]))
     knots.get(k).add(t)
     return [U[a],t,V[b]]
   })
   const low=cap.map(([u,,v])=>[u,base,v])
   for(const [a,b,d] of [[0,1,2],[2,3,0]]){
     face('roof',cap[a],cap[b],cap[d],p)
     face('underside',low[d],low[b],low[a])
   }
   cells.set(key(i,j),{i,j,corners,p})
 }
 // Close the high side only. Every incident height becomes a vertex on
 // both adjoining faces, avoiding T joints on the eaves and vertical steps.
 for(const {i,j,corners,p} of cells.values()){
   for(const [k,[di,dj]]of [[-1,0],[0,1],[1,0],[0,-1]].entries()){
     const neighbor=cells.get(key(i+di,j+dj))
     const levels=([a,b])=>{
       const top=level(p,a,b),bottom=neighbor?level(neighbor.p,a,b):base
       return [...knots.get(key(a,b))].filter(t=>t>=bottom&&t<=top).sort((a,b)=>a-b).map(t=>[U[a],t,V[b]])
     }
     const a=levels(corners[k]),b=levels(corners[(k+1)%4])
     if(!a.length||!b.length)continue
     const tag=neighbor?'step':'rim'
     for(let l=1;l<a.length;l++)face(tag,b.at(-1),a[l],a[l-1])
     for(let l=1;l<b.length;l++)face(tag,a[0],b[l-1],b[l])
   }
 }
 function appendRoof(m){
   m.frame()
   for(const f of faces){
     if(f.tag!=='roof'){m.tri(...f.world,f.tag==='step'?'#a29683':f.tag==='rim'?'#b5a38d':'#746f66');continue}
     for(let i=0;i<3;i++){
       const [u,,v]=f.local[i],q=f.plane.slope
       m.pos.push(...f.world[i])
       m.col.push(-10,v/6.8,.03+Math.hypot(1,q)*(q<0?east-u:u-west)/16.1)
     }
   }
 }
 return {collider,faces,appendRoof}
}
