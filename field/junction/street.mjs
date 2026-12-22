// South Whitney from Main to College, OSM 9058834.
// Keep all independently registered control paint and crossing geometry.
export function southStriped(id,survey){
 if(id!==963)return true
 if(survey.wayIds[id]!==9058834)throw Error('Recheck South Whitney registration')
 return false
}
