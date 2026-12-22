// From the repository root. The first argument is a completed output folder.
// Set AMHERST_GRADE_INPUT to that player's grading.bin for an archived build.
//   node scripts/exit-court/exit-lenses.mjs output/<name>
// Supply a pre-change run as the optional second folder to verify the exact
// pixel match against the signed East Court's original parking-slip camera.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {height} from '../../scripts/graded-height.mjs'
const [folder,baseline]=process.argv.slice(2)
assert(folder,'Pass a completed exit.csv capture directory')
const rows=readFileSync(new URL('exit.csv',import.meta.url),'utf8').trim().split(/\r?\n/)
assert.equal(rows.length,10)
assert.equal(new Set(rows.map(row=>row.split(',')[0])).size,10)
const old=readFileSync('scripts/next-court/east-lot.csv','utf8').split(/\r?\n/).find(row=>row.startsWith('parking-slip,'))
assert.equal(rows[0],old)
function png(root,id){
 const p=readFileSync(join(root,id+'.png'))
 assert.equal(p.readUInt32BE(0),0x89504e47,id)
 assert.equal(p.readUInt32BE(16),1920,id)
 assert.equal(p.readUInt32BE(20),1080,id)
 return p
}
const log=readFileSync(join(folder,'game.log'),'utf8')
assert(!/AMHERST failed|Unhandled Exception:|NullReferenceException|Shader error:/i.test(log))
const records=[...log.matchAll(/AMHERST Exit lens ([\w-]+) x=([-.\d]+) z=([-.\d]+) eye=([-.\d]+) target=([-.\d]+) fov=([.\d]+) obstacles=(\d+) clear=1\b/g)]
assert.equal(records.length,rows.length,'Missing or duplicate ExitLensCheck rows')
const tests=[]
for(const [i,row] of rows.entries()){
 const [id,...pose]=row.split(',')
 const [x,z,tx,tz,eye,fov,target]=pose.map(Number)
 const [,view,a,b,y,Y,f,n]=records[i]
 assert.equal(view,id)
 assert(Math.abs(+a-x)<.0001&&Math.abs(+b-z)<.0001&&Math.abs(+f-fov)<.0001,'Camera moved '+id)
 assert(Math.abs(+y-height(x,z)-eye)<.002&&Math.abs(+Y-height(tx,tz)-target)<.002,'Check grade file for '+id)
 assert(+n>0,'No active houses '+id)
 png(folder,id)
 tests.push({view,checked:+n})
}
if(baseline){
 const base=png(baseline,'parking-slip'),original=png('output/east-final-bays-east','parking-slip')
 assert(base.equals(original),'Controls differ. Inspect sky, time, render order or geometry before comparing pixels.')
}
console.log(JSON.stringify({folder,poses:tests.length,marginMetres:.24,recorded:tests,baseline:baseline||null},null,2))
