// Select the sides of the three streets encountered on the route to State
// Street. Preserve the original record ID, source, yaw and residuals.
import fs from 'node:fs'
import survey from '../output/north-study/roof-survey.json' with {type:'json'}
const homes=survey.homes.filter(h=>h.parts[0][9]!==null&&h.parts[0][9]<.35&&
   (h.road!=='Pine Street'||h.x>0))
// Individual apron sketches, lot X at the building and curb, in the local
// (front toward +Z) house frame. Leave obscured/shared entries unresolved.
const openings=new Map([
 [-290.8,[-8,-9]],[-268,[10,11]],[-244.1,[-9,-10]],[-241,[15,13]],[-192,[-8,-9]],
 [-117.8,[10,13]],[-32.5,[11,19]],[-14.5,[-12,-9]],[-12.2,[9,12]],
 [16.3,[-7,-7]],[25.3,[10,8]],[27.3,[-11,-11]],[31.9,[-12,-11]],[36.6,[-4,1]],
 [39.7,[-5,-5]],[59.5,[-14,-13]],[63.1,[6,6]],[81,[11,18]],
 [87.6,[5,6]],[90.4,[5,5]],[101.2,[-6,-8]],[102.2,[6,7]],[125.8,[8,7]],
 [132.7,[-7,-9]],[134.8,[-11,-12]],[145.6,[7,8]],[154.3,[8,9]],[159,[11,14]],
 [164.3,[9,10]],[188.4,[-9,-11]],[205.5,[11,13]]
])
for(const h of homes)h.opening=openings.get(h.x)||null
if(homes.length!==36||homes.filter(h=>h.opening).length!==openings.size)throw Error('Review northern sites')
fs.writeFileSync('src/north-roofs.json',JSON.stringify({...survey,homes},null,1)+'\n')
console.log(homes.length,'structures,',homes.reduce((s,h)=>s+h.parts.length,0),'sections,',openings.size,'aprons')
