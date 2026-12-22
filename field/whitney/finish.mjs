// Reconcile staged paint with the 52 earlier surveyed posts and Weaver.
// Refuse any unrelated differences against the exact Strong release.
import assert from 'node:assert/strict'
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {createHash} from 'node:crypto'
import blade from './blade.json' with {type:'json'}
const [stage,out]=process.argv.slice(2)
assert(stage&&out,'Supply a new isolated roads stage and an unused destination')
const root='.source-versions/strong-release-01/'
const path='Unity/Assets/Resources/RoadRules.json'
const load=f=>JSON.parse(read(f+path))
const a=load(root),b=load(stage+'/')
const hash=v=>createHash('sha256').update(v).digest('hex')
const paint='Unity/Assets/StreamingAssets/Amherst/paint.bin'
const old=read(root+paint),next=read(stage+'/'+paint)
assert.equal(hash(next),'3ad293979f7fa296dd8d70e6dda4f26f27e6ba691c4d82619a5e491b88987305')
const entries=new Map(a.index.map(([x,z,i,n])=>[[x,z].join(),old.subarray(i,i+n)]))
let same=0,start=0
for(const [x,z,i,n]of b.index){
 const key=[x,z].join()
 assert(i===start&&n>0&&n%13===0&&entries.has(key))
 if(next.subarray(i,i+n).equals(entries.get(key)))same++
 entries.delete(key)
 start+=n
}
assert.equal(start,next.length)
assert.equal(same,3582)
assert.deepEqual([...entries.keys()].sort(),['3,8','4,2','4,3','4,4','4,5','4,6','4,8'])
assert.equal(b.signs.length,a.streetSurvey.baseCount)
assert.deepEqual(b.signs.flatMap((s,i)=>s.join()===a.signs[i].join()?[]:[i]),[319,449])
assert.deepEqual(b.signs[319],[...blade.position,...a.signs[319].slice(2)])
assert.deepEqual(b.signs[449].slice(6),['Weaver Circle','Cherry Lane'])
assert.deepEqual(a.bars.slice(288,292).map(q=>q[9]),[6300399603,6300399603,6300399604,6300399604])
assert.deepEqual(b.bars.slice(288,290).map(q=>q[9]),[6300399603,6300399604])
a.bars.splice(288,4,...b.bars.slice(288,290))
a.signs[319]=b.signs[319]
b.signs=a.signs;b.streetSurvey=a.streetSurvey;b.stats.namePosts=a.stats.namePosts
a.index=b.index
Object.assign(a.stats,{tiles:3589,triangles:4949237,stops:183})
assert.deepEqual(a,b)
const data=JSON.stringify(b)
assert.equal(hash(data),'8120d5447287b89bed9a56255be09b828a95b52eba87ec50e3f77987d33e48f1')
write(out,data,{flag:'wx'})
console.log('Verified 3,582 unchanged paint cells, 401 unchanged controls and 1,002 unchanged street blades.')
