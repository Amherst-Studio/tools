// Local curb returns and approach panels, projected from the MassGIS spring
// 2025 aerial at the regional school crossroads. The ends use the adjacent
// generator's actual miter, width and offset, not a second set of guesses.
import {plane} from './site-tools.mjs'
import {height} from './graded-height.mjs'
import map from './map-native.mjs'
import {edgeWidth} from './widths.mjs'
import {inside,mix,project} from '../src/geo.js'
const ties={}
export function approach(name,a,b,at,r,l,sign,A,B){
 const chestnut=name==='Chestnut Street'&&a>=318&&a<360&&Math.abs(b-776)<9
 if(!chestnut)return false
 const end=(a<337?'west':'east')+(sign>0?'S':'N')
 const direction=end.startsWith('east')?1:-1
 const q=l*direction*.5,t=direction>0?B:A
 const edge=r+.065,center=at(q,edge+t.edge+t.width*.5)
 const dist=Math.hypot(center[0]-337,center[1]-775.5)
 if(!ties[end]||ties[end].dist<dist)ties[end]={center,width:t.width,curb:at(q,edge),dist}
 return true
}
export function schoolCorners(m){
 if(Object.keys(ties).length!==4)throw Error('Review school approach connections')
 m.frame()
 // Center, elevation over the actual terrain and width. Small radius
 // turns get more sections. A shared normal joins every pair of panels.
 function strip(points,curb=false){
   const row=[]
   const offset=curb?.142:.133
   for(let i=0;i<points.length;i++){
     const [x,z,h=offset,w=curb?.265:1.66]=points[i]
     if(!i){row.push([x,z,h,w]);continue}
     const p=row.at(-1),n=Math.ceil(Math.hypot(x-p[0],z-p[1])/1.56)
     for(let k=1;k<=n;k++)row.push([x,z,h,w].map((v,j)=>mix(p[j],v,k/n)))
   }
   const edges=row.map(([x,z,h,w],j)=>{
      const a=row[Math.max(0,j-1)],b=row[Math.min(row.length-1,j+1)]
      const d=.5*w/Math.hypot(b[0]-a[0],b[1]-a[1])
      return [-1,1].map(k=>[x+k*(a[1]-b[1])*d,z+k*(b[0]-a[0])*d,h])
   })
   for(let i=1;i<edges.length;i++){
      const [a,b]=edges[i-1],[c,d]=edges[i]
      const poly=[[...a,0,0],[...b,0,1],[...d,1,1],[...c,1,0]]
      plane(poly,points=>{
        for(let j=2;j<points.length;j++){
           const tri=[points[0],points[j-1],points[j]]
           if(curb)m.tri(...tri.map(([x,z,h])=>[x,height(x,z)+h,z]),i%3?'#a7a497':'#ada899')
           else for(const [x,z,h,u,v] of tri){
              m.pos.push(x,height(x,z)+h,z)
              m.col.push(-6,(u+(i&1))*.5,(v+(i>>1&1))*.5)
           }
        }
      })
      for(const [p,q] of [[a,c],[d,b]]){
         const pt=([x,z,h],top)=>[x,height(x,z)+(top?h:-.08),z]
         m.quad(pt(p,true),pt(q,true),pt(q,false),pt(p,false),curb?'#777568':'#827c71')
      }
   }
 }
 const {westN,westS,eastN,eastS}=ties
 // Northern entrance. The sidewalk sweeps back across the broad flare
 // and follows the east side of the school approach.
 strip([eastN.center,[357,770.41,.133,1.77],[354.58,770.06,.092,1.96],
    [352.6,769.59,.053,2.44],[350.93,768.66,.074,2.8],[349.17,767.03,.112,2.99],
    [347.8,764.89,.133,3.12],[347.06,762.5,.133,3.16],[346.87,759.7,.133,3.2],
    [347.39,754.37,.133,3.18],[348.71,749.76,.133,3.21],[350.72,744.65,.133,3.23],
    [353.86,738.56,.13,3.21],[356.6,734.1,.065,2.63],[361.4,726,.026,1.97]])
 strip([[352.02,770.25,.058,2.4],[351.76,771.84,.036,2.42],[351.56,773.76,.026,2.36]])
 // School drive and Chestnut crossings share the southeast landing.
 strip([[355.46,783.66,.027],[353,782.99,.065],[350.91,782.08,.046,1.85],
    [348.01,781.74,.098],[345.6,781.75,.133],[343.68,782.16,.121],[341.42,782.84,.075],
    [339.89,783.66,.028,2.13]])
 strip([[350.88,782.1,.052,2.1],[351.07,780.71,.027,2.24]])
 strip([westS.center,[322.84,779.44,.133],[325.2,779.67,.113],[327.32,780.12,.081,1.83],
    [329.91,781.19,.028,2.14]])

 // Curb returns on the four quadrants, stopping short of each ramp.
 strip([eastN.curb,[356.2,774.49],[353.19,773.96,.036],[350.29,773.46,.034],
    [348.24,771.37],[346.48,768.68],[345.6,765.88],[345.21,762.14],[345.24,759.63],
    [345.76,754.25],[347.11,749.23],[349.24,744.09],[352.53,737.68,.1],[355.49,732.86,.027]],true)
 strip([westN.curb,[322.37,770.56,.119],[325.57,770.18,.087],[327.97,769.41,.048],[329.15,768.25,.026]],true)
 strip([westS.curb,[324.69,777.88],[327.1,778.59,.126],[329.16,779.51,.085],[330.36,780.43,.032],
    [329.57,783.04,.034],[328.86,789.3,.098],[327.73,794,.046],[326.39,800,.023]],true)
 strip([eastS.curb,[355.94,781.53],[352.27,780.96,.03],[350.24,780.68,.027],
    [345.49,780.83,.116],[343.27,781.32,.133],[341.16,782.02,.084],[339.71,782.72,.029],
    [339.19,784.91,.037],[338.08,789.47,.106],[335.63,799.23,.022]],true)
}
// Broad flare of the northern driveway. This only changes the horizontal
// pavement mask. Keep all height samples, road nodes and land use classes.
const flare=[324.6,770.4,328.1,769.4,330.6,766.7,331.6,762.2,331.45,756.4,
 331.4,748.7,335.2,739.47,340.43,736.9,352.2,736.66,348.89,744.09,
 346.81,749.25,345.46,754.25,344.96,759.64,345.28,765.9,346.2,768.69,348.01,771.5,350.13,773.7,
 349.85,777.91,324.8,774.2]
