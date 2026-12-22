// Village Park on East Pleasant Street. Local station t runs south along
// the OSM approach at node 12869910286. Offset u is positive eastward.
// Widths and tapers are estimated from MassGIS Spring 2025 orthoimagery.
// Do not infer current signs, regulations or sub-metre survey accuracy.
const norm=Math.hypot(1,.15)
export function parkWorld(u,t){return [-53.7+(u-.15*t)/norm,-538.3+(.15*u+t)/norm]}
export function parkLocal(x,z){return [(x+53.7+.15*(z+538.3))/norm,(z+538.3-.15*(x+53.7))/norm]}
// The east bay joins road 574. Connect the two measured edges inside
// that road, then fade out the surveyed north lip onto the existing strip.
import source from '../src/village-park.json' with {type:'json'}
const {eastNorth,west}=source.edges
// Blend the south lip back onto 574 over the last two metres. The
// intermediate point is 17.5 cm south of the image estimate, inside the
// uncertainty of the curb. The walk and raised curb use the same ties.
const eastSouth=[[-38.5,-523.18],[-40.577,-523.82],...source.edges.eastSouth.slice(1)]
export const parkEast=[...eastNorth,...eastSouth]
export const parkWest=west
export const parkMouth=[...eastNorth.slice(9),...eastSouth.slice(0,7)]
const eastRing=[...parkEast,parkWorld(2,24),parkWorld(2,-44)]
// Keep a single texel of overlap with the original antialiased south tie.
const westRing=[...west,parkWorld(-4.90,46.1),parkWorld(-2,46.1),parkWorld(-2,-6)]
const mouthRing=[eastNorth.at(-1),parkWorld(17,3.84),parkWorld(21,4.08),parkWorld(21,8),parkWorld(14,8)]
const edges=[eastNorth,eastSouth,west]
const rails=Object.values(source.crossings)
// The ends between parallel rails are also pavement. Include a half-
// texel diagonal under these four dropped walk noses, so the raw wheel
// material does not change to lawn between the painted endpoints.
const {mainNorthRail:N,mainSouthRail:S,entranceWestRail:W,entranceEastRail:E}=source.crossings
const noses=[0,1].flatMap(i=>[[N[i],S[i]],[W[i],E[i]]])
function edge(points,z){
 for(let i=1;i<points.length;i++){
   const [x0,z0]=points[i-1],[x1,z1]=points[i]
   if(z>=z0&&z<=z1)return x0+(x1-x0)*(z-z0)/(z1-z0)
 }
 return undefined
}
export function parkEdge(side,z){return edge(side>0?parkEast:parkWest,z)}
const inside=(x,z,p)=>{
 let hit=false
 for(let a=0,b=p.length-1;a<p.length;b=a++){
   const [u,v]=p[a],[w,s]=p[b]
   if((v>z)!==(s>z)&&x<u+(w-u)*(z-v)/(s-v))hit=!hit
 }
 return hit
}
export function parkFill(x,z){
 return inside(x,z,eastRing)||inside(x,z,westRing)||inside(x,z,mouthRing)
}
// The baseline corridor is still active under the new shoulder.
const main=[[-66.4,-456.4,4.8768],[-54.9,-529.5,4.8768],[-53.7,-538.3,4.8736],[-51.7,-551.7,4.86865],[-46.1,-587.7,4.8554]]
const access=[[-54.9,-529.5,4.3],[-46.5,-528.4,4.3],[115.1,-510.3,4.3]]
function strip(x,z,points){
 for(let i=1;i<points.length;i++){
   const [a,b,d]=points[i-1],[p,q,w]=points[i]
   const dx=p-a,dz=q-b,f=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)))
   if((x-a-f*dx)**2+(z-b-f*dz)**2<=(d+f*(w-d))**2)return true
 }
 return false
}
function near(x,z,lines,r){
 for(const line of lines)for(let i=1;i<line.length;i++){
   const [a,b]=line[i-1],[p,q]=line[i],dx=p-a,dz=q-b
   const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)))
   if((x-a-t*dx)**2+(z-b-t*dz)**2<r*r)return true
 }
 return false
}
// The ground texture uses half-metre cells. Allow 21 cm behind the
// measured curb and one half-texel diagonal plus rail half-width at
// paint terminals. The latter sits beneath concrete pedestrian landings.
export const parkStamp=(x,z)=>parkFill(x,z)||
  (z>=eastNorth[0][1]&&near(x,z,edges,.21))||near(x,z,rails,.48)||near(x,z,noses,.36)
export const parkPaved=(x,z)=>parkStamp(x,z)||strip(x,z,main)||strip(x,z,access)
function outerLip(x,z){
 // Only the narrow, pre-existing 497 shoulder immediately behind the
 // measured curb. Keep the through lanes and the eastbound walk intact.
 if(x< -44.5||x>=-38.5||z< -524||z>=-522.5)return false
 for(let i=1;i<4;i++){
   const [a,b]=eastSouth[i-1],[c,d]=eastSouth[i]
   if(c<=x&&x<=a){
     const margin=z-(b+(d-b)*(x-a)/(c-a))
     return margin>.12&&margin<=.79
   }
 }
 return false
}
export function parkSurface(key,pixels){
 if(key!=='-1,-4'&&key!=='-1,-5')return 0
 if(pixels.length!==288*288*4)throw Error('Village Park ground page format')
 const left=-144,top=Number(key.split(',')[1])*144
 let changed=0
 for(let j=0;j<288;j++){
   const z=top+.25+j*.5
   if(z< -590||z> -489)continue
   for(let i=126;i<=236;i++){
     const x=left+.25+i*.5,k=4*(i+288*j)
     if(pixels[k+1]===86&&pixels[k+2]===101&&pixels[k]>=79&&pixels[k]<=89)continue
     if(parkStamp(x,z)){pixels.set([86,86,101],k);changed++}
     else if(outerLip(x,z)&&pixels[k+1]<155&&pixels[k+2]>=70){
       pixels.set([145,155,67],k);changed++
     }
   }
 }
 return changed
}
