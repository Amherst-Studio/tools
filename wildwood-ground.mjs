// TOA09 PARKING 999 includes the narrow SWALK 7386 passage. Keep the
// original RGBA for tire response and deterministic plant placement.
// Stamp only the visual verge and the post-placement grass clearance bit.
import assert from 'node:assert/strict'

// Pre-survey interpretation in scripts/school-sites.mjs, in the unshifted
// game frame. Cover its obsolete green tips as well as the measured island.
const legacy=[
 [[-42,-34.8],[18,-35.7],[22,-33.5],[21,-30.8],[18,-29.1],[-42,-28.6]],
 [[-62,-29],[-56,-36],[-41,-39],[-41,-28],[-54,-26]]
]
function signedDistance(ring){
 const edges=ring.map(([x,z],i)=>{
  const [a,b]=ring[(i+1)%ring.length],u=a-x,v=b-z
  return [x,z,a,b,u,v,1/(u*u+v*v||1)]
 })
 return (s,t)=>{
  let square=Infinity,inside=false
  for(const [x,z,a,b,u,v,scale] of edges){
   const dx=s-x,dz=t-z
   if((z>t)!==(b>t)&&dx<u*dz/v)inside=!inside
   const h=Math.max(0,Math.min(1,(dx*u+dz*v)*scale))
   square=Math.min(square,(dx-u*h)**2+(dz-v*h)**2)
  }
  return (inside?1:-1)*Math.sqrt(square)
 }
}

