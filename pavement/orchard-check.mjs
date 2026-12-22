// Run from the project root. Read only the compiled mask pages used by
// Cherry Lane's collision-bearing trees. Native bank-2434 checks attachment.
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {inflateRawSync} from 'node:zlib'
const plants=JSON.parse(read('Unity/Assets/Resources/LoopPlants.json'))
const walks=read('Unity/Assets/StreamingAssets/Amherst/walks.bin')
assert.equal(walks.toString('ascii',0,4),'WKS1')
const pages=new Map(),masks=new Map()
for(let i=8;i<8+12*walks.readUInt32LE(4);i+=12){
  const key=walks.readInt16LE(i)+','+walks.readInt16LE(i+2)
  const start=walks.readUInt32LE(i+4),bytes=walks.readUInt32LE(i+8)
  assert(!pages.has(key)&&bytes>0&&start+bytes<=walks.length,'invalid walk page '+key)
  pages.set(key,walks.subarray(start,start+bytes))
}
const anchors=new Set(),masked=[],retained={orchard:0,crown:0,yard:0}
let local=0
function test(kind,id,X,Z){
  const x=Math.fround(X),z=Math.fround(Z),p=x+','+z
  assert(!anchors.has(p),'duplicate trunk '+p)
  anchors.add(p)
  // Island crowns attach to the loop center block. Outer and surveyed
  // trees are registered only in their own 144 m cell.
  const a=kind==='crown'?4:Math.floor(x/144),b=kind==='crown'?-8:Math.floor(z/144)
  const key=a+','+b
  assert(a>=3&&a<=5&&b>=-9&&b<=-7,'unattached tree '+p)
  const u=1+Math.floor((x-a*144)*2),v=1+Math.floor((z-b*144)*2)
  if(pages.has(key)&&u>=0&&u<290&&v>=0&&v<290){
    if(!masks.has(key))masks.set(key,inflateRawSync(pages.get(key)))
    const page=masks.get(key)
    assert.equal(page.length,290*290*4)
    const k=4*(u+290*v)
    if((kind!=='yard'&&(page[k+1]&1))||page[k+2]>=65||page[k+3]>=65){
      assert.equal(kind,'orchard','surveyed or island trunk hidden at '+p)
      assert.equal(key,'4,-8')
      masked.push([id,X,Z])
      return
    }
  }
  if(kind==='orchard'&&key==='4,-8')local++
  retained[kind]++
}
plants.orchard.forEach(([x,z,h],i)=>{if(h>6)test('orchard',i,x,z)})
plants.crowns.forEach(([x,z,h],i)=>{if(h>7)test('crown',i,x,z)})
for(const [id,x,z]of plants.lots.trees)test('yard',id,x,z)
assert.deepEqual(masked,[
  [81,646.76,-1048.74],[115,627.47,-1090.95],[130,639.5,-1083.72],
  [138,671.01,-1114.58],[140,659.18,-1109.51],[146,704.36,-1108.91],[156,691.3,-1114.48]
],'review SWALK and orchard contact set')
assert.deepEqual(retained,{orchard:151,crown:33,yard:5})
assert.equal(local,69)
assert(plants.lots.trees.some(([id,x,z])=>id===7334&&x===656.9154&&z===-1041.6944))
const [,ring]=JSON.parse(read('src/lane-fronts.json')).walks.find(([id])=>id===2434)
const [,x,z]=masked[0]
let inside=false
for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [a,b]=ring[i],[c,d]=ring[j]
  if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside
}
assert(inside,'contact probe must lie inside the SWALK 2434 polygon')
console.log({retained,localOrchard:local,masked:masked.length,walkProbe:[x,z]})
