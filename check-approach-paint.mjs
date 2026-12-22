import {readFileSync as read,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
// Independent of the horizon worker. Count the contributions of each source
// tile to every possible player cell, including the ends of the map.
const root='Unity/Assets/'
const {index}=JSON.parse(read(root+'Resources/RoadRules.json'))
const packed=read(root+'StreamingAssets/Amherst/paint.bin')
const sources=new Map(),centres=new Map()
let next=0,largest=0
const kinds=[0,0,0,0]
for(const [x,y,offset,bytes] of index){
  const key=x+','+y
  assert(!sources.has(key)&&Number.isInteger(x)&&Number.isInteger(y))
  assert(offset===next&&bytes>0&&bytes%13===0&&offset+bytes<=packed.length)
  sources.set(key,bytes/13)
  largest=Math.max(largest,bytes)
  next+=bytes
  for(let p=offset;p<next;p+=13){
    const k=packed[p]
    assert(k<kinds.length)
    kinds[k]++
    for(let i=p+1;i<p+13;i+=2){
      const q=packed.readUInt16LE(i)
      assert(q>=4*400&&q<=148*400,'Off tile '+key+' at '+i)
    }
  }
  for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
    if(Math.max(Math.abs(i),Math.abs(j))<=3)continue
    const origin=(x+i)+','+(y+j)
    centres.set(origin,(centres.get(origin)||0)+bytes/13)
  }
}
assert.equal(next,packed.length)
assert(kinds.every(n=>n>0))
for(const [r,g,b] of [[29,28,26],[31,22,4],[11,10,10],[20,19,17]]){
  const address=r+32*g+1024*b
  for(const [i,n] of [[address&255,256],[address>>8,128]]){
    const decoded=Math.floor(Math.round((i+.5)/n*65535)/65535*n)
    assert.equal(decoded,i)
  }
}
const peak=[...centres].sort((a,b)=>b[1]-a[1])[0]
assert(largest<=81920&&largest/13<=6144&&peak[1]<=131072)
console.log(JSON.stringify({packets:index.length,largest,triangles:next/13,kinds,centres:centres.size,peak}))
for(const name of process.argv.slice(2)){
  assert(/^[\w-]+$/.test(name))
  const dir='output/'+name+'/'
  const log=read(dir+(existsSync(dir+'game.log')?'game.log':'run.txt'),'utf8')
  const records=[...log.matchAll(/^AMHERST approach (-?\d+,-?\d+) triangles=(\d+)$/gm)]
  assert(records.length>0,'Missing -checkPaint audit in '+name)
  const changes=[...log.matchAll(/^AMHERST markings retained=(\d+) uploaded=(\d+) bytes=(\d+)$/gm)]
  assert.equal(changes.length,records.length,'Missing mesh audit')
  let previous=new Map(),sent=0,full=0
  for(const [i,[,key,n]] of records.entries()){
    assert.equal(Number(n),centres.get(key)||0,key)
    const [x,y]=key.split(',').map(Number)
    const current=new Map()
    let keep=0,bytes=0
    for(let a=x-5;a<=x+5;a++)for(let b=y-5;b<=y+5;b++){
      const tile=a+','+b
      if(!sources.has(tile))continue
      const u=Math.abs(x-a)>3?12:6,v=Math.abs(y-b)>3?12:6
      if(u===6&&v===6)continue
      const band=u+'x'+v
      current.set(tile,band)
      if(previous.get(tile)===band)keep++
      else bytes+=sources.get(tile)*3*20
    }
    assert.deepEqual(changes[i].slice(1).map(Number),[keep,current.size-keep,bytes],key)
    if(i>0){sent+=bytes;full+=Number(n)*60}
    previous=current
  }
  if(full)console.log('After spawn',sent,'of',full,'vertex bytes uploaded,',((1-sent/full)*100).toFixed(1),'% saved')
  console.log(name,records.length,'matching publications, largest',Math.max(...records.map(r=>+r[2])))
}
