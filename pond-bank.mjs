// Local x and z are metres east and south. Trail alignment and the two
// beaches are from the public OSM extract. Bank grades and verge widths
// interpolate the 3DEP ground. Stay off the shared road grading layer.
import site from '../src/pond-shore.json' with {type:'json'}
import rules from '../Unity/Assets/Resources/RoadRules.json' with {type:'json'}
import {height} from './graded-height.mjs'
import {inside,mix,clamp} from '../src/geo.js'
export const smooth=(a,b,t)=>{const q=clamp((t-a)/(b-a));return q*q*(3-2*q)}
function coords(line){
 const p=[]
 for(let i=0;i<line.length;i+=2)p.push([line[i],line[i+1]])
 return p
}
export function near(x,z,pts){
 let best=Infinity,i=0,f=0,across=0
 for(let j=1;j<pts.length;j++){
   const a=pts[j-1],b=pts[j],u=b[0]-a[0],v=b[1]-a[1],e=x-a[0],s=z-a[1]
   const n=u*u+v*v,t=clamp((e*u+s*v)/(n||1))
   const d=(e-t*u)**2+(s-t*v)**2
   if(d<best){best=d;i=j;f=t;across=(s*u-e*v)/Math.sqrt(n||1)}
 }
 return {i,f,across,d:Math.sqrt(best)}
}
const shore=coords(rules.pond);shore.push(shore[0])
export const bank=(x,z)=>Math.min(35,near(x,z,shore).d)*(inside(x,z,rules.pond)?-1:1)
export const jackson=site.jackson.points
export const east=site.frost.points.slice(8).reverse()
export const south=site.south.points
export const spur=site.spur.points
export const lot=site.lot.points
export const deck=site.fishing.points
export const deckY=-27.11
export const sand=site.sand.points
export const beach=site.beach.points
export const polygonGap=(x,z,p)=>near(x,z,p).d*(inside(x,z,p.flat())?-1:1)
export const mixAt=(n,a)=>mix(a[n.i-1],a[n.i],n.f)
export const groundPath=[...jackson,...east.slice(1)]
// The aerial shows an almost straight worn path across the field and
// much narrower dirt tread on the steep northern shore.
const terrace=[-26.18,-24.65,-24.56,-25.04,-27.42,-26.25,-26.87,-26.69,-26.25,-26.81,-27.9,-28.11,-28.11,-28.03,-27.92,-27.43,-27.67,-27.49,-27.28,-26.38,-26.18,-25.73,-24.15,-22.96]
const fullLevel=[...terrace,-22.44,-22.27,-22.29,-22.17,-21.98,-21.75,-21.41]
const southGrade=[height(...south[0]),-23.32,-25.92]
const spurGrade=[southGrade[2],deckY-.083]
// Cushman Brook deposits a fan in the lake. Fingered banks, the two
// pockets of open water and the little isolated bar follow the 2025
// orthophoto. The inner pools remain below the common water plane.
export const bars=[
 [[-186,-2964],[-181,-2968],[-166,-2970],[-161,-2972],[-152,-2968],[-143,-2968],[-149,-2973],[-170,-2973],[-183,-2975],[-189,-2980],[-187,-2986],[-178,-2993],[-172,-2985],[-161,-2979],[-148,-2979],[-170,-2989],[-171,-2995],[-157,-2991],[-139,-2995],[-133,-2987],[-121,-2975],[-110,-2973],[-118,-2985],[-121,-2999],[-110,-2997],[-100,-2988],[-90,-2984],[-80,-2971],[-61,-2952],[-43,-2918],[-73,-2936],[-101,-2951],[-116,-2954],[-132,-2960],[-154,-2960],[-166,-2956],[-178,-2955],[-185,-2957]],
 [[-147,-2949],[-140,-2953],[-134,-2953],[-131,-2949],[-136,-2946],[-142,-2947]]
]
for(const p of bars)p.push(p[0])
export const barGap=(x,z)=>Math.min(...bars.map(p=>polygonGap(x,z,p)))
const coast=(x,z)=>{
 const d=bank(x,z),y=height(x,z)
 if(x< -372||x> -9||z< -3141||z> -2811||d>28)return y
 const t=smooth(-214,-199,x)*smooth(-134,-148,x)*smooth(-2889,-2906,z)
 const slope=mix(.38,.175,t)
 if(d<=0)return -28.96+Math.max(-1.25,d*slope)
 return mix(-28.96+d*slope,Math.max(-28.89,y),smooth(0,mix(2.7,26.5,t),d-1.5))
}
export const layout={x:-450,z:-3168,n:151,h:94}
const {x:x0,z:z0,n,h}=layout
const patch=new Float32Array(n*h)
const ground=new Float32Array(n*h)
function relief(x,z,original){
 let y=original
 const d=bank(x,z)
 if(x> -421&&z< -2992){
   const q=near(x,z,jackson)
   const width=q.i<6?10:6.5
   const cover=smooth(width,2,q.d)*smooth(-421,-411,x)
   if(cover>0&&d>0){
     const level=mixAt(q,terrace)+clamp(q.across,-1.4,1.4)*-.017
     // Keep land falling towards the water on the lake side, independent
     // of the walking line. The 3 m terrain cannot resolve vertical steps.
     const fall=q.across>0?Math.min(1,d/Math.max(1.5,d+q.across-1.68)):1
     const high=Math.min(level,-28.96+Math.min(.52*d,(level+28.96)*fall))
     y=mix(y,high,cover)
   }
   if(x> -399&&z> -3045&&d>0){
     const w=smooth(10,1,polygonGap(x,z,sand))
     y=mix(y,-28.96+.169*d+.048*Math.sin(z*1.09)*clamp(d),w)
   }
 }
 if(z> -2945&&x< -89&&x> -167&&d>0){
    const q=near(x,z,south),l=near(x,z,spur)
    const shelf=mixAt(q,southGrade)
    y=mix(y,shelf,smooth(7,1.85,q.d)*smooth(-89,-105,x))
    const nearDeck=polygonGap(x,z,deck)
    y=mix(y,mixAt(l,spurGrade),smooth(8,1.96,l.d))
    // The fishing platform is supported on piles above the sloped bank.
    y=mix(y,Math.min(deckY-.146,-28.96+.37*d),smooth(3.9,.05,nearDeck))
 }
 if(x> -197&&x< -35&&z> -3006&&z< -2910&&d<0){
   const gap=barGap(x,z)
   const cap=-28.78+.074*Math.sin(x*.46+z*.09)+.062*Math.cos(z*.42-x*.16)
   y=mix(y,cap,smooth(3,-.85,gap))
 }
 return y
}
for(let j=0;j<h;j++)for(let i=0;i<n;i++){
 const x=x0+3*i,z=z0+3*j,k=j*n+i
 const base=coast(x,z),p=relief(x,z,base)
 ground[k]=p
 if(Math.abs(p-base)>.0001)patch[k]=p
}
// Project a smooth longitudinal profile back onto the actual triangles.
// Precompute their barycentric weights. Constrain the bank only on land,
// leaving the water plane, road and unmodified survey samples untouched.
const constraints=[]
for(let j=1;j<groundPath.length;j++){
 const [x,z]=groundPath[j-1],[a,b]=groundPath[j],L=Math.hypot(a-x,b-z),steps=Math.ceil(L/.10)
 for(let k=0;k<steps;k++){
   const f=k/steps,e=mix(x,a,f),s=mix(z,b,f)
   if(e< -420||s> -2922)continue
   const u=(e-x0)/3,v=(s-z0)/3,i=Math.floor(u),r=Math.floor(v),p=u-i,q=v-r,o=i+r*n
   const nodes=p+q<=1?[[o,1-p-q],[o+1,p],[o+n,q]]:[[o+1+n,p+q-1],[o+1,1-q],[o+n,1-p]]
   const target=mix(fullLevel[j-1],fullLevel[j],f)
   const du=(a-x)/L,dv=(b-z)/L
   const slopes=p+q<=1?[-du-dv,du,dv]:[du+dv,-dv,-du]
   for(let l=0;l<3;l++)nodes[l].push(slopes[l])
   constraints.push({nodes,target,mutable:nodes.filter(([k])=>bank(x0+(k%n)*3,z0+Math.floor(k/n)*3)>.45)})
 }
}
const before=ground.slice()
for(let pass=0;pass<18;pass++){
 for(const {nodes,target,mutable} of constraints){
   const offset=target-nodes.reduce((v,[k,w])=>v+w*ground[k],0)
   const norm=mutable.reduce((v,[k,w])=>v+w*w,.04)
   const gradient=nodes.reduce((v,[k,,g])=>v+g*ground[k],0)/3
   const excess=clamp(gradient,-.19,.19)-gradient
   const weight=mutable.reduce((v,[k,,g])=>v+g*g,.04)
   for(let [k,w,g] of mutable)
     ground[k]=clamp(ground[k]+.06*offset*w/norm+2.22*excess*g/weight,Math.max(-28.76,before[k]-1.12),before[k]+1.6)
 }
 constraints.reverse()
}
for(let k=0;k<ground.length;k++)if(ground[k]!==before[k])patch[k]=ground[k]
export const grade=Buffer.from(patch.buffer)
export function Y(x,z){
 const u=(x-x0)/3,v=(z-z0)/3,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*n+i
 if(i<0||j<0||i>=n-1||j>=h-1)return height(x,z)
 return a+b<=1?ground[k]*(1-a-b)+ground[k+1]*a+ground[k+n]*b:
 ground[k+n+1]*(a+b-1)+ground[k+1]*(1-b)+ground[k+n]*(1-a)
}
