// MassDOT 606229, Wildwood Driveway 33+64. Sheet 18 rows 7/8 and
// note 7 call for detectable panels on both ramps. E 107.6.5 (Aug 2010)
// supplies the depth, spacing range and truncated profile. The split,
// warm iron finish, wear and edge margins are our interpretation.
// RGB triangles only. The underlying concrete remains the contact floor.
const inch=.0254,depth=24*inch,lift=.003,relief=.2*inch
const pitch=2.3*inch,radius=1.25*inch/2,ratio=.55,start=.055
export function warningSurface(m,side,{rampPoint,rampSpec,plane}){
 const {width}=rampSpec(side),span=width-.10,n=Math.floor(span/pitch)
 if(n!==(side<0?34:35))throw Error('Review Wildwood warning panel extent')
 m.frame()
 const point=(s,v,h)=>{
    const [x,y,z]=rampPoint(side,s,v)
    return [x,y+h,z]
 }
 function face(a,b,c,color){
   const d=(b[0]-a[0])*(c[2]-a[2])-(c[0]-a[0])*(b[2]-a[2])
   if(d< -1e-12)m.tri(a,b,c,color)
   else if(d>1e-12)m.tri(a,c,b,color)
 }
 // Cut the base and rim at each of the same grade breaks as the ramp.
 // Opposing bevels meet at one shallow recessed joint between plates.
 function facet(path,color){
   plane(path.map(([s,v,h])=>{
     const [x,,z]=point(s,v,0)
     return [x,z,s,v,h]
   }),cell=>{
     const poly=cell.map(([x,z,s,v,h])=>[x,rampPoint(side,s,v)[1]+h,z])
     for(let k=2;k<poly.length;k++)face(poly[0],poly[k-1],poly[k],color)
   })
 }
 const joint=(.5*(n%2?11:12))*pitch
 const cuts=[-span/2,-joint,joint,span/2]
 for(let j=0;j<3;j++){
   const rectangle=(d,h)=>[
     [start+d,cuts[j]+d,h],[start+d,cuts[j+1]-d,h],
     [start+depth-d,cuts[j+1]-d,h],[start+depth-d,cuts[j]+d,h]]
   const top=rectangle(.0055,lift),edge=rectangle(0,.0003)
   facet(top,['#736e64','#766f65','#746e63'][j])
   for(let i=0;i<4;i++){
      const k=(i+1)%4
      facet([top[i],edge[i],edge[k],top[k]],'#514d47')
   }
 }
 // Truncated, six-sided individual castings at true pitch. Slightly
 // varied rubbed tops read under directional light without emission.
 const ring=Array.from({length:6},(_,i)=>[Math.cos(i*Math.PI/3),Math.sin(i*Math.PI/3)])
 const tones=['#8d8374','#8a8176','#908679','#8b8378','#90887f']
 for(let i=0;i<10;i++)for(let j=0;j<n;j++){
   const s=start+depth*.5+(i-4.5)*pitch,v=(j-(n-1)*.5)*pitch
   const around=(r,h)=>ring.map(([x,z])=>point(s+r*x,v+r*z,h))
   const foot=around(radius,lift),top=around(radius*ratio,lift+relief)
   const tint=tones[(i*19+j*41+i*j*13)%tones.length]
   for(let a=0;a<6;a++){
     const b=(a+1)%6
     face(foot[a],top[a],top[b],'#726b61')
     face(foot[a],top[b],foot[b],'#726b61')
   }
   for(let k=2;k<6;k++)face(top[0],top[k-1],top[k],tint)
 }
 return m
}
