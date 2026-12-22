// Reconstructed from the 2025 MassGIS views. The source is clear about
// the colored bands but exact widths, pigment and present condition vary.
// Vertex pairs are local meters, clockwise around each landscaped island.
export const highDivider=[
 [-43.4,32.6],[-39.6,32.9],[-10.43,46.51],[-6.42,48.42],[26.68,64.29],[29.6,66.41],
 [31,69.82],[31.49,73.36],[30.5,76.85],[28.34,79],[25.76,79.7],[23.78,74.64],
 [-8.91,60.18],[-13.36,57.97],[-42.61,44.58],[-45.82,41.76],[-46.51,38],[-45.55,34.9]
]
export const middleDivider=[
 [-22.15,-106.2],[-21.56,-84.2],[-21.47,-42.4],[-21.55,-35.52],[-21.98,-12.75],
 [-17.72,-10.21],[-16.87,-7.25],[-17.42,-1.73],[-20.75,3.61],[-27.37,7.87],
 [-33.91,7.2],[-32.04,-5.5],[-28.92,-21.32],[-26.77,-35.52],[-26.63,-42.39],
 [-26.1,-59.4],[-28.9,-83],[-35.9,-96.1],[-41.1,-101.1],[-46,-109],[-45,-115.86],
 [-42.1,-120.21],[-36,-121.31],[-26.6,-118.7],[-22.4,-113.67]
]
const colors=['#454046','#855940','#be5444','#da8950','#dbbc68','#6e9d6c','#6091b2','#787099','#524958']
export function island(curb,points,openings){
 for(let j=0;j<points.length;j++)if(!openings.includes(j))curb(...points[j],...points[(j+1)%points.length],.15,.104)
}
// Endpoints interpolated independently so that each crossing meets both
// curb cuts on a skew, and the interior bars stay parallel to the street.
export function crossing({stripe,patch},a,b,c,d,paint='#e4ddce'){
 const sample=(p,q,f)=>[p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f]
 const cross=(fraction,w)=>stripe(...sample(a,c,fraction),...sample(b,d,fraction),w,paint,.04)
 for(let i=0;i<colors.length;i++){
   const f=i/colors.length,g=(i+1)/colors.length
   patch([sample(a,c,f),sample(b,d,f),sample(b,d,g),sample(a,c,g)],colors[i],.026)
   cross(f,.164)
 }
 cross(1,.164)
 stripe(...a,...c,.218,paint,.036);stripe(...b,...d,.218,paint,.036)
}
