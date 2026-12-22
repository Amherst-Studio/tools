// Finish a staged roads.mjs run with the surveyed street names already
// present in the control. Do not regenerate unrelated town signs or UI.
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {createHash} from 'node:crypto'
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
const [stage,output]=process.argv.slice(2)
assert(stage&&output)
const path='Unity/Assets/Resources/RoadRules.json'
const sha=b=>createHash('sha256').update(b).digest('hex')
const original=JSON.parse(read('.source-versions/schoolyard-release-01/'+path))
const bytes=read(join(stage,path))
assert.equal(sha(bytes),'b49ea7aaffd9c2712ba3b6113f26485c74f14a06bc6a72bd2ee127aa4b702f0c')
assert.equal(sha(read(join(stage,'Unity/Assets/StreamingAssets/Amherst/paint.bin'))),'3ab08c09492ca0309217326c9ec7abcc333b7f288ae97b164588b9dcdfdd419f')
const result=JSON.parse(bytes)
assert.equal(result.signs.length,original.streetSurvey.baseCount)
assert.equal(original.streetSurvey.fits.length,52)
const changed=result.signs.flatMap((s,k)=>JSON.stringify(s)===JSON.stringify(original.signs[k])?[]:[k])
assert.deepEqual(changed,[449])
assert.deepEqual(result.signs[449].slice(6),['Weaver Circle','Cherry Lane'])
result.signs=original.signs
result.streetSurvey=original.streetSurvey
result.stats.namePosts=original.signs.length
const final=JSON.stringify(result)
assert.equal(sha(final),'b5ad010e9d78dd2b40840e898ea47cd9c8e1cf05a3b70fa6683df22f0c082db7')
write(output,final,{flag:'wx'})
console.log('Retained',result.signs.length,'street signs, including Weaver Circle')
