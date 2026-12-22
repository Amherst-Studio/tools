// The survey records the divider lines, not vehicle occupants or identities.
// Use the same six game cars and finishes as Court Drive. The occurrence of
// two vehicles in the spring orthophoto does not set a mandatory occupancy.
// 21122 is hatched and the adjacent bays have historical directional symbols.
// The first car uses the first ordinary bay east of 20589. The last remains
// immediately west of 19639, where the straight row ends in the 2009 plan.
const placements=[
 // model, finish, left rail, right rail, half-turns from the line direction
 [45,7,19653,19652,0],
 [49,5,19647,19646,-1],
 [45,7,19640,19639,-1],
 [45,10,19621,19620,0],
 [49,7,19606,19607,-1],
 [44,0,19613,19614,0]
]
export function loopCars({registration:{offsetUV:[dx,dz]},parking}){
 const lines=new Map(parking.map(({id,line})=>[id,line]))
 return placements.map(([model,finish,left,right,turn])=>{
   const p=lines.get(left),q=lines.get(right)
   if(p?.length!==2||q?.length!==2)throw Error('Wildwood divider pair '+left+'/'+right)
   const [[a,b],[c,d]]=p,[[e,f],[g,h]]=q
   const x=dx+(a+c+e+g)/4,z=dz+(b+d+f+h)/4
   const du=(c-a)+(g-e),dv=(d-b)+(h-f)
   if((c-a)*(g-e)+(d-b)*(h-f)<20)throw Error('Wildwood parking axis '+left)
   return [model,x,z,Math.atan2(-du,dv)+turn*Math.PI,finish]
 })
}
