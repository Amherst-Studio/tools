// Existing canopy meshes provide bark, limbs and individual leaf clusters for
// these beds. Keep the approach plaza open at the entrance of each school.
import {schoolFrame} from './school-sites.mjs'
import {random} from '../src/geo.js'
import {height} from './graded-height.mjs'
import survey from '../src/wildwood-parking.json' with {type:'json'}
import {westShrubs} from './wildwood/shrubs.mjs'
import pad from './wildwood/pad.json' with {type:'json'}
import {loopCars} from './wildwood-parked.mjs'
import {rows,marker,cars} from './wildwood-parking.mjs'
const result=new Map()
for(const name of ['high','middle','wild']){
 const rng=random(name==='high'?1998:1977)
 const {world,a}=schoolFrame(name)
 function add(id,u,v,angle,width,h,depth=width,foot=-.14,finish){
   const [x,z]=world(u,v),key=Math.floor(x/144)+','+Math.floor(z/144)
   if(!result.has(key))result.set(key,[])
   const instance=[id,x,height(x,z)+foot,z,a+angle,width,h,depth]
   if(finish!==undefined)instance.push(finish)
   result.get(key).push(instance)
 }
 function plant(u,v,r){
   const crown=.17*r
   add(6+Math.floor(4*rng()),u,v,rng()*6.28,crown,.108*r,crown*.82,-.29*r)
   add(6+Math.floor(4*rng()),u+.35*r,v+.074,rng()*6.28,.138*r,.082*r,.114*r,-.22*r)
 }
 function tree(u,v,s,kind=10){add(6+kind,u,v,6.28*rng(),s*.94,s)}
 if(name==='wild'){
   for(const [id,u,v,angle,finish] of loopCars(survey))add(id,u,v,angle,.926,.99,.91,.013,finish)
   for(const [i,j] of cars){
     const [x,z,X,Z]=marker(rows[i],j+.5)
     add(44+(i*3+j)%6,(x+X)*.5,(z+Z)*.5,Math.atan2(x-X,Z-z)+(j%2?Math.PI:0),.926,.99,.91,.013)
   }
   for(const u of [-47.25,-37.98])for(let f=0;f<6;f++)for(let k=0;k<2;k++)
      add(6+(f+k)%3,u+k*.65-.32,-5.42+f*.662,6.28*rng(),.165,.125+.009*rng(),.141,-.191)
   for(const u of [-36.31,-34.65,-33.2,-31.62])plant(u,-56.38,.82)
   // Keep the ornamental crown clear of lamp 11618 and the bench.
   for(const [u,v,s,k] of [[-73,-2,1.2,10],[...pad.tree.after,1.32,pad.tree.id-6],[-54.5,-3.88,.36,9],
      [-30,-31.12,.78,12],[-4.3,-31.45,.62,10],[12.41,-31.91,.64,12],[46,9,1.2,10],
      [43,17,.95,9],[44,41,.84,12],[-52,87,.92,9],[-76,64,1.12,11]])tree(u,v,s,k)
   result.get('0,2').push(...westShrubs(schoolFrame('wild')))
 }else if(name==='high'){
   for(const [u,v,s,k] of [[-39.3,38.7,.72,9],[-26,44.6,.67,10],[-16.65,53.2,.62,11],
      [-4,56,.65,9],[8.42,61.13,.81,11],[20.14,68.5,.92,9],[28.45,73.25,.64,11]])tree(u,v,s,k)
   for(let i=0;i<20;i++)plant(1.17+i*1.98,30.1,1.07+.38*Math.sin(i*1.27))
   for(let i=0;i<14;i++)plant(-12.6-6.57*i,1.37,1.04)
   for(const [u,v,r,t] of [[-17.6,14.7,.63,9],[-26,12,.77,12],[-40,17.26,.95,10],[-62,9.2,.89,9],[-77,11.3,.94,11],
      [-89,7.1,.89,3],[30.7,40.7,.77,9],[42.72,21.5,1.13,11],[47.3,8.2,.86,12]])tree(u,v,r,t)
 }else{
   for(const u of [1.62,3.29,7.64,13.25,20.67,29.48,39.82,49.22,54.44,59.99])plant(u,1.51,1.09)
   for(const v of [-72,-63,-50.4,-27,-17.2,-6.5])plant(-2.21,v,1.2)
   for(const [u,v,s,k] of [[-4.38,-68,1.02,9],[-4.04,-55.34,.76,11],[-4.17,-16.5,.78,9],
     [-29,-2,1.01,11],[-26.56,-19,.78,9],[-25.05,-72,.91,11],[-32,-104,.94,9],[-38,-111,.98,12],
     [2,8,.88,9],[56,15,1.14,11],[48,14,.94,12]])tree(u,v,s,k)
   // Representative cars in the marked off-street bays. Keep the drive,
   // doors, painted separator, curb ramp and pedestrian crossing open.
   for(const [i,j] of [[1,0],[3,2],[5,1],[8,4],[10,3],[11,0],[14,1]]){
     add(44+j,21.3+i*2.89,7.64,.171+(i%3?0:Math.PI),.92,.99,.902,.012)
   }
   for(const [i,j] of [[-7,5],[-4,1],[1,3],[2,4],[5,1],[20,0]]){
     add(44+j,-18.87,(i<10?-67.95:-30.75)+(i%15)*2.9,Math.PI*.5+(i%3?0:Math.PI),.936,1,.926,.012)
   }
 }
}
export default result
