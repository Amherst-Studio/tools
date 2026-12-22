// ROAD 5 at Strong. Interpolate between the same granite faces that
// define the pedestrian openings. Both borders are curves, not a
// rectangular patch. Leave the surrounding maple lawn, through lanes,
// and the original land-cover byte in place.
import {westOutline,eastOutline} from './edge.mjs'
function edge(points,z){
 // The western lip briefly turns north before curving south again.
 // Use the ascending crossing on the road side of that return.
 const k=points.findIndex((p,k)=>k>0 && points[k-1][1]<=z && p[1]>=z)
 if(k<1)return null
 const [x,t]=points[k-1],[y,u]=points[k]
 return x+(y-x)*(z-t)/(u-t)
}
export function strongApron(key,rgba){
 if(key!=='0,1')return
 for(let j=108;j<157;j++){
   const z=144.25+j*.5,left=edge(westOutline,z),right=edge(eastOutline,z)
   // The south return eases onto the existing drive beyond the mouth.
   // Extend only the last half-texel if the curb still covers its centre.
   if(j>=143){
     if(left!==null && left-.14<=44.25)
       rgba.set([89,86,101],4*(88+288*j))
     continue
   }
   for(let i=69;i<=120;i++){
     const x=.25+i*.5,k=4*(i+288*j)
     if(x<49?(left===null||x<left-2.6):(right===null||x>right+3.1))continue
     // Extend under the granite toe. The two west centres carry part
     // of the rail, with up to 67 mm of lateral material sampling.
     const toe=x===39.25&&(z===206.25||z===206.75)
     const paved=toe||(x<49?x>=left-(z===205.25?.22:.14):x<=right+.14)
     const was=rgba[k]>=79&&rgba[k]<=89&&rgba[k+1]===86&&rgba[k+2]===101
     if(paved!==was)rgba.set(paved?[89,86,101]:[111,139,67],k)
   }
 }
}
