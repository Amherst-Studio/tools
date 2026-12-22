// Distant representation of 3825, 3826 and 1110. Reuse the same surveyed
// axes and contact heights, retain the nine stair steps of the cap.
import {gardenSolids} from './garden.mjs'
import {height} from '../graded-height.mjs'
import {stone} from '../curbstone.mjs'

export function farGarden(m,features){
 const solids=gardenSolids(features)
 for(let k=0;k<2;k++){
  const [x,z,d]=solids[k]
  m.frame(x,height(x,z)+(k ? .014 : 0),z)
  m.rod([0,-.105,0],[0,.158,0],d/2,.061,'#45423e',8)
  m.rod([0,.158,0],[0,2.821,0],.061,.055,'#45423e',8)
  m.rod([0,2.821,0],[0,2.872,0],.055,.115,'#706655',8)
  const pt=(i,j)=>{
   const lat=Math.PI*i/6,a=Math.PI*j/4,r=.218*Math.cos(lat)
   return [r*Math.cos(a),3.05+.218*Math.sin(lat),r*Math.sin(a)]
  }
  for(let j=0;j<8;j++){
   for(let i=-2;i<2;i++)
    m.quad(pt(i,j),pt(i+1,j),pt(i+1,j+1),pt(i,j+1),i===-2?'#d8d5c7':'#edece1')
   m.tri(pt(2,j),[0,3.268,0],pt(2,j+1),'#edece1')
  }
 }
 const [x,z,length,depth,yaw]=solids[2],span=length/9
 m.frame(x,0,z,yaw)
 for(let i=0;i<9;i++){
   const a=-length/2+i*span+.003,b=a+span-.006,[X,,Z]=m.point((a+b)/2,0,0)
   const top=height(X,Z)+.4
   const ring=(height,d)=>[[a,height,-d],[a,height,d],[b,height,d],[b,height,-d]].map(p=>m.point(...p))
   const base=ring(top-.55,.129),joint=ring(top-.073,.129)
   const rim=ring(top-.073,depth/2),cap=ring(top,depth/2)
   for(let k=0;k<4;k++){
     const l=(k+1)%4
     stone(m,base[k],base[l],joint[l],joint[k],(5*i+1)%8,0,.84)
     stone(m,rim[k],rim[l],cap[l],cap[k],(5*i+7)%8,0,.22)
   }
   stone(m,cap[1],cap[2],cap[3],cap[0],(5*i+7)%8,.26,.92)
 }
 m.frame()
}
