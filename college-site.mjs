// Local frame +x runs along the south facade, +z towards Memorial Hall.
import survey from '../src/college-survey.json' with {type:'json'}
import map from '../src/map.json' with {type:'json'}
import {inside} from '../src/geo.js'
import {height} from './graded-height.mjs'
export const {plazaCenter:lib,chapelCenter:chap,angle:a,tower,belfry}=survey
const c=Math.cos(a),s=Math.sin(a)
export const world=([x,z],u,v)=>[x+c*u-s*v,z+s*u+c*v]
export const local=([x,z],X,Z)=>[(X-x)*c+(Z-z)*s,(Z-z)*c-(X-x)*s]
export const court=[-19.1,5.6,12.4,36.9]
export const core='-8,0',water=survey.pond.median,deck=survey.plaza.median+.06,base=survey.porch.median
export const pond=map.areas.find(([kind,p])=>kind==='lake'&&inside(-950,68,p))[1]
export const cells=new Set(['-8,-1','-8,0','-8,1','-7,-1','-7,0','-7,1'])
function rect(frame,u,v,w,d){return [...world(frame,u,v),w,d,a,[]]}
export const solids=[
 rect(lib,...tower,34.3,34.3),rect(lib,32.54,-.25,.65,90.3),rect(lib,-2.2,0,14,8.8),
 rect(lib,(court[0]+court[2])*.5,(court[1]+court[3])*.5,31.85,31.65),
 rect(chap,-1.78,-1.03,17,22.8),rect(chap,-.6,-1.49,20.4,13.8),
 rect(chap,...belfry,5.45,5.45),rect(chap,.01,11.5,9.5,3.46),
 rect(chap,-9.6,6.6,4.6,3.5)]
const limit=v=>Math.min(1,Math.max(0,v))
function blend(y,h,d,w){const t=limit(d/w);return h+(y-h)*t*t*(3-2*t)}
function bank(x,z){
 let d=35*35
 for(let i=0,j=pond.length-2;i<pond.length;j=i,i+=2){
   const u=pond[i],v=pond[i+1],dx=pond[j]-u,dz=pond[j+1]-v
   const t=limit(((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz||1))
   d=Math.min(d,(x-u-dx*t)**2+(z-v-dz*t)**2)
 }
 return (inside(x,z,pond)?1:-1)*Math.sqrt(d)
}
// Exclude the service lane at the little south dam from shoreline grading.
// The 3 m terrain diagonal can reach a lane even if its vertices lie outside.
const drive=map.roads[2680][2]
if(drive[0]!==-920.9||drive[1]!==169.7)throw Error('Review campus service entrance')
function southDistance(x,z){
 if(x< -931||z<114)return 10
 let d=100
 for(let k=2;k<drive.length;k+=2){
   const u=drive[k-2],v=drive[k-1],dx=drive[k]-u,dz=drive[k+1]-v
   const t=limit(((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz))
   d=Math.min(d,(x-u-t*dx)**2+(z-v-t*dz)**2)
 }
 return Math.sqrt(d)
}
export const data=new Float32Array(97*145*2)
for(let j=0;j<=144;j++)for(let i=0;i<=96;i++){
 const x=i*3-1152,z=j*3-144,k=(j*97+i)*2
 let y=height(x,z),d=bank(x,z)
 const [u,v]=local(lib,x,z),[p,q]=local(chap,x,z)
 // Keep the sunken courtyard. The outside ring supports a flat walkable deck.
 const outer=Math.max(Math.abs(u)-34.2,Math.abs(v)-51.4)
 if(outer<5)y=blend(y,deck-.021,outer,5)
 if(u>court[0]-1.4&&u<court[2]+1.4&&v>court[1]-1.4&&v<court[3]+1.4)y=survey.court.median-.08
 const yard=Math.max(Math.abs(p)-12,Math.abs(q)-15)
 if(yard<6)y=blend(y,base-.055,yard,6)
 if(d>=0)y=water-Math.min(1.7,d*.41)
 else if(d> -4.8)y=blend(Math.max(water+.07,y),water-d*.31,-d-1.35,3.45)
 const edge=southDistance(x,z)
 if(edge<9){
   y=blend(y,height(x,z),edge-6.3,2.7)
   // The raised end of the drive covers four bank samples. Intersect
   // the shore profile with that embankment instead of flooding the lane.
   d=Math.min(d,(water-y)/.41)
 }
 data[k]=y;data[k+1]=d
}
export function grade(x,z){
 if(x< -1152||x>=-864||z< -144||z>=288)return height(x,z)
 const u=(x+1152)/3,v=(z+144)/3,i=Math.floor(u),j=Math.floor(v)
 const k=(j*97+i)*2,f=u-i,g=v-j
 return f+g<=1?data[k]*(1-f-g)+data[k+2]*f+data[k+194]*g:
    data[k+196]*(f+g-1)+data[k+2]*(1-g)+data[k+194]*(1-f)
}
// Mown precinct, leaving mapped roads, hardscape and the lake intact.
export function lawn(x,z){
 if(x< -1151.72||x> -874||z< -66||z>162)return false
 if(x< -1145&&z>84)return false
 if(x< -1020&&z< -42-(x+1056)*.3||x< -1115&&z>40||z>147&&x< -1011)return false
 if(x> -930&&z>127||x< -1110&&z>97)return false
 return !inside(x,z,pond)
}
export function cover(i,j,pixels){
 for(let k=0;k<288*288;k++){
   const x=i*144+(k%288+.5)*.5,z=j*144+((k/288|0)+.5)*.5
   const n=4*k
   if(!lawn(x,z)||pixels[n+2]>pixels[n]*1.65)continue
   pixels.set([111,139,67],n)
 }
}
