// Run at repository root. Modes print a single east,south CSV to stdout.
// The historical registration remains in schoolpath-plan.mjs. The alternate
// follows SWALK 7330 through Wildwood, preserving both sets of camera marks.
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const source=relative=>import(pathToFileURL(resolve('scripts',relative)).href)
const {route}=await source('schoolpath-plan.mjs')
const {schoolFrame}=await source('school-sites.mjs')
const mode=process.argv[2]
assert(process.argv.length===3&&['original','surveyed'].includes(mode),'Supply original or surveyed')
const csv=points=>points.map(p=>p.map(v=>v.toFixed(4)).join(',')).join('\n')+'\n'
const digest=text=>createHash('sha256').update(text).digest('hex')
assert.equal(route.length,80)
assert.equal(digest(csv(route)),'0e09dd7f4bb7ac97d78a2605077f7866db1e4381f006d98e67af4fa79cce5a9f','Review SchoolPath regression stations')
const revised=route.map(p=>p.slice())
const {world}=schoolFrame('wild')
// Keep the first point aligned with the ladder and use registered local
// centres for the bend. Station 17 also anchors the return section-62 view.
revised[11]=[49.29,308.04]
const bend=[[-112,-20.76],[-106,-16.56],[-100,-12.69],[-94,-9.17],[-92,-8.12]]
bend.forEach(([u,v],i)=>revised[12+i]=world(u,v))
revised[18]=world(-90.18,1)
for(const i of [0,5,19,37,50,62,79])for(const n of [i,79-i])assert.deepEqual(route[n],revised[n])
assert.equal(digest(csv(revised)),'3baf2688483b65e9a3d7a129f3cf48cee4c298b6bc80f732fb17f690578b3670','Review west path stations')
process.stdout.write(csv(mode==='original'?route:revised))
