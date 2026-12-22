import {readFileSync as read} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const folder=process.argv[2]
const log=read(join(folder,'game.log'),'utf8')
assert(!/AMHERST failed|Unhandled Exception:|NullReferenceException|Shader error:/i.test(log))
const views=read('scripts/next-court/east-court.csv','utf8').trim().split(/\r?\n/).map(r=>r.split(',')[0])
views.push('arrival','fork','approach','mist','evening','rain')
if(log.includes('AMHERST Court film '))assert(log.includes('AMHERST Court film 504 frames offscreen fixed 30 Hz'))
else views.push('reveal','red-turn','entry')
for(const view of views){
 const png=read(join(folder,view+'.png'))
 assert.equal(png.readUInt32BE(0),0x89504e47)
 assert.equal(png.readUInt32BE(16),1920)
 assert.equal(png.readUInt32BE(20),1080)
}
const visibility=[...log.matchAll(/AMHERST Court 3528 (east-\S+) cells=(\d+) live=(True|False) distanceEligible=(\d+) shared=(\d+)/g)]
assert.deepEqual(visibility.map(m=>m.slice(1)),[
 ['east-doors','0','True','0','0'],['east-near','3','True','0','0'],
 ['east-far','4','False','1','0'],['east-return','3','True','0','0']])
const flights=[...log.matchAll(/AMHERST Court 3528 (walk|deck) (\d+) steps=(\d+)\/(\d+) probes=(\d+) peak=([\d.]+) landing=([\d.]+)/g)]
assert.deepEqual(flights.map(m=>+m[2]),[3242,3243,3244,3858,3856,3854,3852,3851,4450])
for(const f of flights)assert(f[3]===f[4]&&+f[5]>90&&+f[6]<=.175&&Math.abs(+f[7]-13.417)<.001)
assert.match(log,/AMHERST Court 3528 walk 1733 probes=781 peak=0.00368 roadLift=0.00000/)
assert.match(log,/AMHERST Court 3528 contacts passed probes=1661 entrances=9 guards=36 cameras=466 boundary=1\/1/)
assert.match(log,/AMHERST East walk camera ticks=422 shortestArm=3.120 peakMotion=0.0568/)
assert.match(log,/AMHERST Court journey passed road 3438 exit=.* steps=422 final=/)
console.log({targets:flights.length,views:views.length,peakStep:Math.max(...flights.map(m=>+m[6])),arm:3.12})
