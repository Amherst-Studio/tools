import westDrive from '../src/wildwood-drive-registration.json' with {type:'json'}
const west=[[44.1,285.6],...westDrive.steps.map(p=>p.slice(2)),[45.4,335.9],[38.2,380.6]]
// Project the surveyed lengths along the south-going approach to the
// school. Use one axis for the ground, arrows and four longitudinal lines.
// Return to the recorded centre at both ends of the slight eastward bow.
export function driveCenter(z){
 if(z>285.6){
   const k=west.findIndex(p=>z<=p[1])
   if(k<1)throw Error('Outside west driveway')
   const [x,a]=west[k-1],[y,b]=west[k]
   return x+(z-a)*(y-x)/(b-a)
 }
 const offset=.33*Math.max(0,Math.min(1,(263-z)/38,(z-210.6)/5))
 return 49.9-(z-203.3)*5.8/82.3+offset
}
