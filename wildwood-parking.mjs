// Indicative white dividers from the spring orthophoto. Keep the central
// crossing and the large turning space at the end of the loop open.
export const rows=[
  [-61,-23,6,2.99,2.35,-4.82],[-38.8,-23.28,19,2.99,2.35,-4.82],
  [-38.4,-35.31,17,3,2.36,-4.81],[-36,-53.84,16,3.05,2.23,4.63],
  [-127,17,12,2.85,4.96,0],[-115.1,18,11,2.85,5,0],
  [-105,18,11,2.85,-5,0],[-92.3,18,10,2.85,-4.91,0]
]
export function marker([x,z,,step,a,b],i){
 return b?[x+step*i,z-step*i*.013,x+step*i+a,z-step*i*.013+b]:
  [x+step*i*.018,z+step*i,x+step*i*.018+a,z+step*i]
}
// West lot still uses the original independent local rows.
export const cars=[[4,0],[4,7],[5,1],[5,8],[7,3]]
