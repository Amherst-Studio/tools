import {driveCenter} from './wildwood-drive.mjs'
// Local coordinates in metres, east and south. Interpret the pre-rebuild
// campus from MassDOT project 606229 sheets 5-7 and 11-15 and MassGIS 2025.
// Keep the recorded crossings and the ends of the school's existing slabs.
import {schoolFrame} from './school-sites.mjs'
import {inside} from '../src/geo.js'
const middle=schoolFrame('middle').world
const wild=schoolFrame('wild').world
const half=v=>[199.43+18.55*Math.cos(.1415)-v*Math.sin(.1415),467.5+18.55*Math.sin(.1415)+v*Math.cos(.1415)]
const join=v=>middle(v>=-49&&v<=-28?-6.04:-7.65,v)
// Width and height over local grade. All ends of raised sections ramp
// down to the landings. The lane paint is on the road below those lips.
export const segments=[
 ['driveway',1.68,.086,[[37.07,209.08,1.81,.036],[38.81,209.2,2.44,.035],[39.25,211,2.02,.049],[40.61,213.8],[41.18,217.6],[40.06,234.3],[37.78,254.4],[36.48,273.4],[35.22,293.1],[34.98,302.6],[34.66,305.2,2,.057],[34.32,307.62,2.16,.036]]],
 ['maple',2.28,.063,[[48.02,308.06,2.27,.034],[50.43,308.21,2.26,.045],[56.01,308.28],[65.33,308.55],[70.44,307.92],[76.1,306.4],[80.6,303.77],[85.8,299.14,2.45,.038]]],
 ['hall',2.52,.058,[[80.6,303.77,2.5,.055],[...wild(-91.1,0),2.14],[...wild(-90.91,39.82),2.1],[...wild(-91.03,55.67),2.18],wild(-91.42,70.53),[136.3,376.37],[146.02,389.04],[150.59,394.77],[154.81,398.54],[158.37,400.51],[163.51,401.71],[180.34,404.01],[203.25,407.31],[220.49,409.87],[223.1,410.52],[224.84,411.91],[225.46,414.03],half(-52),half(-36.55),half(0),half(36.55),half(45),[211.14,518.55],[211.18,522.11],[212.64,526.31],[216.73,532.27],[222.64,540.12],[227.07,546.45],[229.48,547.33,2.9,.031],[232,546.44,2.66,.033],[245.06,540.34],[269.53,529.36],[276,526.58,2.3,.039]]],
 ['west',1.91,.085,[[282.46,530.25,2.46,.033],join(-186),join(-178),join(-156),join(-130.01)]],
 ['exit',2.15,.112,[[366.78,705.44,2.35,.085],[367.15,709.04],[366.92,712.37],[366.11,715.36],[363.16,721.9],[361.4,726,1.97,.026]]]
]
// The connection to the school runs behind the car park. No lane through
// the courts. Gates and fence axes are the same as in fields.mjs.
export const spurs=[]
for(const v of [-36.55,0,36.55]){
 const [x,z]=half(v)
 spurs.push(['court',1.83,.051,[[x-.81,z-.12],[x-2.23,z-.318,1.8,.029]]])
}
export const route=[[38.81,209.2],...segments[0][3].slice(2),...segments[1][3].slice(0,-1),...segments[2][3].slice(1),...segments[3][3],...[-125,-106,-77,-52,-49,-38,-29,-26,-12,1].map(join),...segments[4][3],
 [356.6,734.1],[353.86,738.56],[350.72,744.65],[348.71,749.76],[347.39,754.37],[346.87,759.7],[347.06,762.5],[349.17,767.03],[352.6,769.59]].map(([x,z])=>[x,z])
// Pavement beyond generic centreline widths. The apron on Strong Street
// narrows from the diagonal crosswalk to the two cycle lanes.
const paved=[
 [[37.1,202.5],[41,208.92],[43.38,211.75],[44.19,215.3],[53.61,215.3],[55.02,210.6],[57.64,205.35],[59.81,201.93],[63.12,197.47],[68,193.2]],
 [[272.7,522.7],[281,518.92],[288.2,534.4],[281.73,538.11]]
]
const key=(i,j)=>Math.floor(i/288)+','+Math.floor(j/288)
const cells=new Map()
function mark(i,j,id){
 const k=key(i,j)
 if(!cells.has(k))cells.set(k,new Uint8Array(288**2))
 cells.get(k)[(j%288)*288+i%288]=id
}
for(const path of paved){
 const X=path.map(v=>v[0]),Z=path.map(v=>v[1]),p=path.flat()
 for(let i=Math.floor(2*Math.min(...X));i<2*Math.max(...X);i++)
 for(let j=Math.floor(2*Math.min(...Z));j<2*Math.max(...Z);j++)if(inside((i+.5)/2,(j+.5)/2,p))mark(i,j,2)
}
// The early apron polygon includes the grass separators along both
// sides. Keep the 30 ft section from the flare to the fork, fitting
// the lateral difference to the 2025 strip of asphalt.
for(let j=431;j<557;j++){
 const z=(j+.5)/2,x=driveCenter(z)
 for(let i=66;i<118;i++){
    const d=(i+.5)/2-x,r=4.572+.06+Math.max(0,z-273)*.19
    if(Math.abs(d)<r)mark(i,j,2)
    else if(Math.abs(d)<10.4)mark(i,j,3)
 }
}
export const schoolSurfaces=cells
export function schoolColor(k,index,r,g,b){
 const action=cells.get(k)?.[index]
 if(action===3)return [111,139,67]
 if(action===2)return [89,86,101]
 if(action===1&&r>146&&r<=205&&g>=151&&g<=183&&b>65&&b<150)return [146,155,67]
}
// Remove only the beige footpath underlay in this corridor. The visible
// edge is now the draped mesh, including the three connections to court gates.
for(const [,w,,path]of [...segments,['middle',2,0,[join(-130),join(3)]]]){
 for(let k=1;k<path.length;k++){
    const [x,z]=path[k-1],[u,v]=path[k],n=Math.ceil(2*Math.hypot(x-u,z-v))
    for(let l=0;l<=n;l++){
       const X=2*(x+(u-x)*l/n),Z=2*(z+(v-z)*l/n)
       for(let i=Math.floor(X-8);i<X+8;i++)for(let j=Math.floor(Z-8);j<Z+8;j++)
         if((i+.5-X)**2+(j+.5-Z)**2<64&&cells.get(key(i,j))?.[(j%288)*288+i%288]!==2&&cells.get(key(i,j))?.[(j%288)*288+i%288]!==3)mark(i,j,1)
    }
 }
}
export function ground(key,pixels){
 if(!cells.has(key))return
 for(let n=0;n<pixels.length;n+=4){
    const color=schoolColor(key,n/4,pixels[n],pixels[n+1],pixels[n+2])
    if(color)pixels.set(color,n)
 }
}
