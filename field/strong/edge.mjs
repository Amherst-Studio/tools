// Sheet 9 uses the sheet 8 construction station frame. C4 and C3 are
// 40 ft and 20 ft radii. Keep those anchors except at the fitted opening
// and the retained stone joints. Interpolation between dates is inferred.
import stations from './stations.json' with {type:'json'}
export {stations}
const {C3,C4}=stations.curb
export const northWest=[
 [35.225260566602486,204.78248493476647],[36.19,204.742],[37.13,204.912],
 [38.01,205.280],[38.764,205.851],[39.202,206.431]]
export const southWest=[
 [41.121,208.632],[41.383,209.188],[41.806,210.016],
 ...C4.slice(9,12),[44.456,C4[12][1]],
 // Ease back onto the longitudinal linework at driveCenter(z) - 4.582.
 [44.669,215.30],[44.730,215.60],
 ...[...C4.slice(13),stations.westEdge].map(([,z])=>[49.9-(z-203.3)*5.8/82.3+.33-4.582,z])]
export const northEast=[
 [59.29274055359804,198.54607679047143],[58.657,198.754],
 [58.014,198.929],[57.357,199.064],[56.746,199.163],[56.182,199.242],
 [55.799,199.326],[55.648,199.426]]
export const southEast=[
 [56.201,201.877],C3[1],C3[0],[56.047,203.424],[55.986,204.1],
 [55.863,204.933],stations.eastEdge,[55.269,207.44],[54.818,208.88],
 [54.436,210.30],[54.155,211.84],[54.00,213.55],
 [53.9465134872418,215.30]]
export const westOutline=[...northWest,...southWest]
export const eastOutline=[...northEast,...southEast]
