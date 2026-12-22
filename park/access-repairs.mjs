// Drive 574, 497 East Pleasant. Spring 2025 MassGIS aerial, same source
// and metric registration as src/entrance-574.json. Positions are estimates
// (~0.5 m), visible as dark seams. Repair method, width and age are unknown.
// Reuse the project's own asphalt atlas. No PCI, height or paint is inferred.
export function accessRepairs(stamp){
 const k=18.1/161.6
 function add(x,d,a,type,length,width){
   const z=-528.4+k*(x+46.5)+d
   if(!stamp(574,null,type,x,z,a,length,width,'aerial estimate'))
      throw Error('Check paving and repair clearance on 574 at '+x)
 }
 // Transverse contrast peaks at d = -0.7. Local dx/dd controls skew.
 // Shorten at the traffic edge, skip tree shadows, overlaps and the yellow band.
 for(const [x,s,type,length,width] of [
   [-34.13,-.15,5,5.48,1.13],[-25.31,-.17,14,4.63,1.65],[-20.19,-.07,15,4.31,1.53],
   [4.44,-.20,6,5.32,1.27],[16,-.05,15,4.84,1.68],[21.25,.03,7,4.21,1.34],
   [28.31,-.10,14,5.62,1.52],[34.19,-.05,4,4.85,1.44],
   [64.56,-.10,15,4.99,1.37],[73.19,-.17,14,5.93,1.23],[84.56,-.13,5,5.13,1.51],
   [92.81,-.15,7,5.94,1.32],[99.44,-.05,4,5.48,1.43],
   [115.63,-.03,15,6.04,1.55],[122.31,-.03,6,5.27,1.26]
 ])add(x,-.7,Math.atan2(1+k*s,s),type,length,width)
 // Two distinct longitudinal runs, away from the cross joints.
 add(41.05,1.25,Math.atan(k),14,6.86,1.11)
 add(59.2,-.49,Math.atan(k),15,4.36,1.37)
}
