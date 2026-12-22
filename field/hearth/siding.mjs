// A second UV stream for 175 only. Match the exterior faces of the
// actual return-home.mjs board solids by exact Float32 corner positions.
// Painted grain and occlusion are interpretations, not surveyed finishes.
import assert from 'node:assert/strict'
import {Model} from '../../../src/models.js'
import {planFor} from '../../home-plan.mjs'
import {loopSites} from '../../loop-sites.mjs'
const X=662,Y=-12.367,Z=-1016,A=-2.851
const {left:L,right:R,back:B,front:F,outer:G,inner:I,rear:K,garage:J,edge,door:C}=planFor(X,Z,A)
const [main,wing]=loopSites.get('662,-1016').parts
const W=2048,H=512,ROWS=32
function catalogue(){
 const faces=new Map()
 const f=new Model()
 function section(part,l,b,w,d,base,eaves,head=0){
  const u=l+w/2,v=b+d/2
  for(let i=0,e=base;e<eaves-.05;i++){
   const dy=head&&i>=head-6?(eaves-e)/(head-i):Math.min(.15,eaves-e)
   for(const s of [-1,1])for(const side of [0,1]){
    f.pos.length=f.col.length=0
    f.frame(X,Y,Z,A)
    if(side)f.box(u+s*(w/2+.011),e+dy/2,v,.04,dy-.01,d,'white')
    else f.box(u,e+dy/2,v+s*(d/2+.011),w,dy-.01,.04,'white')
    const start=side?s>0?6:4:s>0?8:10
    const front=!side&&s>0&&part===0&&i<20
    const row=front?i:20+((i*7+part*5+side*3+s+1)%12)
    const phase=front?0:(i*.381966+part*.1234+s*.328+side*.625)%1
    for(const j of [start,start+1]){
     const face=f.pos.slice(9*j,9*j+9)
     const id=Buffer.from(Float32Array.from(face).buffer).toString('hex')
     const uv=[]
     for(let k=0;k<9;k+=3){
      const x=face[k]-X,z=face[k+2]-Z
      const p=side?z*Math.cos(A)-x*Math.sin(A):x*Math.cos(A)+z*Math.sin(A)
      const t=(face[k+1]-Y-e-.005)/(dy-.01)
      assert(Math.abs(t-Math.round(t))<1e-9)
      uv.push((p-L+.1)/(R-L+.2)+phase,(row+(.5+15*t)/16)/ROWS)
     }
     assert(!faces.has(id))
     faces.set(id,uv)
    }
   }
   e+=dy
  }
 }
 section(0,L,B,R-L,F-B,.22,main[6]-(F+.058-main[5])*main[7]-.01,39)
 section(1,G,K,I-G,J-K,-.38,Math.min(3.31,wing[6]-(J+.058-wing[5])*wing[7]-.01))
 section(2,edge,.24,L-edge,F-.24,.22,3.534)
 assert.equal(faces.size,(39+25+22)*8)
 return faces
}
// Identify the packed owner and original triangle number before the
// normal material list is compacted. No dependency on unrelated ordering.
export function siding(rawCherry,rawPackets){
 const raw=rawCherry,r=rawPackets,n=raw.readUInt32LE(),off=4+8*n,half=(raw.length-off)/2
 assert.equal(n,9)
 assert.equal(r.readUInt32LE(),0x3148434c)
 assert.equal(r.readUInt32LE(4)*36,half)
 assert.equal(r.readUInt32LE(8),n+1)
 const target=catalogue(),rows=[]
 let at=12
 for(let group=0;group<=n;group++){
  const count=r.readUInt32LE(at);at+=4
  let local=0
  for(let a=0;a<count;a++,at+=8){
   const start=r.readUInt32LE(at),len=r.readUInt32LE(at+4)
   for(let j=start;j<start+len;j++,local++){
    const p=off+j*36
    if(Math.abs(raw.readFloatLE(p)-X)>17||Math.abs(raw.readFloatLE(p+8)-Z)>15)continue
    const face=raw.subarray(p,p+36).toString('hex')
    if(!target.has(face))continue
    const color=raw.readFloatLE(p+half)
    assert(color>.65&&color<.83,'Unexpected board tint')
    const t=Buffer.alloc(44)
    t.writeUInt32LE(group);t.writeUInt32LE(local,4)
    raw.copy(t,8,p,p+12)
    target.get(face).forEach((val,i)=>t.writeFloatLE(val,20+i*4))
    rows.push(t);target.delete(face)
   }
  }
 }
 assert.equal(at,r.length)
 assert.equal(target.size,0,'Review measured course corners')
 const hdr=Buffer.alloc(16)
 hdr.write('LAP1');hdr.writeUInt32LE(rows.length,4);hdr.writeUInt32LE(W,8);hdr.writeUInt32LE(H,12)
 return Buffer.concat([hdr,...rows,paint()])
}
// Linear HDRP detail packing. R overlays the original swatch, AG carry
// tangent normal X/Y, B modulates smoothness. No sampled photographs.
function paint(){
 const bytes=Buffer.alloc(W*H*4)
 const clamp=x=>Math.max(0,Math.min(1,x))
 const smooth=x=>x*x*(3-2*x)
 const hash=(i,j)=>{
  let a=Math.imul(i,0x53879559)^Math.imul(j+1327,0x1b873593)
  a=Math.imul(a^(a>>>16),0x85ebca6b)
  return ((a^(a>>>13))>>>0)/2147483648-1
 }
 function noise(x,y,n,m){
  const X=x*n,Y=y*m,a=Math.floor(X),b=Math.floor(Y)
  const sx=smooth(X-a),sy=smooth(Y-b),l=a%n,r=(a+1)%n
  return (1-sy)*((1-sx)*hash(l,b)+sx*hash(r,b))+sy*((1-sx)*hash(l,b+1)+sx*hash(r,b+1))
 }
 const store=(i,val)=>{bytes[i]=Math.round(255*clamp(.5+.5*val))}
 const occlude=(x,y,u,v,w,h)=>{
  const dx=Math.max(0,Math.abs(x-u)-w),dy=Math.max(0,Math.abs(y-v)-h)
  return clamp(1-Math.hypot(dx,dy)/.118)**2
 }
 for(let j=0;j<H;j++){
  const row=j>>4,t=(j%16)/15,y=.225+.15*row+t*.14
  const slip=.012*hash(row,71)
  for(let i=0;i<W;i++){
   const x=(i+.5)/W,u=L-.1+x*(R-L+.2),n=(j*W+i)*4
   const drift=noise(x,row*.8,18,1)*.077+noise(x,t+row,47,2)*.038
   const r=row*2+t+drift
   const fiber=noise(x,r,62,10)*.65+noise(x,r,171,7)*.35
   const coat=noise(x,r,22,2),fine=hash(i,j)
   const wash=noise(x,row+t,10,.51)
   const toe=Math.exp(-t*15),lip=Math.exp(-((1-t)*7.5))
   const mold=clamp(1-row*.42)*clamp(.49+.48*wash+.28*coat)
   let shadow=0
   if(row<20){
    shadow=occlude(u,y,C,1.635,1.194,1.308)
    for(const j of [-2,-1,1,2])
     shadow=Math.max(shadow,occlude(u,y,C+j*2.67,1.986,1.061,.882))
    for(const a of [-1,1])
     shadow=Math.max(shadow,occlude(u,y,C+a*1.409,2.267,.091,.182))
   }
   const soot=slip+fiber*.047+coat*.036+fine*.012+wash*.025-.024
   const value=soot+.068*toe-.247*lip-.109*mold-.217*shadow
   store(n,value)
   store(n+1,.071-.21*toe-.074*lip+.045*fiber+.026*fine)
   store(n+2,.028*coat-.054*mold-.022*lip)
   store(n+3,.014*fine+.008*coat)
  }
 }
 return bytes
}
