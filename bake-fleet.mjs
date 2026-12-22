import {writeFileSync} from 'node:fs'
import {makeCar,swatches,paints,styles} from './coachwork.mjs'
const word=i=>Buffer.from(Uint32Array.of(i).buffer)
const rgb=c=>Buffer.from(c,'hex')
const pack=[Buffer.from('CAR2'),word(swatches.length),word(paints.length)]
for(const [c,r,g,a] of swatches)pack.push(rgb(c),Buffer.from([r,g,a].map(v=>Math.round(v*255))))
for(const c of paints)pack.push(rgb(c))
for(let id=0;id<styles.length;id++){
 const triangles=[]
 for(let level=0;level<3;level++){
   const {m,glass,wheel,spec}=makeCar(id,level)
   if(!level)pack.push(Buffer.from(Float32Array.from(spec).buffer))
   pack.push(m.bytes(),glass.bytes(),wheel.bytes())
   triangles.push((m.tris.length+glass.tris.length+wheel.tris.length*4)/3)
 }
 console.log(styles[id][0],triangles)
}
writeFileSync('Unity/Assets/Resources/LocalFleet.bytes',Buffer.concat(pack))
