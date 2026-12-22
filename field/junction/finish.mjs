// Reconcile an isolated Junction roads stage with the signed Whitney pack.
// Keep the independent Weaver correction and all 52 street-survey posts.
// Only create a fresh output file after all checks have succeeded.
import assert from 'node:assert/strict'
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {crossingHolds} from './stops.mjs'
import fit from './stops.json' with {type:'json'}
const [stage,out]=process.argv.slice(2)
assert(stage&&out,'Supply an isolated roads stage and an unused output path')
const root='.source-versions/whitney-release-01'
const hash=v=>createHash('sha256').update(v).digest('hex')
function checked(dir,path,expected){
 const bytes=read(join(dir,path))
 assert.equal(hash(bytes),expected,'Review '+join(dir,path))
 return bytes
}
const rules='Unity/Assets/Resources/RoadRules.json'
const paint='Unity/Assets/StreamingAssets/Amherst/paint.bin'
const a=JSON.parse(checked(root,rules,'8120d5447287b89bed9a56255be09b828a95b52eba87ec50e3f77987d33e48f1'))
const b=JSON.parse(checked(stage,rules,'718c7351552d65312307dfffe7cad6f0fdc234d123538dc80d3fc679ada9559d'))
const old=checked(root,paint,'3ad293979f7fa296dd8d70e6dda4f26f27e6ba691c4d82619a5e491b88987305')
const next=checked(stage,paint,'a3dc94a1bc42a3ef2004acf2ad6ffcc0388df33a0dfb31ad6161cc0b5914ad82')
const entries=new Map(a.index.map(([x,z,i,n])=>[[x,z].join(),old.subarray(i,i+n)]))
let same=0,start=0
const edited=[]
for(const [x,z,i,n]of b.index){
 const key=[x,z].join()
 assert(i===start&&n>0&&n%13===0&&entries.has(key))
 if(next.subarray(i,i+n).equals(entries.get(key)))same++
 else edited.push([key,n/13])
 entries.delete(key)
 start+=n
}
assert.equal(start,next.length)
assert.equal(same,3585)
// 3,10 includes the NW shoulder cut at SWALK 5306. The unstriped South
// Whitney link removes all paint in 3,12 and a subset in 3,11 and 3,13.
assert.deepEqual(edited.sort(),[['3,10',1454],['3,11',414],['3,13',1363]])
assert.deepEqual([...entries.keys()],['3,12'])
assert.equal(b.signs.length,a.streetSurvey.baseCount)
assert.equal(a.signs.length-b.signs.length,52)
assert.deepEqual(b.signs.flatMap((s,i)=>s.join()===a.signs[i].join()?[]:[i]),[243,449])
assert.deepEqual(a.signs[243].slice(0,2),fit.blade.former)
assert.deepEqual(b.signs[243],[...fit.blade.position,...a.signs[243].slice(2)])
assert.deepEqual(b.signs[449].slice(6),['Weaver Circle','Cherry Lane'])
assert.deepEqual(a.bars.slice(296,300).map(q=>q[9]),[6300399611,6300399611,6300399612,6300399612])
assert.deepEqual(b.bars.slice(296,298),[
 [537.2089,1569.9333,-.1316,.9913,3.2004,1,0,0,473,6300399611,.9416,0,3.9493],
 [534.7074,1590.7725,.119,-.9929,3.2004,1,0,0,963,6300399612,.0569,0,3.7323]
])
a.bars.splice(296,4,...b.bars.slice(296,298))
a.signs[243]=b.signs[243]
b.signs=a.signs
b.streetSurvey=a.streetSurvey
b.stats.namePosts=a.stats.namePosts
a.index=b.index
Object.assign(a.stats,{tiles:3588,triangles:4946235,stops:181})
assert.deepEqual(a,b)
const data=JSON.stringify(b)
assert.equal(hash(data),'9941365d5774f406103510e796177289df4983402bf02d3989b63e6f9bb5e7ff')
b.crossingHolds=crossingHolds(b.bars)
write(out,JSON.stringify(b),{flag:'wx'})
console.log('Verified 3,585 unchanged paint cells, 399 unchanged controls and 1,002 unchanged street signs.')
