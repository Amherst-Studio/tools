import {readFileSync as read} from 'node:fs'
import assert from 'node:assert/strict'
import map from './map-native.mjs'
import records from '../Unity/Assets/Resources/MillSurvey.json' with {type:'json'}
import rules from '../Unity/Assets/Resources/RoadRules.json' with {type:'json'}
import survey from '../src/road-survey.json' with {type:'json'}
import {height} from './graded-height.mjs'
import {riverZ,reach,waterLevel,pathX} from './mill-field.mjs'
const base='Unity/Assets/',g=read(base+'StreamingAssets/Amherst/mill.bin')
assert.equal(g.length,115*45*4)
const edits=new Float32Array(g.buffer,g.byteOffset,g.length/4)
const node=(x,z)=>edits[(x+486)/3+115*((z+2892)/3)]||height(x,z)
function H(x,z){
 const a=Math.floor(x/3)*3,b=Math.floor(z/3)*3,u=(x-a)/3,v=(z-b)/3
 return u+v<=1?node(a,b)*(1-u-v)+node(a+3,b)*u+node(a,b+3)*v:
 node(a+3,b+3)*(u+v-1)+node(a+3,b)*(1-v)+node(a,b+3)*(1-u)
}
let count=0,delta=0,where
for(let [id,[name,t,p]] of map.roads.filter(r=>r[1]>=0).entries()){
 if(!['Mill Street','State Street'].includes(name))continue
 if(survey.wayIds[id]===352176780){
   assert.deepEqual(p,records.bridge352176780.flat())
   assert.deepEqual(rules.profile[id].slice(0,2),[0,1])
 }
 for(let j=2;j<p.length;j+=2){
   const x=p[j-2],z=p[j-1],dx=p[j]-x,dz=p[j+1]-z,L=Math.hypot(dx,dz)
   if(Math.abs(x+315)>241||Math.abs(z+2846)>113)continue
   for(let u=0;u<L;u+=.29)for(let off of [-2.65,-1.3,0,1.3,2.65]){
     const a=x+(u*dx+off*dz)/L,b=z+(u*dz-off*dx)/L
     if(a< -480||a> -147||b< -2886||b> -2766)continue
     const dy=Math.abs(height(a,b)-H(a,b))
     if(dy>delta){delta=dy;where=[name,a,b]}
     count++
   }
 }
}
console.log('Road comparisons',count,'maximum height change',delta.toFixed(5),'m',where)
assert(count>4200&&delta<.003)
for(let [x,z] of records.mill280487388)assert(Math.abs(riverZ(x)-z)<.01)
for(let [x,z] of records.beach545329497)assert(Math.abs(pathX(z)-x)<.01)
for(let x=-469;x<=-399;x+=.45){
 const z=riverZ(x)
 assert(H(x,z)<waterLevel(x),'dry river centre '+x)
 for(let s of [-1,1])assert(H(x,z+s*reach(x))>waterLevel(x),'open water edge '+x)
}
const mesh=read(base+'Resources/MillRiver.bytes')
let k=0,sections=[]
while(k<mesh.length){
 let bytes=mesh.readUInt32LE(k);k+=4
 assert(bytes>0&&bytes%60===0&&k+bytes<=mesh.length)
 let buf=new Float32Array(mesh.buffer,mesh.byteOffset+k,bytes/4)
 assert(buf.every(Number.isFinite))
 if(sections.length===3){
    const u=[],t=[]
    for(let i=bytes/20*3;i<buf.length;i+=2)if(buf[i+1]>=0){u.push(buf[i]);t.push(buf[i+1])}
    assert(Math.abs(Math.max(...u)-15.24)<.001)
    assert(Math.max(...t)>1.02)
 }
 k+=bytes;sections.push(bytes/60)
}
assert.equal(sections.length,6)
console.log('Mill River channel sections and banks passed.',sections,'triangles per mesh')
