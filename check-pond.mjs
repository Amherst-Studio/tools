import {readFileSync as read} from 'node:fs'
import assert from 'node:assert/strict'
import {inflateRawSync} from 'node:zlib'
import site from '../src/pond-shore.json' with {type:'json'}
import map from './map-native.mjs'
import survey from '../src/road-survey.json' with {type:'json'}
import {edgeWidth} from './widths.mjs'
import {layout,grade,Y,groundPath,south,spur,deck,deckY,polygonGap} from './pond-bank.mjs'
const src='Unity/Assets/StreamingAssets/Amherst/',art='Unity/Assets/Resources/'
const terrain=read(src+'inlet.bin'),base=read(src+'mill.bin')
assert(grade.equals(terrain),'Unbaked pond grade')
const {x:x0,z:z0,n,h}=layout
assert.equal(terrain.length,4*n*h)
function node(x,z){
 if(x<x0||z<z0||x>x0+(n-1)*3||z>z0+(h-1)*3)return 0
 return terrain.readFloatLE(4*((x-x0)/3+(z-z0)/3*n))
}
let changed=0,conflicts=0
for(let j=0;j<h;j++)for(let i=0;i<n;i++){
 const x=x0+i*3,z=z0+j*3,v=node(x,z)
 if(!v)continue
 assert(v>-35&&v<10)
 changed++
 if(x<=-144&&z>=-2892&&base.readFloatLE(4*((x+486)/3+115*((z+2892)/3))))conflicts++
}
assert(!conflicts,'Overlapping edits along the Mill River')
const roads=map.roads.filter(r=>r[1]>=0),entry=roads[survey.wayIds.indexOf(site.entry.way)][2]
assert.equal(entry.length,site.entry.points.length*2)
site.entry.points.flat().forEach((v,i)=>assert(Math.abs(entry[i]-v)<.075))
let hits=0,checks=0,worst
for(let [street,t,p] of roads)for(let k=2;k<p.length;k+=2){
 const [x,z,a,b]=p.slice(k-2,k+2)
 if(Math.max(x,a)<x0-10||Math.max(z,b)<z0-10||Math.min(x,a)>10||Math.min(z,b)>-2879)continue
 const l=Math.hypot(x-a,b-z)
 for(let d=0;d<l;d+=.25){
    const s=d/l
    for(let lane=-1;lane<=1;lane+=.25){
       const r=lane*edgeWidth(t,p,k,s)*.5
       const e=x+(a-x)*s+(b-z)/l*r,f=z+(b-z)*s-(a-x)/l*r
       const u=Math.floor(e/3)*3,v=Math.floor(f/3)*3
       const onFace=e+f-u-v<=3?node(u,v):node(u+3,v+3)
       if(onFace||node(u+3,v)||node(u,v+3)){
          worst??=[street,e,f];hits++
       }
       checks++
    }
 }
}
console.log({changed,checks,hits,worst})
assert(checks>15000&&!hits,'Review a road crossing the bank mesh')
const cover=inflateRawSync(read(art+'PondLand.bytes'))
assert.equal(cover.length,4*1024**2)
const coverage=(x,z,q)=>cover[4*(Math.floor(2*(x+480))+1024*Math.floor(2*(z+3264)))+q]
assert(coverage(-437,-2991,2)>200)
assert(coverage(-365,-3016,1)>195)
const kit=read(art+'PondWorks.bytes'),end=4+kit.readUInt32LE()
const info=JSON.parse(kit.subarray(4,end))
assert.deepEqual(info.trail,groundPath);assert.deepEqual(info.south,south);assert.deepEqual(info.spur,spur)
assert.deepEqual(info.deck,deck.slice(0,-1));assert.equal(info.deckY,deckY)
assert.equal(info.cars.length,3)
for(const [x,z] of info.cars)assert(polygonGap(x,z,site.lot.points)<-.65)
assert.equal(info.barriers.length,36)
let cursor=end
for(const layer of info.inventory){
 const {texture,count}=layer
 assert(count>0&&texture>=0&&texture<=3)
 for(let j=0;j<18*count;j++){
    const value=kit.readFloatLE(cursor);cursor+=4
    assert(Number.isFinite(value))
    if(texture&&j>=count*9)assert(value>=0&&value<=1)
 }
}
assert.equal(cursor,kit.length)
let count=0,length=0,peak=0,dry=Infinity,minCover=255
for(let i=1;i<groundPath.length;i++){
 const [x,z]=groundPath[i-1],[u,v]=groundPath[i],len=Math.hypot(u-x,v-z),n=Math.ceil(len/.1)
 length+=len
 let prev=Y(x,z)
 for(let j=1;j<=n;j++){
    const a=x+(u-x)*j/n,b=z+(v-z)*j/n,q=Y(a,b)
    minCover=Math.min(minCover,coverage(a,b,0));peak=Math.max(peak,Math.abs(q-prev)*n/len)
    dry=Math.min(dry,q+29);prev=q;count++
 }
}
console.log({count,length,peak,dry,minCover})
assert(length>590&&peak<.22&&dry>0&&minCover>140)
console.log('Pond land cover, banks, paths, deck, parking and road margins passed.')
