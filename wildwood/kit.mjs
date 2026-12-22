// Wildwood west court. The 2011 proposal shows three serpentine racks on
// sheet 6 and a range of tubing dimensions on sheet 16. Neither establishes
// as-built sizes. The chosen 90 × 36 in profile is inside both ranges.
// https://www.amherstma.gov/DocumentCenter/View/4985#page=16
const inch=.0254,span=90*inch,r=2.375*inch/2,high=36*inch
const half=span/2-r,bend=half/7,foot=.073
const sides=8,steps=10
const zinc='#90999a',neck='#6f7878',edge='#535c5c',rim='#a5aaa7'
function locate({world,a},[u,v,turn]){
 const [x,z]=world(u,v),angle=a+turn,c=Math.cos(angle),s=Math.sin(angle)
 if(!Number.isFinite(x+z+angle))throw Error('Check west bicycle pad placement')
 return {x,z,angle,point:(t,d=0)=>[x+c*t-s*d,z+s*t+c*d]}
}
// Centerline clearance for the single continuous rail including its collars.
// Dimension six is the usual empty polygon field for an oriented box.
export function bikeRackSolids(frame,placements){
 return placements.map(place=>{
   const {x,z,angle}=locate(frame,place)
   return [x,z,2*(half+foot),2*foot,angle,[]]
 })
}
// top(x,z) returns the absolute elevation of the finished concrete, including
// the pad's modeled lift. Tube profile lies in one vertical plane. Its two
// legs meet the graded surface independently rather than tilting the rack.
export function bikeRacks(m,frame,placements,top){
 if(placements.length!==3)throw Error('Review Wildwood bicycle rack count')
 m.frame()
 const report=[]
 for(const place of placements){
   const {point}=locate(frame,place)
   const bed=t=>top(...point(t))
   const base=(bed(-half)+bed(half))/2
   const upper=base+high-bend-r
   // The drawing is NTS. Use a nominal three-inch clear opening beneath
   // the low bends, adjusted up only where the concrete crosses a slope.
   const lower=Math.max(base+3*inch,...[-1,0,1].map(k=>bed(4*k*bend)+.05))+bend+r
   if(!(upper>lower+.22))throw Error('Check bicycle rack pad height')
   const verts=(t,h,d)=>{const [x,z]=point(t,d);return [x,h,z]}
   const tube=[]
   // Transport a common cross-section around each bend. Each ring is shared
   // with the next segment, with no overlapping rod caps at the joints.
   function ring(t,h,nx,ny){
     tube.push(Array.from({length:sides},(_,i)=>{
       const a=i*2*Math.PI/sides,w=r*Math.cos(a)
       return verts(t+nx*w,h+ny*w,r*Math.sin(a))
     }))
   }
   const feet=[-half,half].map(t=>{const [x,z]=point(t);return [x,top(x,z),z]})
   ring(-half,feet[0][1]-.16,1,0)
   for(let k=0;k<7;k++){
      const center=(2*k-6)*bend,sign=k%2?-1:1,h=sign===1?upper:lower
      for(let j=0;j<=steps;j++){
        const angle=Math.PI*j/steps,c=Math.cos(angle),s=Math.sin(angle)
        ring(center-bend*c,h+sign*bend*s,sign*c,-s)
      }
   }
   ring(half,feet[1][1]-.16,-1,0)
   for(let k=1;k<tube.length;k++){
     const p=tube[k-1],q=tube[k]
     for(let i=0;i<sides;i++){
       const j=(i+1)%sides
       m.quad(p[i],q[i],q[j],p[j],zinc)
     }
   }
   for(const [k,t]of [-half,half].entries()){
     const p=k?tube.at(-1):tube[0]
     for(let j=1;j<sides-1;j++)
       m.tri(p[0],p[k?j+1:j],p[k?j:j+1],neck)
     // Small embedded-mount escutcheon. Follow the actual surface around
     // its perimeter, with the outside skirt sunk into the slab.
     const n=12
     const band=(radius,lift)=>Array.from({length:n},(_,j)=>{
       const a=j*2*Math.PI/n,[x,z]=point(t+radius*Math.cos(a),radius*Math.sin(a))
       return [x,top(x,z)+lift,z]
     })
     const bands=[band(foot,-.013),band(foot,.008),band(foot-.005,.013),band(r*.88,.013)]
     for(let b=0;b<3;b++)for(let i=0;i<n;i++){
       const j=(i+1)%n,A=bands[b],B=bands[b+1]
       m.quad(A[i],B[i],B[j],A[j],[edge,rim,neck][b])
     }
   }
   report.push({feet,top:base+high,trough:lower-bend-r})
 }
 return report
}
