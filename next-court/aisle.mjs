// Preserve the square-ended hatch footprint. Each intersection belongs to
// the earlier stripe, so a single surface covers every rail and slash join.
// bayStrip orders the four rectangle corners clockwise in the east/south
// plane. Clip the remaining convex piece successively at each cutter edge.
function subtract(subject,quad){
 let rest=subject
 const pieces=[]
 for(let i=0;i<4;i++){
   const [x,z]=quad[i],[u,v]=quad[(i+1)%4]
   const d=rest.map(([a,b])=>(u-x)*(b-z)-(v-z)*(a-x))
   if(Math.min(...d)>=-1e-10)return [subject]
   if(Math.max(...d)<=1e-10)continue
   const left=[],right=[]
   for(let j=0;j<rest.length;j++){
     const k=(j+1)%rest.length,a=rest[j],b=rest[k]
     if(d[j]>=0)left.push(a)
     if(d[j]<=0)right.push(a)
     if(d[j]*d[k]<0){
       const f=d[j]/(d[j]-d[k]),p=a.map((n,r)=>n+f*(b[r]-n))
       left.push(p)
       right.push(p)
     }
   }
   pieces.push(left)
   rest=right
 }
 return pieces
}

export function aisle({hatch,slashes},bayStrip){
 const lines=hatch.map((a,i)=>[a,hatch[(i+1)%hatch.length]]).concat(slashes)
 const quads=lines.map(p=>bayStrip(p,false))
 const parts=quads.flatMap((quad,i)=>{
   let pieces=[quad]
   for(let k=0;k<Math.min(4,i);k++)pieces=pieces.flatMap(p=>subtract(p,quads[k]))
   return pieces
 })
 // Insert every slash endpoint into its adjoining rail before draping.
 // Without matching vertices, Float32 rounding can split a painted join.
 const all=parts.flat()
 // The almost-square corners can generate interior vertices 0.11 mm
 // apart. Merge those knots before Float32 projection onto the terrain.
 const node=p=>all.find(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<.0002)

 return parts.flatMap(poly=>{
   const center=[0,1].map(j=>poly.reduce((s,p)=>s+p[j],0)/poly.length)
   const cut=[]
   for(let i=0;i<poly.length;i++){
     const a=poly[i],b=poly[(i+1)%poly.length]
     const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)
     const knots=[[0,a],[len,b]]
     for(const p of all){
       const u=p[0]-a[0],v=p[1]-a[1],t=(u*dx+v*dz)/len
       if(t>1e-7&&t<len-1e-7&&Math.abs(u*dz-v*dx)<1e-8*len)knots.push([t,p])
     }
     knots.sort(([x],[y])=>x-y)
     for(let j=1;j<knots.length;j++)if(knots[j][0]-knots[j-1][0]>1e-7)
       cut.push([center,knots[j-1][1],knots[j][1]])
   }
   return cut.length===poly.length?[poly.map(node)]:cut
     .map(([c,a,b])=>[c,node(a),node(b)]).filter(([,a,b])=>a!==b)
 })
}