// Limit the hand-drawn verge to the outside of the registered carriageway.
// The school flare predates the shift of the bend toward the north.
const [,kind,points]=map.roads.filter(r=>r[1]>=0)[857]
const legs=[]
for(let i=2;i<points.length;i+=2){
 const a={x:points[i-2],z:points[i-1]},b={x:points[i],z:points[i+1]}
 if(Math.max(a.x,b.x)<313||Math.min(a.x,b.x)>377)continue
 legs.push({i,a,b,length:Math.hypot(b.x-a.x,b.z-a.z)})
}
function pavement(x,z){
 if(x<=317||x>=373||z<766||z>786)return false
 for(const {i,a,b,length}of legs){
   const q=project(x,z,a,b),f=Math.hypot(q.x-a.x,q.z-a.z)/length
   if(q.d<=edgeWidth(kind,points,i,f)*.5+.065)return true
 }
 return false
}
export function schoolApron(x,z){
 return (x>=324&&x<=353&&z>=736&&z<=778&&inside(x,z,flare))||pavement(x,z)
}
// A grass strip separates the walks from Chestnut and the southern drive.
// The edge under the scored concrete prevents the lower-detail footpath
// layer from showing through in the verge. Do not recolor any roadway.
const verges=[
 [345.14,758.85,345.55,765.76,346.3,768.6,348.27,771.62,350.33,773.6,
  360.85,775.15,371.9,777.22,372.2,770.62,363.1,769.02,355,767.76,351.4,766,
  349.75,763.02,349.27,758.83,349.8,753.3,352.15,747.38,355.29,738.97,
  353.06,736.29,349.1,743.87,346.97,749.33,345.48,754.22],
 [340.06,783.06,343.44,781.46,346.74,780.91,352.27,781.09,359,782.06,
  370.6,784.23,370.02,788.55,355.3,785.84,347.67,785.34,344.11,786.77,
  339.62,800.02,335.76,799.2,338.31,789.51,339.35,785.16],
 [317.4,777.26,324.46,777.97,326.96,778.66,329.17,779.65,330.23,780.53,
  329.42,783,328.59,789.97,326.23,799.78,323.92,799.42,327.61,782.3,317.12,780.12]
]
export function schoolVerge(x,z){
 return x>317&&x<373&&z>735&&z<801&&verges.some(p=>inside(x,z,p))&&!pavement(x,z)
}
export function applyApron(key,pixels){
 if(key!=='2,5')return
 for(let j=30;j<162;j++)for(let i=58;i<170;i++){
    const x=288+(i+.5)*.5,z=720+(j+.5)*.5
    if(schoolApron(x,z))pixels.set([89,86,101],(288*j+i)*4)
    else if(schoolVerge(x,z))pixels.set([111,139,67],(288*j+i)*4)
 }
}
