// West driveway, Wildwood. MassDOT 606229 sheets 12, 16 and 18 give the
// design. The seven peaks in the 2025 spring ortho fix the centre line.
// World east/south, metres. See crossing/target.json for the registration.
// Keep corners identical through clipping at the terrain triangle grid.
// Separate each rail at every bar. Stacked white faces flicker at a distance.
export function rampPaint(graphic){
 const C=1/Math.hypot(1,.073), S=.073*C
 const point=(u,v)=>[41.35+C*(u*.3048-.31)-S*v*.3048,
                    307.61+S*(u*.3048-.31)+C*v*.3048]
 // The -7 ft station cuts the outer northern edge 1.65 mm beyond the
 // X=39 terrain plane. Set that internal joint on the plane exactly
 // so split() does not drop a 0.000018 m² sliver. The outline is fixed.
 const corner=(u,v)=>{
  const [x,z]=point(u,v)
  return u===-7&&v===-4?[39,z+.073*(39-x)]:[x,z]
 }
 const rectangle=(a,b,c,d)=>graphic([corner(a,c),corner(b,c),corner(b,d),corner(a,d)],0)
 const edges=[-14,-13,-11,-9,-7,-5,-3,-1,1,3,5,7,9,11,13,14]
 for(let i=1;i<edges.length;i++){
  const a=edges[i-1], b=edges[i]
  rectangle(a,b,-4,-3)
  rectangle(a,b,3,4)
  if(i%2===0)rectangle(a,b,-3,3)
 }
}
