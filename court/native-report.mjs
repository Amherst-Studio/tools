// Verify the complete gable pass, not just one successful view or the final line.
// node scripts/court/native-report.mjs output/<court run>
import {readFileSync as read} from 'node:fs'
import assert from 'node:assert/strict'
import {join} from 'node:path'
const folder=process.argv[2]
assert(folder,'Supply a captured GableTour folder')
const log=read(join(folder,'game.log'),'utf8')
assert(!/AMHERST failed|Unhandled Exception:|NullReferenceException/.test(log),'Native run reported an error')
const rows=[...log.matchAll(/AMHERST Court 3531 (entries|court-near|court-far|court-return) cells=(\d+) live=(True|False) distanceEligible=(\d+) shared=(\d+)/g)]
assert.deepEqual(rows.map(m=>m.slice(1)),[
  ['entries','0','True','0','0'],['court-near','3','True','0','0'],
  ['court-far','4','False','1','0'],['court-return','3','True','0','0']])
const views=read('scripts/court/first-court.csv','utf8').trim().split(/\r?\n/).map(row=>row.split(',')[0])
for(const direction of ['in','out','pin'])assert(log.includes('AMHERST Court 3438 '+direction+' samples='))
assert.match(log,/AMHERST Court journey passed road 574 exit=.* steps=[1-9]\d\d final=/)
views.push('arrival','fork','approach','mist','evening','rain')
for(const view of views){
 const png=read(join(folder,view+'.png'))
 assert.equal(png.readUInt32BE(0),0x89504e47)
 assert.equal(png.readUInt32BE(16),1920)
 assert.equal(png.readUInt32BE(20),1080)
}
const routes=[...log.matchAll(/AMHERST Court 3531 (walk|deck) (\d+) steps=(\d+) probes=(\d+) minLift=([.0-9]+) peak=([.0-9]+) landing=([.0-9]+)/g)]
assert.deepEqual(routes.map(m=>[m[1],+m[2],+m[3]]),[
 ['walk',3245,3],['walk',3246,1],['walk',3324,2],
 ['deck',3861,6],['deck',3859,4],['deck',3857,5],['deck',3853,6]])
let total=0,peak=0
for(const m of routes){
 const [_,type,id,steps,n,min,rise,top]=m
 if(type==='walk')assert(+min>.009)
 assert(+rise>0&&+rise<.185&&Math.abs(+top-11.3031)<.002,'Invalid stair '+id)
 total+=+n
 peak=Math.max(peak,+rise)
}
assert(total>475&&log.includes('AMHERST Court 3531 contacts passed probes='+total+' entrances=7 radius=0.24 guardPairs=8'))
console.log({folder,routes:routes.length,probes:total,peakStep:peak,nearFarReturn:rows.slice(1).map(m=>m[3]),views:views.length})
