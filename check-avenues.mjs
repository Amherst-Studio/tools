import {readFileSync as read} from 'node:fs'
import {inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
import rules from '../Unity/Assets/Resources/RoadRules.json' with {type:'json'}
import {inside} from '../src/geo.js'
import {checkSchoolPath} from './check-schoolpath.mjs'
const root='Unity/Assets/StreamingAssets/Amherst/'
import {onWalk} from './read-verges.mjs'
const index=JSON.parse(read(root+'index.bin')),world=read(root+'world.bin')
const paint=read(root+'paint.bin')
const sites=[[-160,187],[-54,-944]]
for(const [cx,cz] of sites){
 const within=(x,z)=>Math.abs(x-cx)<46&&Math.abs(z-cz)<46
 const near=(i,j)=>Math.abs(i*144+72-cx)<198&&Math.abs(j*144+72-cz)<198
 let paths=0,stones=0
 for(const [key,[off,n,size]] of Object.entries(index)){
   if(!near(...key.split(',').map(Number)))continue
   const data=inflateSync(world.subarray(off,off+n))
   assert.equal(size,data.length)
   const mesh=data.subarray(4+data.readUInt32LE()+288*288*4),half=mesh.length/2
   assert.equal(half%36,0)
   for(let k=0;k<half;k+=36){
     const mat=mesh.readFloatLE(k+half)
     if(mat!==-6&&mat!==-14)continue
     const mean=t=>(mesh.readFloatLE(k+t)+mesh.readFloatLE(k+t+12)+mesh.readFloatLE(k+t+24))/3
     const x=mean(0),z=mean(8)
     if(!within(x,z))continue
     if(mat===-6){
        paths++
        assert(onWalk(x,z),'Missing sidewalk exclusion at '+[x,z])
     }else{
        stones++
        for(let i=k+half;i<k+half+36;i+=12){
           assert.equal(mesh.readFloatLE(i),-14)
           for(const uv of [mesh.readFloatLE(i+4),mesh.readFloatLE(i+8)])assert(uv>=0&&uv<=1)
        }
     }
   }
 }
 assert(paths>=65&&stones>=50)
 const white=[]
 for(const [i,j,off,length] of rules.index){
    if(!near(i,j))continue
    for(let k=off;k<off+length;k+=13){
       if(paint[k])continue
       const tri=[]
       for(let v=k+1;v<k+13;v+=4)
         tri.push(i*144+paint.readUInt16LE(v)/400-4,j*144+paint.readUInt16LE(v+2)/400-4)
       if(within(...tri))white.push(tri)
    }
 }
 const hit=(x,z)=>white.some(tri=>inside(x,z,tri))
 // Test the centre strip of each ladder. Check the negative spaces too.
 const axes=cz>0?[[-166.375,196.79,-156.58,198.405,8],[-151.43,180.255,-152.53,192.435,9]]:
                 [[-58.06,-930.305,-48.17,-931.14,8]]
 for(const [x,z,u,v,count] of axes){
    for(let i=0;i<=2*(count-1);i++){
       const f=i/(2*(count-1))
       const a=x+(u-x)*f,b=z+(v-z)*f
       assert.equal(hit(a,b),i%2===0,'Crossing paint or gap at '+[a,b])
    }
 }
 const bars=rules.bars.filter(b=>b[9]===(cz>0?-2:66764005))
 assert.equal(bars.length,cz>0?1:4)
 const anchors=bars.map(([x,z,u,v,,,,,,,along,,span])=>[x+along*u-v*span,z+along*v+u*span])
 for(const [x,z] of anchors){
   assert(!onWalk(x,z)&&!hit(x,z),'Post in path at '+[x,z])
   if(cz<0){
      const gaps=anchors.map(([u,v])=>Math.hypot(u-x,v-z)).sort((a,b)=>a-b)
      assert(gaps[1]>15&&gaps[2]<28)
   }
 }
 for(const [x,z] of rules.signs)if(within(x,z))assert(!onWalk(x,z),'Street blade in path at '+[x,z])
 console.log(cz>0?'Strong':'Eastman',paths,'footway and',stones,'stone triangles,',axes.length,'ladders,',anchors.length,'clear control posts.')
}
checkSchoolPath({rules,index,world,onWalk,paint})
