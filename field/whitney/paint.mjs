// Harvard Avenue west crossing. Anchor the two TOA09 PAVE_MARK
// alignments (17547/17548) to the actual 6424 / 6330 bituminous lips.
// First pair is the outside/inside western edge, second pair the
// inside/outside eastern edge. End cuts are inset for the curved returns.
export const harvardEdges=[
 [[592.974,1043.460],[592.391,1053.972]],
 [[593.158,1043.340],[592.582,1054.184]],
 [[594.337,1042.261],[593.401,1055.476]],
 [[594.531,1042.056],[593.594,1055.876]]
]
const station=([x,z])=>z-.125*(x-593.4)
export function harvardWalk(graphic){
 // Four strong and several faint transverse peaks in the 2025 ortho
 // give an estimated 1.24 m pitch. Extrapolate it across the 2009
 // opening. Nine rungs and 305 mm width are reconstruction choices.
 const cuts=Array.from({length:9},(_,i)=>1043.90+i*1.24)
   .flatMap(s=>[s-.1524,s+.1524])
 const rails=harvardEdges.map(([a,b])=>{
   const u=station(a),v=station(b)
   if(cuts[0]<=u||cuts.at(-1)>=v)throw Error('Review Harvard crossing')
   return [a,...cuts.map(s=>a.map((q,i)=>q+(b[i]-q)*(s-u)/(v-u))),b]
 })
 // Share the four corners at each rung with the adjacent rail faces.
 const band=(a,b,i)=>graphic([rails[a][i-1],rails[b][i-1],rails[b][i],rails[a][i]],0)
 for(let i=1;i<rails[0].length;i++){
   band(0,1,i);band(2,3,i)
   if(!(i%2))band(1,2,i)
 }
}

// The tertiary classification alone had added continuous edge and
// centre stripes. Only omit those generic lines, keeping the stop,
// rail crossing and all separately registered geometry independent.
const corridor=new Map([[473,9057442],[716,9057943],[597,9057674]])
export function streetStriped(i,survey){
 if(!corridor.has(i))return true
 if(survey.wayIds[i]!==corridor.get(i))throw Error('Review North Whitney road IDs')
 return false
}
