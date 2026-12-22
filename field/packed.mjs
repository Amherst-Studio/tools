import {readFileSync,openSync,readSync,closeSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {height} from '../../scripts/graded-height.mjs'
const base='Unity/Assets/StreamingAssets/Amherst/'
const index=JSON.parse(readFileSync(base+'index.bin'))
const rules=JSON.parse(readFileSync('Unity/Assets/Resources/RoadRules.json'))
function slice(file,off,n){
 const handle=openSync(base+file,'r'),buf=Buffer.alloc(n)
 if(readSync(handle,buf,0,n,off)!==n)throw Error(file)
 closeSync(handle);return buf
}
const [off,n]=index['0,2'],w=inflateSync(slice('world.bin',off,n))
const begin=4+w.readUInt32LE(),r=w.subarray(begin,begin+4*288*288),m=w.subarray(begin+r.length)
import {checkBank} from './crossing/clearance.mjs'
export const bank=(x,z)=>checkBank(m,x,z)
const faces=[]
for(let i=0;i<m.length/2;i+=36){
 const c=i+m.length/2
 if(m.readFloatLE(c)!==-29)continue
 const [x,h,z]=[0,4,8].map(j=>m.readFloatLE(i+j))
 if(z>300&&z<320&&x>18&&x<60)faces.push({tri:[0,1,2].map(j=>[0,4,8].map(k=>m.readFloatLE(i+12*j+k))),uv:[0,1,2].map(j=>[4,8].map(k=>m.readFloatLE(c+12*j+k)))})
}
const verge=readFileSync('Unity/Assets/Resources/CurbMargins.bytes')
const panel=new Uint16Array(290*290)
for(let i=4;i<verge.length;){
 const x=verge.readInt16LE(i),z=verge.readInt16LE(i+2)
 const end=i+8+verge.readUInt32LE(i+4)
 if(x===0&&z===2)for(let p=i+8;p<end;){
   const j=verge.readUInt32LE(p),c=verge.readUInt16LE(p+4);p+=6
   for(let k=0;k<c;k++)panel[j+k]=verge.readUInt16LE(p+2*k)
   p+=2*c
 }
 i=end
}
export function label(x,z){
 const i=Math.floor(x*2),j=Math.floor(2*(z-288)),t=4*(i+j*288)
 const walk=!!(panel[1+i+(1+j)*290]&256)
 const road=Math.abs(r[t]-89)+Math.abs(r[t+1]-86)+Math.abs(r[t+2]-101)<39
 return walk?(road?'X':'W'):road?'R':'.'
}
const ij=rules.index.find(([u,v])=>u===0&&v===2)
const paint=slice('paint.bin',ij[2],ij[3]),strokes=[]
for(let i=0;i<paint.length;i+=13){
 const xyz=[0,1,2].map(k=>[paint.readUInt16LE(i+1+4*k)/400-4,paint.readUInt16LE(i+3+4*k)/400-4+288])
 if(xyz[0][0]>31&&xyz[0][0]<55&&xyz[0][1]>303&&xyz[0][1]<312)strokes.push([paint[i],xyz])
}
export const results={faces,strokes}
if(process.argv.includes('--brief')){
 console.log('W includes the vegetation buffer. Use bank() to measure actual edges.')
 console.log('panels',faces.length,'paint',strokes.length)
 console.log('     ',Array.from({length:48},(_,i)=>i%2?' ':String((i/2+30)%10)).join(''))
 for(let z=302.25;z<=313;z+=.5)console.log(z,Array.from({length:48},(_,i)=>label(30.25+.5*i,z)).join(''))
 for(let x=34.5;x<=49;x+=.5)console.log(x, ...[305.45,307.7,309.76].map(z=>height(x,z).toFixed(2)))
}
