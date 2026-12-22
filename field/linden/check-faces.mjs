// Read-only. Run from project root, optional staged GablesGarden.cs argument.
import {readFileSync as read} from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const base='.source-versions/hawthorn-native-01/Unity/Assets/'
const get=(name,hash)=>{
 const b=read(base+'Resources/'+name+'.bytes')
 assert.equal(createHash('sha256').update(b).digest('hex'),hash,name)
 return b
}
const src=read(base+'Amherst/GablesGarden.cs','utf8')
const link=read(base+'Amherst/Neighborhood.cs','utf8')
assert.match(link,/TransferBendLeaves\(i,buffers\);\s+TakeBendHouse\(i,firstRun,raw,buffers\);\s+TransferGablesGarden\(i,buffers\);/)
const cs=read(process.argv[2]||new URL('Unity/Assets/Amherst/GablesGarden.cs',import.meta.url),'utf8')
assert.equal(cs.replace(/                case 8:[\s\S]*?break;\n/,''),src)
assert.equal(cs.split('case 8:').length,2,'Missing or duplicate 4591 selection')
const compact=cs.split('case 8:')[1].split('break;')[0].replace(/\/\/[^\n]*/g,'').replace(/\s/g,'')
assert.equal(compact,'expected=8231;hx=10;hz=-16;count=2992;spans=new[]{(1963,1458),(6367,516),(7213,1018)};')
const [expected,hx,hz,count]=compact.match(/expected=(\d+);hx=(\d+);hz=(-?\d+);count=(\d+);/).slice(1).map(Number)
const spans=Array.from(compact.matchAll(/\((\d+),(\d+)\)/g),m=>[+m[1],+m[2]])
const raw=get('Cherry','9110369b74845f2a75c427f77a11b433cf2b12895f2bb8f2544f679a93cb5b9b')
const idx=get('LoopPackets','53b54d915eea7ecb3a8056ac1c8becffa88877de6066f53c02c736bad16329e8')
const leaves=get('BendLeaves','a601f762401336c22ee4933c1ae2c568c7f3c1db4be1a49b55118563229a530d')
const packet=[],taken=new Set(),baseP=76,baseU=baseP+(raw.length-76)/2
let j=12,k=16+8*leaves.readUInt32LE(8)
for(let owner=0;owner<10;owner++){
 const count=idx.readUInt32LE(j);j+=4
 for(let i=0;i<count;i++,j+=8){
  const first=idx.readUInt32LE(j),faces=idx.readUInt32LE(j+4)
  if(owner===8)for(let t=0;t<faces;t++)packet.push(first+t)
 }
 const runs=leaves.readUInt32LE(k);k+=4
 for(let i=0;i<runs;i++,k+=8){
  const first=leaves.readUInt16LE(k),n=leaves.readUInt16LE(k+2)
  if(owner===8)for(let t=0;t<n;t++)taken.add(first+t)
 }
}
assert.equal(j,idx.length);assert.equal(k,leaves.length)
const after=packet.filter((v,i)=>!taken.has(i)).slice(29130)
assert.deepEqual([packet.length,taken.size,after.length],[39839,2478,expected])
const plan=[[205707,207165],[287253,287769],[312955,313973]]
const expectedFaces=plan.flatMap(([a,b])=>Array.from({length:b-a},(_,i)=>a+i))
const sets=new Set(expectedFaces)
const copy=after.slice(),moved=[]
let keep=0,last=0
for(const [a,n]of spans){
 moved.push(...copy.slice(a,a+n))
 copy.copyWithin(keep,last,a)
 keep+=a-last;last=a+n
}
copy.copyWithin(keep,last)
copy.length=expected-count
assert.deepEqual(moved,expectedFaces)
assert.equal(moved.length,sets.size)
assert.deepEqual(copy,after.filter(face=>!sets.has(face)))
// All selected triangles must be RGB swatches, never inactive private
// sidewalk cheek indices, front treatments, paint, leaves or glass.
const swatches=new Set('63543a 5a6730 657734 9c7135 674924 735437 b47b51 a25b3f cba56a b98877 a99562 66772e 75823b 99a34b 677735 485e36 596f43 6b7b40 465633 897b6a 8a8378 706962 9a8c7b'.split(' '))
const decode=o=>[0,4,8].map(n=>raw.readFloatLE(o+n))
const byte=v=>Math.round(255*(v<.0031308?12.92*v:1.055*Math.pow(v,1/2.4)-.055))
const points=moved.map(i=>{
 const col=baseU+36*i,rgb=decode(col).map(byte),hex=rgb.map(i=>i.toString(16).padStart(2,'0')).join('')
 assert(swatches.has(hex),hex)
 assert(!['23,14,10','31,0,31','0,31,0','0,31,31','31,31,0'].includes(rgb.map(v=>Math.round(v*31/255)).join()))
 for(const j of [12,24])assert.deepEqual(decode(col+j),decode(col))
 assert(i>=205707&&!(i>=207165&&i<287253))
 return [0,12,24].map(t=>decode(baseP+36*i+t))
})
const F=Math.fround,owner=8,kept=copy,report=[]
assert(!process.env.AMHERST_GRADE_INPUT)
const {height}=await import(pathToFileURL(resolve('scripts/graded-height.mjs')))
const {horizon}=await import(pathToFileURL(resolve('scripts/field/stroll/stone.mjs')))
assert.deepEqual([hx>>1,hz>>1],[5,-8])
for(let mask=0;mask<8;mask++)for(let g=0;g<9;g++){
 const active=(mask&4)!==0,near=!!(mask&(1<<((hx>>1)-3))),far=!near
 assert.equal(active,near)
 assert.equal(Number(near)+Number(far),1)
}
 const left=hx*72,top=hz*72
 const z=Array.from({length:625},(_,i)=>F(height(left+3*(i%25),top+3*(i/25|0))))
 function grade([x,y,v],dx,dz){
   assert(left<=x&&x<left+72&&top<=v&&v<top+72)
   let a=F((x-left)/dx),b=F((v-top)/dz)
   const step=dx/3,row=25*dz/3,k=(a|0)*step+(b|0)*row
   a=F(a-(a|0));b=F(b-(b|0))
   const u=z[k+step],w=z[k+row]
   return F(F(a+b)<=1?F(F(u*a)+F(w*b))+F(z[k]*F(F(1-a)-b)):
     F(F(u*F(1-b))+F(w*F(1-a)))+F(z[k+step+row]*F(F(a+b)-1)))
 }
 let maxError=0,minimum=Infinity,low=Infinity,high=-Infinity
 for(const dx of [6,12,36])for(const dz of [6,12,36]){
   for(const face of points){
      const [a,b,c]=face.map(p=>{
        const [x,y,v]=p,original=height(x,v),target=horizon(x,v,dx,dz)
        const newY=F(F(grade(p,dx,dz)-F(.54))+F(y-grade(p,3,3)))
        maxError=Math.max(maxError,Math.abs(newY-target-(y-original)))
        if(y<=original){low=Math.min(low,original-target);high=Math.max(high,original-target)}
        return [x,newY,v]
      })
      const ax=b[0]-a[0],ay=b[1]-a[1],az=b[2]-a[2],bx=c[0]-a[0],by=c[1]-a[1],bz=c[2]-a[2]
      minimum=Math.min(minimum,Math.hypot(F(F(ay*bz)-F(az*by)),F(F(ax*bz)-F(az*bx)),F(F(ax*by)-F(ay*bx))))
   }
 }
 assert(maxError<.00005&&minimum>0)
 report.push({owner,count,remaining:kept.length,farFaces:count*9,maxError,minimum,low,high})
console.table(report)
console.log('Verified all three 4591 front bed spans. No mailbox, garage or other parcel selected.')
