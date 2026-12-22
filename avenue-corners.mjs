// Strong St at East Pleasant and the Eastman Lane signal. Use the local
// OSM crossing nodes and path traces, Amherst sidewalk records 166, 174,
// 176, 177, 178 and spring 2025 MassGIS imagery. All dimensions in metres.
import {mix,inside} from '../src/geo.js'
import {height} from './graded-height.mjs'
import {plane} from './site-tools.mjs'
import {stone} from './curbstone.mjs'
import {greenEdge} from './curb-margins.mjs'

const ties=new Map()
export function localCorner(name,x,z,at,r,l,sign,A,B){
 const east=name==='East Pleasant Street'
 // The path through the signal runs diagonally across the lawn to the
 // campus buildings. No pair of sidewalks runs up the center of that lawn.
 if(east&&z> -1025&&z< -840||name==='Eastman Lane'&&x> -102)return true
 if(name==='Strong Street'&&x< -136||east&&z>164&&z<210){
   const which=east?(z<187?'north':'south')+(sign===1?'E':'W'):sign===1?'strongS':'strongN'
   const dir=which.startsWith('south')?-1:1
   const t=dir>0?B:A,q=dir*l*.5
   const edge=r+.065,center=at(q,edge+t.edge+t.width*.5)
   const dist=Math.hypot(center[0]+160.3,center[1]-187.1)
   if(!ties.has(which)||ties.get(which).dist<dist)
      ties.set(which,{dist,curb:at(q,edge+.143),center:[...center,.133,t.width]})
   return true
 }
 // South side of Strong only, east side of East Pleasant ends at the
 // landing. Do not continue the assumed walk across the adjacent yards.
 return name==='Strong Street'&&sign<0&&x< -41||east&&sign>0&&z>=210&&z<254
}

