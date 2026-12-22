// Verify native near → far → return captures, including both loaded states.
// Capture with scripts/exit-court/grove-run.sh <signed.app> <output-key> main.
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const dir=process.argv[2]
const log=readFileSync(dir+'/game.log','utf8')
for(const [name,state] of [['near','3 live=True distanceEligible=0'],['far','4 live=False distanceEligible=1'],['return','3 live=True distanceEligible=0']])
 assert(log.includes('AMHERST Court 3515 exit-'+name+' cells='+state+' shared=0'),'Missing '+name+' transition')
const rows=JSON.parse(execFileSync(process.execPath,['scripts/exit-court/lawn-lod.mjs',dir]))
console.table(rows.map(({name,west,east,median})=>({name,west,east,median})))
const [a,b,c]=rows
assert.deepEqual(rows.map(r=>r.name),['exit-near','exit-far','exit-return'])
assert(rows.every(({west,east})=>west>143&&east>143),'Recheck native turf coverage')
assert(Math.abs(c.west-a.west)<8&&Math.abs(c.east-a.east)<8,'Transient result on return')
assert(Math.abs(b.west-a.west)<20,'West field luminance changed on unload')
assert(b.median<=16&&a.median<=8&&c.median<=8,'Review the 19 paired seam samples')
