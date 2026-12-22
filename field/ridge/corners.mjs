// Original painted trim. The historic outline fixes the corner angles and
// the fitted planes fix the eave heights. Wrap the exposed ends of each
// tapered 12 mm course. Color, 95 mm return and eased profile are inferred.
export function cornerBoards(m,record,roof){
 const ring=record.outline
 const dir=([x,z],[a,b])=>{
   const length=Math.hypot(a-x,b-z)
   return [(a-x)/length,(b-z)/length]
 }
 const normal=([x,z])=>[z,-x]
 const at=([x,z],h)=>[x,h,z]
 m.frame(record.x,record.base,record.z,record.yaw)
 let count=0
 for(let i=0;i<ring.length;i++){
   const [x,z]=ring[i],P=ring[(i+ring.length-1)%ring.length],N=ring[(i+1)%ring.length]
   const u=dir(P,[x,z]),v=dir([x,z],N)
   // Preserve straight survey splits and leave interior returns clear.
   if(u[0]*v[1]-u[1]*v[0]<.48)continue
   const a=normal(u),b=normal(v),factor=1+a[0]*b[0]+a[1]*b[1]
   const point=(e,n,w,d)=>[x+w*e[0]+d*n[0],z+w*e[1]+d*n[1]]
   const miter=d=>[x+d*(a[0]+b[0])/factor,z+d*(a[1]+b[1])/factor]
   const profile=[
     point(v,b,.095,-.003),point(v,b,.095,.022),
     point(v,b,.089,.028),miter(.028),
     point(u,a,-.089,.028),point(u,a,-.095,.022),point(u,a,-.095,-.003)
   ]
   const faces=roof.sides.filter(([,low,A,B])=>!low&&[A,B].some(([p,q])=>Math.hypot(p-x,q-z)<.0001))
   if(faces.length!==2||faces[0][0]!==faces[1][0])throw Error('Review eave at corner '+i)
   const [A,B,D]=roof.planes[faces[0][0]]
   const top=Math.min(...profile.map(([p,q])=>A*p+B*q+D))-.024
   const low=.761,inside=miter(-.003)
   for(let j=0;j<profile.length-1;j++){
     const p=profile[j],q=profile[j+1]
     const paint=['#918e83','#d5cfc1','#e8e4d7','#e8e4d7','#d5cfc1','#918e83'][j]
     m.quad(at(p,low),at(q,low),at(q,top),at(p,top),paint)
     m.tri(at(inside,top),at(p,top),at(q,top),'#c6beb0')
     m.tri(at(inside,low),at(q,low),at(p,low),'#8d887b')
   }
   count++
 }
 if(count!==14)throw Error('Review Cherry Lane exterior wraps')
}
