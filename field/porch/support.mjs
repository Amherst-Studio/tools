// Foot skirts for the *retired cell only*. No horizontal caps or new
// contacts. Every visible join and colour comes from the signed model.
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
export function porchSupportBytes(resources='Unity/Assets/Resources',audit){
 const read=name=>readFileSync(join(resources,name+'.bytes'))
 const ch=read('Cherry'),index=read('LoopPackets')
 const off=4+ch.readUInt32LE()*8,count=(ch.length-off)/72
 let i=12
 for(let k=0;k<2;k++)i+=4+8*index.readUInt32LE(i)
 const start=index.readUInt32LE(i+4)
 assert.equal(index.readUInt32LE(i+8),47641)
 const at=(j,k=0,col=false)=>[0,4,8].map(d=>ch.readFloatLE(off+36*(start+j+(col?count:0))+12*k+d))
 const points=[],colors=[]
 let name
 function side(a,b,color,floor){
   assert(color.every(t=>t>=0&&t<1))
   assert(floor<Math.min(a[1],b[1]))
   const u=[a[0],floor,a[2]],v=[b[0],floor,b[2]]
   for(const p of [u,v,b,b,a,u]){points.push(...p);colors.push(...color)}
   audit?.push({name,a,b,floor,color})
 }
 function corners(k,expected){
   const a=at(k+4),b=at(k+4,1),c=at(k+6),d=at(k+6,1)
   for(const p of [a,b,c,d])assert(Math.abs(p[1]-expected)<.0001,'175 support changed at '+k)
   return [a,b,c,d]
 }
 function box(k,y,floor){
   const [a,b,c,d]=corners(k,y),rgb=at(k,0,true)
   name=k
   for(const [u,v] of [[a,b],[c,d],[b,c],[d,a]])side(u,v,rgb,floor)
 }
 // Lowest far-grade extrema, with additional burial tested across each
 // edge in all nine heightfield combinations. Follow the actual foot XZ.
 box(0,-13.94,-15.09)
 box(2836,-14.54,-15.09)
 box(4940,-13.94,-15.09)
 box(15814,-13.486,-15.09)
 function stairs(start,n,dir,y,rise,floor){
   // Adjacent timber boxes overlap along their run. Stop the side skirt
   // exactly at the previous nose to avoid a second coplanar vertical face.
   let left,right
   for(let j=0;j<n;j++){
     const k=start+24*j,rgb=at(k,0,true)
     const [a,b,c,d]=corners(k,y-rise*j)
     const [l,r,q,t]=dir>0?[a,d,b,c]:[c,b,d,a]
     name=k
     if(!j)side(r,l,rgb,floor)
     side(left||l,q,rgb,floor);side(t,right||r,rgb,floor)
     left=[q[0],q[1]-rise,q[2]];right=[t[0],t[1]-rise,t[2]]
     if(j===n-1)side(q,t,rgb,floor)
   }
 }
 stairs(16222,4,1,-12.235,.16,-15.09)
 for(const k of [34648,34672,34696,34720,35212,35236,35260,35284])box(k,-12.712,-15.09)
 stairs(36496,2,-1,-12.301,.135,-15.09)
 // 1405 and 1406, course four. The source has only one end face per run.
 let next=33798
 for(const length of [12,5])for(let j=0;j<length;j++){
   const per=6+(j===0?2:0)+(j===length-1?2:0),k=next+3*per
   name=k
   const A=at(k+2),B=at(k+3,1),C=at(k+4,1),D=at(k+4,2)
   const col=at(k,0,true)
   side(B,A,col,-15.09);side(C,D,col,-15.09)
   if(!j)side(A,C,col,-15.09)
   if(j===length-1)side(D,B,col,-15.09)
   next+=5*per
 }
 assert.equal(next,34348)
 return Buffer.concat([points,colors].map(row=>Buffer.from(Float32Array.from(row).buffer)))
}
export {porchSupportBytes as supportBytes}
