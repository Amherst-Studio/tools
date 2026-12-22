import marks from './crossings.json' with {type:'json'}

// Amherst 2009 rail pairs on the Whitney approaches. Spring 2025 rung evidence,
// registration and clipping assumptions are documented alongside in PAINT.md.
export function junctionCrossings(graphic){
 for(const mark of [marks.north,marks.south])for(const face of mark.faces)graphic(face,0)
}