// Sections normal to an irregular centre path. Clip every top triangle
// against the same grid and diagonal used in the wheel and foot queries.
function ribbon(m,points,kind='walk'){
 const curb=kind==='curb',pad=kind==='pad',path=[]
 for(let [x,z,h=curb?.142:.133,w=curb?.28:1.69]of points){
   const a=path.at(-1),b=[x,z,h,w]
   if(!a){path.push(b);continue}
   const n=Math.ceil(Math.hypot(x-a[0],z-a[1])/1.58)
   for(let i=1;i<=n;i++)path.push(b.map((v,j)=>mix(a[j],v,i/n)))
 }
 const edge=path.map(([x,z,h,w],j)=>{
    const a=path[Math.max(j-1,0)],b=path[Math.min(j+1,path.length-1)]
    const s=w*.5/Math.hypot(b[0]-a[0],b[1]-a[1])
    return [-1,1].map(t=>[x+(a[1]-b[1])*t*s,z+(b[0]-a[0])*t*s,h])
 })
 for(let k=1;k<path.length;k++){
   const [a,b]=edge[k-1],[c,d]=edge[k],slot=k%8
   const poly=[[...a,0,0],[...b,0,1],[...d,1,1],[...c,1,0]]
   plane(poly,cut=>{
      for(let t=2;t<cut.length;t++){
        const tri=[cut[0],cut[t-1],cut[t]]
        for(const [x,z,h,u,v] of tri){
           m.pos.push(x,height(x,z)+h,z)
           if(curb)m.col.push(-14,((slot&1)+.004+u*.992)*.5,((slot>>1)+.55+.29*v)*.25)
           else if(pad)m.col.push(-7,u*2,v*5)
           else m.col.push(-6,((k&1)+u)*.5,((k>>1&1)+v)*.5)
        }
      }
   })
   if(pad)continue
   for(const [p,q] of [[a,c],[d,b]]){
      const pt=([x,z,h],top)=>[x,height(x,z)+(top?h:-.08),z]
      stone(m,pt(p,true),pt(q,true),pt(q,false),pt(p,false),slot,.49,.247)
   }
 }
}
export function strongCorner(m){
 if(ties.size!==6)throw Error('Missing Strong Street ties')
 const {northW,northE,southW,southE,strongS,strongN}=Object.fromEntries(ties)
 console.log('Strong Street ties',JSON.stringify(Object.fromEntries(ties)))
 m.frame()
 const walk=(...p)=>ribbon(m,p),curb=(...p)=>ribbon(m,p,'curb')
 // West walk follows the OSM jog and locally visible edge. The parallel
 // plow line is several metres farther west at the middle of this section.
 walk(northW.center,[-167.43,171.3],[-167.48,174.22,.133,1.96],[-166.64,175.36,.128,1.86],
      [-166.81,183.9,.13,1.73],[-167.54,192.36,.127,1.8],[-167.88,195.18,.066,2.05],
      [-168.14,197.1,.041,2.32],[-168.58,200.2,.115,1.85],[-170.74,204.57],southW.center)
 walk([-167.32,196.75,.039,2.37],[-166.22,196.93,.028,2.34])
 curb(northW.curb,[-163.93,176.2],[-164.92,187.05],[-166.05,194.35,.116],
      [-166.35,195.73,.032],[-166.7,198.04,.033],[-167.23,201.98,.132],southW.curb)
 // One continuous footway turns from the side road to the western ladder.
 // The second landing is for the longer north-south crossing.
 walk(strongS.center,[-145.2,193.61],[-148.56,193.31,.133,1.75],
      [-150.55,193.59,.102,1.83],[-152.63,194.25,.058,2.07],
      [-154.32,195.56,.109,1.82],[-155.25,196.89,.091,1.98],
      [-155.98,198.52,.037,2.19],[-156.86,198.56,.027,2.11])
 walk([-152.54,193.97,.059,2.25],[-152.31,192.21,.027,2.35])
 walk(northE.center,[-151.16,171.17,.133,1.72],[-151.69,178.53,.068,2.1],[-151.77,180.09,.027,2.21])
 curb(northE.curb,[-154.01,175.48],[-153,178.08,.123],[-153.05,179.72,.038])
 curb([-150.26,180.07,.029],[-149.18,181.73,.124],[-146.66,182.71],[-142.71,183.79],[...strongN.curb,.026])
 curb(strongS.curb,[-147.12,192.64],[-150.77,192.45,.046],[-153.11,193.08,.037],
      [-154.67,194.01,.107],[-155.74,195.92,.111],[-156.56,197.15,.036],
      [-157,199.37,.031],[-157.49,202.94,.106],[...southE.curb,.026])
}
export function eastmanCorner(m){
 m.frame()
 for(const poly of lawns)if(poly[1]<0)greenEdge(poly)
 // The west path is dark asphalt. It has a single light concrete landing.
 ribbon(m,[[-62.97,-929.54,.025,2.61],[-61.61,-929.82,.055,3.09],
    [-59.36,-930.17,.051,3.12],[-58.04,-930.45,.028,2.74]])
 ribbon(m,[[-48.41,-931.53,.029,2.67],[-46.66,-931.68,.05,2.72],
    [-44.17,-930.12,.06,2.52],[-15.73,-911.21,.061,2.53],
    [-13.47,-909.54,.053,2.84],[-12.72,-907.62,.026,2.37]])
 // Curb returns on the Tillson Farm approach, beyond the through stripe.
 ribbon(m,[[-50.78,-957.91,.025],[-50.41,-954.36,.078],[-49.46,-952.49],
    [-48.25,-951.37],[-46.44,-950.77],[-43.94,-950.47],[-38.49,-950.64,.041]],'curb')
 ribbon(m,[[-48.14,-931.88,.037],[-47.29,-935.48,.105],[-45.97,-937.47],[-43.6,-939.45],
     [-40.74,-940.68],[-35.52,-941.55],[-30.2,-941.63,.032]],'curb')
}
const approaches={
 '-2,1':[
  [-156.04,176.34,-153.64,177.18,-152.97,179.5,-150.3,181.02,-147.16,182.66,-144,183.6,-144,188,-161,187],
  [-161,188,-144,188,-144,192.49,-149.67,192.22,-153.03,192.98,-154.79,194.28,-156.56,197.07,-157.42,201.54,-161,199]],
 '-1,-7':[
  [-54,-952,-50.63,-955,-49.34,-952.31,-47.96,-951.24,-45.65,-950.48,-40,-950.55,-40,-945,-53,-944],
  [-53,-944,-39,-945,-35.21,-941.55,-41,-940.43,-43.59,-939.3,-46,-937.31,-47.23,-935.3,-48.41,-931.36,-53,-931],
  [-61.18,-956,-61.37,-950.14,-62.4,-947.55,-65.73,-945.9,-68.01,-945,-66,-942,-54,-944,-54,-955],
  [-58.04,-933.92,-59.84,-935.11,-64.4,-935.76,-67.49,-935.51,-67,-940,-54,-944,-53,-934]]
}
export function applyFlares(key,pixels){
 if(!approaches[key])return
 const [u,v]=key.split(',').map(Number)
 for(let p of approaches[key]){
   const x=p.filter((_,i)=>!(i%2)),z=p.filter((_,i)=>i%2)
   const i0=Math.max(0,Math.floor(2*(Math.min(...x)-144*u))),i1=Math.min(288,Math.ceil(2*(Math.max(...x)-144*u)))
   const j0=Math.max(0,Math.floor(2*(Math.min(...z)-144*v))),j1=Math.min(288,Math.ceil(2*(Math.max(...z)-144*v)))
   for(let j=j0;j<j1;j++)for(let i=i0;i<i1;i++){
     const k=(288*j+i)*4
     if(pixels[k+1]===86&&pixels[k+2]===101)continue
     if(inside(144*u+(i+.5)*.5,144*v+(j+.5)*.5,p))pixels.set([89,86,101],k)
   }
 }
}

