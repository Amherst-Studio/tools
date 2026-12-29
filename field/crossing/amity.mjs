import {strict as assert} from 'node:assert'

// Jones Library to Amity Street parking lot. Completed project and DPW
// sheets 4 (layout) and 6 (A–A′, design dimensions, not an as-built survey):
// https://www.amherstma.gov/2231/Amity-St-Raised-Crosswalk
// https://www.amherstma.gov/DocumentCenter/View/33821
// https://www.amherstma.gov/DocumentCenter/View/33823
//
// Centre the 34 ft table on the existing painted crossing, OSM 6302553041.
// The shared 3 m grid cannot resolve the exact 12 ft ramps or the 2% crown
// on the 10 ft top. Approximate the section with a 152 mm high point at the
// nearest grid column, 110 mm on the west shoulder and 42 mm on the east
// ramp. The two outer rows blend into the unchanged pavement at z=1569
// and 1581. No extra mesh, kerb or collision surface.
const columns=[-483,-480,-477],riseMM=[110,152,42]
const rows=[
 // south, pre-table heights at the three eastings in metres
 [1572,4.719,4.731,4.731],
 [1575,4.717,4.727,4.726],
 [1578,4.718,4.730,4.730]
]

export function amityGrade(vertices,grades,terrain,map,survey){
 const point=survey.points.find(p=>p[0]===6302553041)
 assert(point && point[1]===-480.9 && point[2]===1575.5 &&
   point[3].highway==='crossing' && point[3]['crossing:markings']==='yes',
   'Review Amity painted crossing')
 const [name,type,line]=map.roads.filter(r=>r[1]>=0)[4879]
 const k=line.findIndex((x,i)=>!(i%2)&&x===point[1]&&line[i+1]===point[2])
 assert(name==='Amity Street' && type===3 && k>=2 &&
   line[k-2]===-486 && line[k-1]===1575.6 && line[k+2]===-469.3 && line[k+3]===1575.3,
   'Review Amity road alignment')

 const added=[]
 for(const [z,...before] of rows)for(const [i,x] of columns.entries()){
   const u=(x+10800)/3,v=(z+9300)/3,key=u+11000*v
   const patch=grades.get(Math.floor(u/48)+Math.floor(v/48)*256)
   const prior=terrain(x,z)+(patch?.[u%48+48*(v%48)]||0)*.001
   assert(Math.abs(prior-before[i])<.0001,'Review Amity grade at '+[x,z])
   added.push(key,Math.round(prior*1000)+riseMM[i])
 }
 // Include the unchanged perimeter. Another grade in a shared triangle
 // changes the ramp or sidewalk tie just as much as a duplicate key.
 for(let i=0;i<vertices.length;i+=2){
   const x=vertices[i]%11000*3-10800,z=Math.floor(vertices[i]/11000)*3-9300
   assert(x< -486||x> -474||z<1569||z>1581,'Conflicting Amity override at '+[x,z])
 }
 vertices.push(...added)
 return added.length/2
}
