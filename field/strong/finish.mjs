// Compare every rule and every unaffected native paint record before
// adding the installed sign survey to a fresh, isolated street bake.
import assert from 'node:assert/strict'
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
const [stage,dest]=process.argv.slice(2)
assert(stage&&dest,'Expected isolated stage and unused output path')
const prior='.source-versions/westgate-release-01'
const rules='Unity/Assets/Resources/RoadRules.json'
const paint='Unity/Assets/StreamingAssets/Amherst/paint.bin'
const hash=data=>createHash('sha256').update(data).digest('hex')
const before=JSON.parse(read(join(prior,rules))),after=JSON.parse(read(join(stage,rules)))
const a=read(join(prior,paint)),b=read(join(stage,paint))
assert.equal(hash(b),'e1527a6e49e04e69961c4e8aa76f35d7396e73f92f9b4f866464afa36179e4d8')
let bytes=0,changed=0
assert.equal(after.index.length,before.index.length)
for(const [id,[x,z,at,n]] of before.index.entries()){
 const [i,j,start,size]=after.index[id]
 assert.deepEqual([i,j,start,size%13],[x,z,bytes,0])
 const first=a.subarray(at,at+n),second=b.subarray(start,start+size)
 if(x===0&&z===1){
    assert.equal(size,n-6*13)
    assert.equal(hash(second),'6283fb59a370be14b806a07c0c28c9fdddae026c46556091abb9636f9fac6d91')
    changed++
 }else assert(first.equals(second),'Unexpected street edits at '+[x,z])
 bytes+=size
}
assert.equal(changed,1)
assert.equal(bytes,b.length)
assert.equal(after.signs.length,before.streetSurvey.baseCount)
assert.equal(before.streetSurvey.fits.length,52)
const reverted=after.signs.flatMap((s,k)=>JSON.stringify(s)===JSON.stringify(before.signs[k])?[]:[k])
assert.deepEqual(reverted,[449])
assert.deepEqual(after.signs[449].slice(6),['Weaver Circle','Cherry Lane'])
after.signs=before.signs
after.streetSurvey=before.streetSurvey
after.stats.namePosts=before.signs.length
const expected=structuredClone(before)
assert.equal(after.bars[396][9],-16)
expected.bars[396]=after.bars[396]
expected.stats.triangles-=6
expected.index=after.index
assert.deepEqual(Object.keys(after),Object.keys(expected))
for(const k of Object.keys(expected))assert.deepEqual(after[k],expected[k],k)
const result=JSON.stringify(after)
write(dest,result,{flag:'wx'})
console.log('Preserved',before.signs.length,'signs and',before.index.length-1,'other paint cells. Rules',hash(result))
