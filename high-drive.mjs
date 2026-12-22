// East approach to Regional High School. Coordinates are in the same local
// grid as the old oval. Keep the hatching on the school side of the route.
// Spring 2025 MassGIS shows the ladder, hatching and turn. Stripe widths,
// curb heights, drain covers and material wear are interpretations.
import {height} from './graded-height.mjs'
import {terrainPatch} from './hillside.mjs'
export const schoolEdge=[[272.3,1037],[273.6,1046],[275.1,1055],[275.7,1066],[275.7,1080],
 [274.7,1095],[273.5,1107],[272.7,1112],[271.9,1115.7],[270.1,1117.98],[267.1,1119.9],
 [262.9,1120.6],[257.1,1120.3]]
export const highTurn=[...schoolEdge,[255,1133.6],[274.5,1137.2],[284.9,1139.3],[286.8,1122],
 [288,1110],[289.3,1092],[290,1070],[289.8,1051],[288,1037]]
function sample(z){
 let i=1
 while(i<schoolEdge.length-1&&schoolEdge[i][1]<z)i++
 let [x,a]=schoolEdge[i-1],[u,b]=schoolEdge[i]
 return x+(u-x)*(z-a)/(b-a)
}
export function eastBend(m,site,line){
 const t=site(0,0),yellow='#dcba65',white='#e5e3d7',stone='#a5a091'
 const stripe=(a,b,w,c=yellow,lift=.023)=>line(m,t,...a,...b,w,c,lift)
 // Four segments of diagonal bars with gaps in front of the ladder.
 for(const [z0,z1] of [[1045,1061.73],[1066.91,1080.13],[1082.04,1100.7],[1102.3,1116.2]]){
   const paint=z=>[sample(z)+.54,z]
   const width=3.04,n=Math.round((z1-z0)/1.3)
   for(let j=0;j<n;j++){
     const z=z0+(z1-z0)*j/n,[x]=paint(z)
     stripe([x+.082,z+.183],[sample(z+.674)+width+.45,z+.674],.139)
     const [u,v]=paint(z0+(z1-z0)*(j+1)/n)
     stripe([x,z],[u,v],.109)
     stripe([x+width,z],[u+width,v],.109)
   }
 }
 // The marked crossing slopes up to the east. Continue across the hatched
 // buffer on the west and leave the wide turning space beside the steps.
 const A=[277.8,1063.49],B=[286.32,1062.22]
 const across=(f,h)=>[A[0]+(B[0]-A[0])*f+.15*h,A[1]+(B[1]-A[1])*f+h]
 for(let i=0;i<=10;i++)stripe(across(i/10,0),across(i/10,2.41),.382,white,.032)
 for(let h of [-.08,2.49])stripe(across(-.026,h),across(1.026,h),.163,white,.036)
 // Narrow scored sidewalk with lowered panels at the marked crossing.
 const pts=[]
 for(let j=1;j<schoolEdge.length;j++){
    const a=schoolEdge[j-1],b=schoolEdge[j]
    const n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/1.86)
    for(let k=0;k<n;k++)pts.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n])
 }
 pts.push(schoolEdge.at(-1))
 const pt=(i,off)=>{
   const p=pts[i],a=pts[Math.max(i-1,0)],b=pts[Math.min(i+1,pts.length-1)]
   const l=Math.hypot(b[0]-a[0],b[1]-a[1])
   return [p[0]-off*(b[1]-a[1])/l,p[1]+off*(b[0]-a[0])/l]
 }
 function wall(a,b,dy,tone){
    let h=height(...a),v=height(...b)
    m.quad([a[0],h-.052,a[1]],[a[0],h+dy,a[1]],[b[0],v+dy,b[1]],[b[0],v-.052,b[1]],tone)
 }
 for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i],z=(a[1]+b[1])*.5
   const low=Math.abs(z-1064.7)<2.6,h=low?.035:.134
   const q=(w,d)=>[pt(i-1,w),pt(i,w),pt(i,d),pt(i-1,d)]
   terrainPatch(m,q(0,.228),h,low?'#a4a098':stone)
   wall(a,b,h,'#757372')
   terrainPatch(m,q(.228,1.95),h-.006,['#ada799','#b2ab9d','#bab3a7'][i%3])
   wall(pt(i-1,1.95),pt(i,1.95),h-.006,stone)
   stripe(pt(i,.21),pt(i,1.947),.032,'#6e6961',h+.002)
   if(i===1||i===pts.length-1||Math.abs(z-1064.7)<4.5){
     for(let j of [i-1,i])wall(pt(j,0),pt(j,1.95),h-.006,stone)
   }
 }
 for(const z of [1051.5,1087.7,1110.2]){
    const x=sample(z)
    stripe([x+.36,z-.467],[x+.36,z+.467],.55,'#343439',.036)
    for(let j=-5;j<=5;j++)stripe([x+.114,z+.079*j],[x+.582,z+.079*j],.038,'#635f56',.045)
 }
}
