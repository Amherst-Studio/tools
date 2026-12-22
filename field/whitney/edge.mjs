// The eastern ROAD 5 returns already have a subpixel signed apron.
// Behind them the broad 2016 C-CAP impervious strip would otherwise
// paint two detached pieces of asphalt through the grass. Only attenuate
// inferred surfacing on the verge. Physical returns and private walk
// masks still apply on top. Stamp the upper G bits, retaining G1.
import j from './junction.json' with {type:'json'}
const fade=t=>(t=Math.min(1,Math.max(0,t)),t*t*(3-2*t))
function setback(x,z){
 let d=Infinity,inside=false
 for(let i=0,k=j.road.length-1;i<j.road.length;k=i++){
  const [a,b]=j.road[k],[c,e]=j.road[i],u=c-a,v=e-b
  if((b>z)!==(e>z)&&x<a+(z-b)*u/v)inside=!inside
  const s=Math.min(1,Math.max(0,((x-a)*u+(z-b)*v)/(u*u+v*v)))
  d=Math.min(d,Math.hypot(x-a-s*u,z-b-s*v))
 }
 return inside?-d:d
}
export function whitneyVerge(stamp){
 for(let i=1199;i<1225;i++)for(let b=2072;b<2127;b++){
  const x=i*.5+.25,z=b*.5+.25,r=Math.hypot(x-599,z-1050.2)
  if(r>13.3)continue
  const d=setback(x,z)
  const weight=fade((13.3-r)/2.3)*fade((x-599.5)/1.1)*fade((d+.78)/.63)*fade((5.2-d)/1.4)
  const value=2*Math.round(127*weight)
  if(value)stamp(i,b,0,value)
 }
}