export function wildwoodGround(packet,frame,stamp,outer){
 const {median,link,registration:{offsetUV:[du,dv]}}=packet
 assert.deepEqual([median.id,link.id,frame.x,frame.z,frame.a],[999,7386,...packet.axes.origin])
 const ring=median.ring
 assert.deepEqual([ring[113],ring[112],ring[1],ring[0],ring[113]],link.ring)
 // The two islands meet the exact sides of the raised crossing. Keep
 // the falloff continuous across both curb ends and the x=144 tile seam.
 const project=([u,v])=>frame.world(u+du,v+dv)
 const A=ring.slice(1,113).map(project),B=ring.slice(113).map(project)
 const west=signedDistance(A)
 const east=signedDistance(B)
 const path=signedDistance(link.ring.map(project))
 const [oldA,oldB]=legacy.map(points=>signedDistance(points.map(([u,v])=>frame.world(u,v))))
 const cells=new Map()
 // World lattice, half-metre centres. The 82 cm reach covers bilinear
 // filtering plus at most 6.7 cm of compositor noise on either axis.
 for(let j=418;j<552;j++)for(let i=169;i<316;i++){
  const x=(i+.5)/2,z=(j+.5)/2
  const d=Math.max(west(x,z),east(x,z))
  if(d<=-.82&&path(x,z)<=-.82&&oldA(x,z)<=-.82&&oldB(x,z)<=-.82)continue
  // Quantize at roughly 13 mm per even code. Put the colour boundary
  // 8 cm in from the outer face, midway below the 16 cm curb.
  cells.set(i+1024*j,{i,j,g:Math.max(4,Math.min(254,128+154*(d-.08))),clear:d<.74})
 }
 // Bilinear sampling of a half-metre field rounds off tight corners.
 // Fit four neighbouring samples only where the reconstructed colour
 // edge would escape the physical 16 cm curb. Both tiles share the fit.
 function constrain(x,z,inside){
  const i=Math.floor(2*x-.5),j=Math.floor(2*z-.5)
  const u=2*x-.5-i,v=2*z-.5-j,k=i+1024*j
  const w=[(1-u)*(1-v),u*(1-v),(1-u)*v,u*v]
  const q=[cells.get(k),cells.get(k+1),cells.get(k+1024),cells.get(k+1025)]
  const g=w.reduce((sum,f,n)=>sum+f*q[n].g,0)
  // Target G=127.5 with room for the one-bit grass mask and quantization.
  const gap=inside?Math.max(0,129.35-g):Math.min(0,126.3-g)
  if(!gap)return
  const a=gap/w.reduce((sum,f)=>sum+f*f,0)
  for(let n=0;n<4;n++)q[n].g=Math.max(4,Math.min(254,q[n].g+w[n]*a))
 }
 const samples=[]
 for(const points of [A,B]){
  const side=points.reduce((w,[x,z],i)=>{
   const [a,b]=points[(i+1)%points.length]
   return w+x*b-z*a
  },0)>0?1:-1
  for(let i=0;i<points.length;i++){
   const [x,z]=points[i],[a,b]=points[(i+1)%points.length]
   const len=Math.hypot(a-x,b-z),n=Math.ceil(len/.015)
   for(let j=0;j<n;j++){
    const u=x+(a-x)*j/n,v=z+(b-z)*j/n
    samples.push([u,v,false])
    const r=u-side*.16*(b-z)/len,s=v+side*.16*(a-x)/len
    if(Math.max(west(r,s),east(r,s))>.1599)samples.push([r,s,true])
   }
  }
 }
 // Fixed deterministic offline iterations. The inside corner next to
 // 7386 needs repeated corrections because the two constraints share
 // the same four 50 cm lattice samples. No per-frame computation.
 for(let pass=0;pass<224;pass++)for(const row of samples)constrain(...row)
 for(const row of samples)if(!row[2])constrain(...row)
 // Optional west-bend correction to the coarse road texture. This is the
 // measured 999 perimeter only. The 8.5 m limit spans the parking bars
 // and the last coarse shoulder sample at 7.61 m, plus filter support.
 assert.equal(outer.id,999)
 assert.deepEqual(outer.registration.offsetUV,packet.registration.offsetUV)
 const outerRing=outer.ring.map(project)
 const inside=signedDistance(outerRing)
 const arc=outerRing.slice(98,185)
 for(let j=478;j<568;j++)for(let i=142;i<190;i++){
  const k=i+1024*j
  if(cells.has(k))continue
  const x=(i+.5)/2,z=(j+.5)/2,[u,v]=frame.local(x,z)
  if(u>=-48||v>=-26||inside(x,z)<.60)continue
  let nearest=Infinity
  for(let m=1;m<arc.length;m++){
   const [a,b]=arc[m-1],dx=arc[m][0]-a,dz=arc[m][1]-b
   const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)))
   nearest=Math.min(nearest,(x-a-t*dx)**2+(z-b-t*dz)**2)
  }
  if(nearest<=8.5**2)cells.set(k,{i,j,g:4,clear:false})
 }
 // Continue the survey along the measured exterior of 999. From west
 // point 102 around the northern bend to east 8, leaving both pedestrian
 // returns in place. The old tangent apron overhangs the northeast bend
 // by 3.51 m. Elsewhere leave the planting bed and outer paths alone.
 const rim=outerRing.slice(102,-1).concat(outerRing.slice(0,9))
 const along=[0]
 for(let t=1;t<rim.length;t++)along[t]=along[t-1]+Math.hypot(rim[t][0]-rim[t-1][0],rim[t][1]-rim[t-1][1])
 for(let j=390;j<558;j++)for(let i=134;i<342;i++){
  const k=i+1024*j
  if(cells.has(k))continue
  const x=(i+.5)/2,z=(j+.5)/2
  let best=Infinity,s=0
  for(let n=1;n<rim.length;n++){
   const [a,b]=rim[n-1],dx=rim[n][0]-a,dz=rim[n][1]-b
   const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)))
   const q=(x-a-dx*t)**2+(z-b-dz*t)**2
   if(q<best){best=q;s=along[n-1]+t*(along[n]-along[n-1])}
  }
  if(s<=0||s>=along.at(-1)||best>4.4**2)continue
  const d=inside(x,z)
  // At the west walk two paint corners reach 12 mm past the line.
  // Include 30 mm of bedding under the bars. Keep the low bit clear,
  // preserving the existing occupancy, plant sequence and tire data.
  const outside=s<97?.88:Math.min(4.4,1.3+.38*(s-97),1.1+.36*(along.at(-1)-s))
  if(d< -outside||d>2.35)continue
  cells.set(k,{i,j,g:Math.max(4,Math.min(254,127.5-205*(d+.03))),clear:false})
 }
 const summary={samples:0,turf:0,mown:0}
 for(const {i,j,g,clear} of cells.values()){
  const q=2*Math.round((g-Number(clear))/2)
  stamp(i,j,0,q,clear)
  summary.samples++
  if(q>=128)summary.turf++
  if(clear)summary.mown++
 }
 return summary
}
