// Roof only. Pass the packet for 3531 from src/court/sections.json.
// East, up, south in project metres. No Unity, disk or runtime dependencies.
export function property3531(record) {
 const {anchor:[x,y,z],yaw,localRing,worldRing,sections}=record
 if(record.structure!==3531||record.osm!==217241442||sections.length!==5)throw Error('Check 3531 source')
 const c=Math.cos(yaw),s=Math.sin(yaw)
 const world=([u,h,v])=>[x+c*u-s*v,y+h,z+s*u+c*v]
 const bounds=[0,1].map(i=>2*Math.max(...localRing.map(p=>Math.abs(p[i])))+.002)
 // Keep the original key. Bounds are only broad phase. Actual polygon is
 // the complete 26-corner projected town ring, including the three returns.
 const collider=[x,z,...bounds,yaw,worldRing.flat()]
 const line=(a,b)=>(b.intercept-a.intercept)/(a.slope-b.slope)
 const [A,B,C,D,E]=sections.map(t=>t.planes)
 const h=(p,u)=>Math.round((p.slope*u+p.intercept)*1e7)/1e7
 const U=[-8.8512,-8.4276,-5.1125,-4.57345,-.591175,.4786,3.07575,4.242825,
          line(B[0],B[1]),line(D[0],D[1]),line(A[0],B[0]),line(C[0],D[0])].sort((a,b)=>a-b)
 // Opposite boundary runs agree to < 0.3 mm. Retain the 80 mm step
 // between the two wings instead of collapsing it onto one station.
 const V=[-13.5108,-10.9218,-8.95985,-6.255,-3.8075,-3.72765,-1.2354,1.037,3.44715,8.54795,11.107,13.20915,15.8931]
 const faces=[],cells=new Map(),knots=new Map(),base=5.04
 const face=(tag,a,b,d,plane)=>faces.push({tag,local:[a,b,d],world:[a,b,d].map(world),plane})
 const key=(i,j)=>i+','+j
 function inside(u,v){
   let yes=false
   for(let i=0,j=localRing.length-1;i<localRing.length;j=i++){
     const [a,b]=localRing[i],[d,e]=localRing[j]
     if((b>v)!==(e>v)&&u<a+(d-a)*(v-b)/(e-b))yes=!yes
   }
   return yes
 }
 for(let i=0;i<U.length-1;i++)for(let j=0;j<V.length-1;j++){
   const u=(U[i]+U[i+1])/2,v=(V[j]+V[j+1])/2
   if(!inside(u,v))continue
   const section=j<2?A:j<4||(j===4&&u< -4.57345)?B:j<7?C:j<10?D:E
   const p=section.reduce((a,b)=>h(a,u)<h(b,u)?a:b)
   const corners=[[i,j],[i,j+1],[i+1,j+1],[i+1,j]]
   const cap=corners.map(([l,k])=>{
     const q=key(l,k),a=h(p,U[l])
     if(!knots.has(q))knots.set(q,new Set([base]))
     knots.get(q).add(a)
     return [U[l],a,V[k]]
   })
   const low=cap.map(([a,b,d])=>[a,base,d])
   for(const [a,b,d] of [[0,1,2],[2,3,0]]){
    face('roof',cap[a],cap[b],cap[d],p)
    face('underside',low[d],low[b],low[a])
   }
   cells.set(key(i,j),{i,j,corners,p})
 }
 for(const {i,j,corners,p} of cells.values()){
   for(const [k,[di,dj]]of [[-1,0],[0,1],[1,0],[0,-1]].entries()){
     const neighbor=cells.get(key(i+di,j+dj))
     const levels=([a,b])=>{
       const top=h(p,U[a]),bottom=neighbor?h(neighbor.p,U[a]):base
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
     if(f.tag!=='roof'){m.tri(...f.world,f.tag==='step'?'#a29683':'#746f66');continue}
     for(let i=0;i<3;i++){
       const [u,,v]=f.local[i],q=f.plane.slope
       m.pos.push(...f.world[i])
       m.col.push(-10,v/6.8,.03+Math.hypot(1,q)*(q<0?4.242825-u:u+8.8512)/16.1)
     }
   }
 }
 return {collider,faces,appendRoof}
}
