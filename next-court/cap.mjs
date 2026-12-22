// The round, antialiased road shoulder is normally surrounded by grass.
// Inside paved PARKING 111 the part visible at the 3418 end cap is asphalt.
// Underlap only the surveyed lot. Retain the exposed shoulders to the south.
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
export function exitCap(key,pixels){
 if(key!=='1,-3')return
 assert.equal(pixels.length,288*288*4)
 const offsets=[],values=[]
 for(let z=-409.25;z<=-402.75;z+=.5)for(let x=157.75;x<=164.75;x+=.5){
   if(x>=161.7&&z> -403.75)continue
   const u=x-161.7,v=z+406.1,t=Math.max(0,(-3.5*u+17.9*v)/(3.5**2+17.9**2))
   const gap=Math.hypot(u+3.5*t,v-17.9*t)-2.85
   if(gap<-.4||gap>.60)continue
   const k=8*(x-144.25+(z+431.75)*288)
   if(pixels[k]===89&&pixels[k+1]===86&&pixels[k+2]===101)continue
   assert.equal(pixels[k+3],2,'Check 3418 underlay classification')
   offsets.push(k);values.push(pixels[k],pixels[k+1],pixels[k+2])
 }
 assert.equal(offsets.length,56)
 assert.equal(createHash('sha256').update(Buffer.from(values)).digest('hex'),
    '7df5060f12925446b70ca54065e7bc8ddb6e3b2cb5eec02416dfdcc8c9a567ff',
    'Review 3418 shoulder before changing pavement')
 for(const k of offsets)pixels.set([89,86,101],k)
}
