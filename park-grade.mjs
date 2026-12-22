// Village Park. The 3 m terrain lattice starts rolling into the hillside
// underneath the reconstructed walk. Estimated shoulder fills below keep
// the walk on the road grade, with local fall to the existing banks. These
// are visual design adjustments, not surveyed elevations or legal slopes.
// Each tuple is [east m, south m, expected base height m, rise mm]. Use the
// same integer-millimetre overlay as ground, collision and the street bake.
const ties=[
 // West crossing and transition to the pull-off.
 [-63,-546,12.071,115],[-63,-543,12.252,264],[-63,-540,12.398,145],
 [-63,-537,12.510,55],[-66,-534,12.361,169],[-66,-531,12.525,60],
 // West walk and pad. Keep the original through lanes at their current grade.
 [-69,-528,11.800,85],[-69,-525,12.0135,245],[-69,-522,12.236,440],
 [-69,-519,12.3415,400],[-69,-516,12.456,330],[-69,-513,12.622,215],
 [-69,-510,12.778,125],[-69,-507,12.922,67],[-69,-504,13.055,20],
 [-69,-501,13.127,12],[-72,-510,12.450,95],[-72,-507,12.675,252],
 [-72,-504,12.903,153],[-72,-501,12.891,204],[-72,-498,12.898,80],
 // East boarding pad.
 [-39,-549,12.4145,75],[-39,-546,12.325,149],
 [-39,-543,12.275,171],[-39,-540,12.227,70],
 // The path south of 497 ties back to the older walk along the wooded bank.
 [-48,-516,12.689,20],[-48,-513,12.701,85],[-48,-510,12.678,161],
 [-48,-507,12.607,280],[-48,-504,12.501,195],[-48,-501,12.326,50],
 [-45,-516,12.450,59],[-45,-513,12.301,41]
]
export function parkGrade(vertices,grades,terrain){
 const previous=new Map()
 for(let i=0;i<vertices.length;i+=2)previous.set(vertices[i],vertices[i+1])
 const add=[]
 for(const [x,z,before,mm] of ties){
   const u=(x+10800)/3,v=(z+9300)/3,id=u+11000*v
   const patch=grades.get(Math.floor(u/48)+256*Math.floor(v/48))
   const y=terrain(x,z)+(patch?.[u%48+(v%48)*48]||0)*.001
   const target=Math.round(before*1000)+mm
   if(Math.abs(y-before)>.0001 || (previous.has(id)&&previous.get(id)!==target))
     throw Error('Review Village Park shoulder elevation at '+[x,z])
   if(!previous.has(id))add.push(id,target)
 }
 vertices.push(...add)
 return add.length/2
}