// Trace the lawn boundary separately from the overhead cover. A canopy or
// a shadow alone cannot tell us whether the ground is paved. Preserve the
// whole source roadway, curb approaches and NOAA class channel.
const lawns=[
 [-47.81,-931.81,-46.95,-935.29,-45.76,-937.22,-43.39,-939.14,-40.53,-940.39,-35.51,-941.19,-31,-941.31,
   6,-937.67,7.11,-932.18,-15.73,-929.43,-15.12,-913.45,-16.23,-911.24],
 [-47.81,-930.28,-15.84,-910.04,-16.11,-903.76,-36.39,-905.67,-41,-880.56,-43.21,-883.01],
 [-59.86,-928.43,-71.19,-927.32,-88.11,-921.53,-95.39,-916.46,-96.7,-891,-57.1,-892.1],
 [-46.68,-952.02,-49.32,-955.28,-52,-967.12,-39,-966.55,-40.72,-960.2,-36.8,-958.79,-38.42,-951.36],
 [-157,202.36,-153.81,197.48,-148.26,195.16,-143.97,195.31,-144.18,236.27,-160.36,233.15],
 [-151.3,177.22,-147.4,181.34,-144.31,182.46,-144.51,146,-149.04,149.43]]
const lots=[
 [-37.25,-950.26,-36.71,-960.92,-30.06,-962.42,-30.1,-972.38,-13,-973.01,
   -12.76,-961.64,1.61,-961.85,.98,-974.09,11.43,-974.72,12.44,-943.49,-21,-947.93],
 [-15.77,-929.93,8.13,-932.19,11.15,-931,12.07,-938.56,23.41,-937.29,
  25,-915.04,-7.93,-910.18,-9.08,-916.89,-14.64,-916.04]]
// Surface plan for the scenery audit. Inferred lawns cannot override
// pavement already present in the unmodified street source.
export function junctionSurface(key,x,z){
 if(approaches[key]?.some(p=>inside(x,z,p)))return 'asphalt'
 if(!['-1,-7','0,-7','-2,1'].includes(key))return
 if(lots.some(p=>inside(x,z,p)))return 'asphalt'
 if(lawns.some(p=>inside(x,z,p)))return 'lawn'
}
export function stationSurface(key,pixels){
 const [u,v]=key.split(',').map(Number)
 if(!((v===-7&&(u===-1||u===0))||v===1&&u===-2))return
 for(const p of [...lots,...lawns]){
    const grass=lawns.includes(p)
    const x=p.filter((_,i)=>!(i%2)),z=p.filter((_,i)=>i%2)
    const i0=Math.max(0,Math.floor(2*(Math.min(...x)-144*u))),i1=Math.min(288,Math.ceil(2*(Math.max(...x)-144*u)))
    const j0=Math.max(0,Math.floor(2*(Math.min(...z)-144*v))),j1=Math.min(288,Math.ceil(2*(Math.max(...z)-144*v)))
    for(let j=j0;j<j1;j++)for(let i=i0;i<i1;i++){
       const k=(288*j+i)*4
       if(pixels[k+1]===86&&pixels[k+2]===101)continue
       if(inside(144*u+(i+.5)*.5,144*v+(j+.5)*.5,p))pixels.set(grass?[111,139,67]:[89,86,101],k)
    }
 }
}
// The visible north row by the diagonal path. Spacing follows the
// orthophoto. The vehicles and planting are original scenic details.
export function eastmanPlanting(blocks){
 for(let j=0;j<2;j++){
   const section=blocks.get(j?'0,-7':'-1,-7')
   if(!section)continue
   const {instances,mesh:m}=section
   for(let k=0;k<=9;k++){
     const x=-15.19+k*2.46,z=-929.66-k*.226
     if((x>=0)!==!!j)continue
     const pt=(u,v)=>[x+u+v*.092,height(x+u+v*.092,z+v)+.017,z+v]
     m.frame()
     m.quad(pt(-.051,0),pt(-.051,5.3),pt(.051,5.3),pt(.051,0),'#d4d1bc')
     if([2,5,7].includes(k)){
        const u=x+1.47,v=z+2.56
        instances.push([44+k%5,u,height(u,v)+.012,v,k===7?3.05:-.092,.927,1,.927])
     }
   }
 }
 const {instances}=blocks.get('-1,-7')
 for(let i=0;i<5;i++){
   const x=-18.8+4.09*i,z=-934.06+i*.202
   if(x<0)instances.push([6+i%3,x,height(x,z)-.085,z,i*1.368,.224,.132,.221])
 }
 for(let [x,z,model] of [[-38.4,-901.92,15],[-36.58,-891.92,18],[-38.68,-923.84,8],
    [-29.28,-916.51,7],[-47.3,-1000.7,16],[-42.01,-991.13,18],[-31.31,-965.65,7]]){
   const b=model>9?.52:.24,h=model>9?.71:.16
   instances.push([model,x,height(x,z)-.062,z,x+z,b,h,b])
 }
}
