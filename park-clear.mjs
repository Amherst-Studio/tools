// The orthophoto-based raised walk now replaces a beige OSM path wash on
// both sides of East Pleasant. Keep the independent west woodland path,
// original land-cover alpha, asphalt and 497's continuing access walk.
import {parkEast,parkWest,parkLocal} from './park-asphalt.mjs'
function replacedPath(x,z){
 const [u]=parkLocal(x,z)
 if(u<0)return z>=-545 && z< -494 && u> -13 && u< -4.4
 if(z< -580 && x> -39)return false
 if(x>=-38.5 && z>=-524)return false
 if(z>=-524&&z< -517.5 && x< -38.5 && u>4.35)return true
 return z>=-585 && z< -507 && u>4.35 && u<11.65
}
export function parkClear(key,pixels){
 if(key!=='-1,-4'&&key!=='-1,-5')return 0
 if(pixels.length!==288*288*4)throw Error('Village Park ground page format')
 const top=Number(key.split(',')[1])*144
 let count=0
 for(let j=0;j<288;j++){
   const z=top+.25+j*.5
   if(z< -585||z>=-494)continue
   for(let i=139;i<215;i++){
     const x=-144+.25+i*.5,k=4*(i+j*288)
     // Match both the 205,181,141 core and its anti-aliased grass boundary.
     const r=pixels[k],g=pixels[k+1],b=pixels[k+2]
     if(r<=146||r>205||g<128||g>181||b<73||b>141||!replacedPath(x,z))continue
     // Stay one code value off the two exact procedural tree spawn colours.
     // A repaired path must not reseed the rest of this cell's woodland.
     pixels.set(x< -57?[142,156,69]:[145,155,67],k)
     count++
   }
 }
 return count
}
// The normal raised-walk pass protects its own faces. Guard only the
// widening between those faces and the previous curb, including the
// side street, so jittered vegetation cannot grow back on the asphalt.
// Reuse protectWalk's 0.74 m and seam replication without extra pages.
export function parkProtect(protectWalk){
 for(const [edge,sign] of [[parkEast,1],[parkWest,-1]]){
   const inside=z=>-53.7-.15*(z+538.3)+4.65*sign
   for(let i=1;i<edge.length;i++){
     const [a,b]=edge[i-1],[c,d]=edge[i],s=inside(b),t=inside(d)
     protectWalk([a,0,b,c,0,d,s,0,b],0)
     protectWalk([s,0,b,c,0,d,t,0,d],0)
   }
 }
}
