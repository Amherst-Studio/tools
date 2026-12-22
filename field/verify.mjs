// Read-only independent verification. Run against updated Unity/Assets after integration.
import assert from 'node:assert/strict'
import survey from './signs.json' with {type:'json'}
import {label,bank,results} from './packed.mjs'
const near=(x,y)=>Math.abs(x-y)<.00015
assert.equal(results.faces.length,18,'Expected nine surveyed face triangles per approach')
for (let p of survey.signs){
 const [x,z]=p.proposed, [nx,nz]=p.facing, cross=[nz,-nx]
 const match=results.faces.filter(f=>Math.hypot(f.tri[0][0]-x,f.tri[0][2]-z)<.09)
 assert.equal(match.length,9,p.key+' plate placement')
 assert.equal(label(x,z),'W')
 assert.deepEqual(bank(x,z),p.geometryClearance)
 for(const [which,w,h,base,count] of [[0,.762,.762,p.modelBottomY+.3048+.018,5],[1,.6096,.3048,p.modelBottomY,4]]){
  const faces=match.filter(f=>Math.floor(f.uv[0][0]*3)===which)
  assert.equal(faces.length,count)
  const points=faces.flatMap(f=>f.tri)
  const D=points.map(([a,b,c])=>(a-x)*cross[0]+(c-z)*cross[1]),H=points.map(q=>q[1])
  for(const f of faces){
   for(let j=0;j<3;j++){
    const [a,b,c]=f.tri[j]
    assert(near((a-x)*nx+(c-z)*nz,.055),p.key+' face orientation')
    const along=(a-x)*cross[0]+(c-z)*cross[1]
    assert(near((which+.5+.93*along/w)/3,f.uv[j][0]),p.key+' flipped graphic')
    assert(near(.75+.465*((b-base)/h-.5),f.uv[j][1]),p.key+' upside down')
   }
  }
  assert(near(Math.min(...D),-w/2)&&near(Math.max(...D),w/2),p.key+' width')
  assert(near(Math.min(...H),base)&&near(Math.max(...H),base+h),p.key+' height')
 }
 console.log(p.key,'clear, facing and two panel footprints match the survey packet')
}
