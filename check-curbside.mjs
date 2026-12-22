// Validate the binary shipped in Resources and the actual streamed streets.
// A generator count alone cannot establish that a surface reached the player.
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {inflateSync,inflateRawSync} from 'node:zlib'
import {strongLandings} from './field/strong/landing.mjs'
import {height} from './graded-height.mjs'
import {Model} from '../src/models.js'
import {cherryStoop} from './maple-detail.mjs'
import {quadCells} from './quad-site.mjs'
import {collegeRow} from './college-row.mjs'
import rules from '../Unity/Assets/Resources/RoadRules.json' with {type:'json'}
const base='Unity/Assets/',fleet=read(base+'Resources/Afterhours/Cars/Traffic.bytes')
assert.equal(fleet.toString('ascii',0,4),'CAR2')
const colors=fleet.readUInt32LE(4),liveries=fleet.readUInt32LE(8)
assert.equal(colors,24);assert.equal(liveries,12)
let cursor=12+6*colors+3*liveries
const load=()=>{const n=fleet.readUInt32LE(cursor);cursor+=4;return n}
const sizes=[]
for(let id=0;id<6;id++){
 const [w,l,r,t,f,a]=Array.from({length:6},(_,i)=>fleet.readFloatLE(cursor+i*4));cursor+=24
 assert(w>.85&&w<1&&l>=2&&l<2.6&&t<w&&t>.7&&r>.3&&r<.41)
 assert(f< -1&&f-r> -l&&a>1&&a+r<l)
 const band=[]
 for(let j=0;j<3;j++){
   let tris=0
   for(let k=0;k<3;k++){
      const n=load(),count=load()
      assert(n>=3&&n<65536&&count>0&&count%3===0)
      const materials=new Set()
      let min=99,max=-99,length=0,width=0
      for(let i=0;i<n;i++){
         const values=Array.from({length:8},(_,q)=>fleet.readFloatLE(cursor+q*4))
         cursor+=32
         assert(values.every(Number.isFinite))
         const [x,y,z,X,Y,Z,c,v]=values
         assert(Math.abs(Math.hypot(X,Y,Z)-1)<.0001)
         assert(Number.isInteger(c)&&c>=0&&c<colors&&v>=0&&v<=1)
         materials.add(c)
         min=Math.min(y,min);max=Math.max(y,max)
         width=Math.max(width,Math.abs(x));length=Math.max(length,Math.abs(z))
      }
      for(let i=0;i<count;i++,cursor+=2)assert(fleet.readUInt16LE(cursor)<n)
      if(!k){
         assert(length>=l-.05&&length<l+.16&&width>w-.06&&width<w+.23)
         assert(min>.04&&max>=1.35&&max<1.96)
         assert(materials.has(0)&&materials.has(22)&&materials.has(23),'body, head and tail lamps')
      }else if(k===1)assert(max>1.27&&min>.74&&width>w-.25)
      else assert(Math.abs(min+r)<.003&&Math.abs(max-r)<.003&&width<.135,'tire contact')
      tris+=count/3*(k===2?4:1)
   }
   band.push(tris)
 }
 assert(band[0]>band[1]&&band[1]>band[2]&&band[2]<5000&&band[0]<31000)
 sizes.push(band)
}
assert.equal(cursor,fleet.length)
console.log('Six vehicles, 12 colors, three distances, shell, glass and four wheels',sizes)

const folder=base+'StreamingAssets/Amherst/',index=JSON.parse(read(folder+'index.bin'))
const world=read(folder+'world.bin')
const count=Array(6).fill(0),panels=[],stops=[]
const sample=[[351.67,773.16],[350.96,781.35],[329.36,780.92],[340.48,783.31],
              [346.88,759.73],[354.54,770.11],[326.9,780.02],[345.6,781.75]]
for(const [x,z,u,v,,,,,,id,d,,s] of rules.bars)if(id===66734549)stops.push([x+d*u-s*v,z+d*v+s*u])
assert.equal(stops.length,4)
let pieces=0,warnings=0,shops=0,worst=0,area=0
// Raised stairs share the walkable paving material. Only exclude exact
// matches to authored tread geometry from the ground-hugging sidewalk test.
const stairs=new Set()
for(const [key,{models}] of quadCells)for(const b of models){
 const model=new Model()
 collegeRow(model,b)
 for(let k=0;k<model.pos.length;k+=9)if(model.col[k]===-6){
   const p=model.pos.slice(k,k+9)
   assert(p[1]===p[4]&&p[4]===p[7],b[6]+' tipped tread')
   const id=key+':'+Buffer.from(Float32Array.from(p).buffer).toString('hex')
   assert(!stairs.has(id),'overlapping tread '+b[6])
   stairs.add(id)
 }
}
// Private entry rises above grade. Match the six exact raised faces
// independently of any nearby pavement and check all three tread heights.
const entryFaces=new Set()
{
 const {x,z,base,yaw}=JSON.parse(read('src/neighborhood-roofs.json')).homes.find(h=>h.townStructure===3496)
 const m=new Model(),c=Math.cos(yaw),s=Math.sin(yaw)
 const grade=height(x-6.22*c-7.3*s,z-6.22*s+7.3*c)
 m.frame(x,base,z,yaw)
 cherryStoop(m,grade-base,6.83,'#ffffff','#222222')
 for(let k=0;k<m.pos.length;k+=9)if(m.col[k]===-6){
    const p=m.pos.slice(k,k+9)
    const expected=[-7.83154,-7.96254,-8.09354][Math.floor(entryFaces.size/2)]
    assert([1,4,7].every(i=>Math.abs(p[i]-expected)<.001),'entry level '+p)
    entryFaces.add(Buffer.from(Float32Array.from(p).buffer).toString('hex'))
 }
 assert.equal(entryFaces.size,6)
}
// Driveway 33+64 has two flush tapers, below the standard sidewalk lift
// at the lip. Test the packed vertices directly against each station and
// require the full 7 ft / 7.1 ft openings. Retain normal checks elsewhere.
const banks=[
 {sign:-1,span:7*.3048,run:6.9*.3048,h:[.012,.014,.025,.039],area:0},
 {sign: 1,span:7.1*.3048,run:6.5*.3048,h:[.012,.014,.017,.019],area:0}
]
function testRamp(points,area){
 const coords=points.map(([x,z,y])=>{
   const u=x-41.040823,v=z-307.58743
   return [u*.9973461023+v*.0728062655,v*.9973461023-u*.0728062655,y-height(x,z)]
 })
 for(const bank of banks){
   const distances=coords.map(([a])=>bank.sign*a-8.5344/2-.045)
   if(!coords.every(([,v],i)=>Math.abs(v)<bank.span/2+.00003&&distances[i]>=-.00003&&distances[i]<bank.run+.00003))continue
   const stops=[0,.762,1.22,bank.run]
   for(const [i,s] of distances.entries()){
     const k=s<.762?0:s<1.22?1:2
     const h=bank.h[k]+(bank.h[k+1]-bank.h[k])*(s-stops[k])/(stops[k+1]-stops[k])
     assert(Math.abs(coords[i][2]-h)<.00001,'Wildwood ramp lift '+[s,h,coords[i][2]])
   }
   bank.area+=area
   return true
 }
 return false
}
// The second pair of ramps follows curved edges. Require every exact
// float32 triangle, including the two lips flush with the asphalt.
const strongFaces=new Set(),landing=strongLandings(new Model())
let strongArea=0
for(let k=0;k<landing.pos.length;k+=9)if(landing.col[k]===-6){
 const p=Float32Array.from(landing.pos.slice(k,k+9))
 strongFaces.add(Buffer.from(p.buffer).toString('hex'))
}
assert.equal(strongFaces.size,73)
import {homes as whitneyHomes} from './field/whitney/entry/site.mjs'
import {junctionHomes} from './field/junction/entry/site.mjs'
const whitneySteps=new Set()
for(const home of whitneyHomes())for(let i=0;i<home.pos.length;i+=9)if(home.col[i]===-6){
 const tri=new Float32Array(home.pos.slice(i,i+9))
 assert(tri[1]===tri[4]&&tri[4]===tri[7]&&Number.isFinite(tri[1]))
 whitneySteps.add(Buffer.from(tri.buffer).toString('hex'))
}
assert.equal(whitneySteps.size,36)
// Entry stairs at 9460 (north and west) and 9465 (north). Verify each
// paired top, the actual walk exclusion field and its entire UV record.
const junctionSteps=new Map()
{
 const file=read(folder+'walks.bin')
 assert.equal(file.toString('ascii',0,4),'WKS1')
 let page
 for(let j=8;j<8+12*file.readUInt32LE(4);j+=12){
   if(file.readInt16LE(j)!==3||file.readInt16LE(j+2)!==11)continue
   assert(!page,'Duplicate 3,11 walk page')
   const at=file.readUInt32LE(j+4)
   page=inflateRawSync(file.subarray(at,at+file.readUInt32LE(j+8)))
 }
 assert.equal(page?.length,290*290*4,'Missing 3,11 walk page')
 const dimensions=[[[1.478,.887],...[.292,.292].map(d=>[1.478,d]),
                   [1.308,.476],...[.292,.292,.292].map(d=>[1.308,d])],
                   [[1.26,.312],[1.26,.53]]]
 const bytes=a=>Buffer.from(Float32Array.from(a).buffer)
 for(const [i,h] of junctionHomes().entries()){
   let n=0,prior
   for(let k=0;k<h.pos.length;k+=9)if(h.col[k]===-6){
     const p=h.pos.slice(k,k+9),q=h.col.slice(k,k+9)
     const [x,y,z,a,b,c,u,v,w]=p
     assert(p.every(Number.isFinite)&&y===b&&b===v,'Tipped South Whitney tread')
     assert(q.every(Number.isFinite)&&q[3]===-6&&q[6]===-6)
     const id=bytes(p).toString('hex')
     assert(!junctionSteps.has(id),'Duplicate South Whitney tread')
     junctionSteps.set(id,bytes(q))
     const [width,depth]=dimensions[i][n>>1]
     assert(Math.abs((c-z)*(u-x)-(a-x)*(w-z)-width*depth)<.00001,'Tread area or winding')
     if(n%2)assert.equal(prior,y,'Non-level tread pair')
     else if(i===0&&n!==0&&n!==6)assert(prior>y,'Entry stairs must descend')
     else if(i===1&&n===2)assert(Math.abs(y-prior-.152)<.00001)
     prior=y
     n++
     // Require each half-metre sample inside the protection radius.
     const pts=[[x,z],[a,c],[u,w]]
     const left=Math.floor(2*(Math.min(x,a,u)-.74)),right=2*(Math.max(x,a,u)+.74)
     const top=Math.floor(2*(Math.min(z,c,w)-.74)),bottom=2*(Math.max(z,c,w)+.74)
     for(let r=left;r<right;r++)for(let s=top;s<bottom;s++){
       let inside=true,nearest=Infinity
       for(const [j,[X,Z]] of pts.entries()){
         const [U,W]=pts[(j+1)%3],dx=U-X,dz=W-Z
         const px=(r+.5)/2-X,pz=(s+.5)/2-Z
         if(px*dz-pz*dx<0)inside=false
         const t=Math.max(0,Math.min(1,(px*dx+pz*dz)/(dx*dx+dz*dz)))
         nearest=Math.min(nearest,Math.hypot(px-t*dx,pz-t*dz))
       }
       if(inside||nearest<.74){
         const pixel=290*(s-11*288+1)+(r-3*288+1)
         assert(page[pixel*4+1]&1,'Missing grass exclusion at tread '+[r,s])
       }
     }
   }
   assert.equal(n,dimensions[i].length*2)
 }
 assert.equal(junctionSteps.size,18)
}
const treads=stairs.size
const amitySteps=new Set(),amityWalk=new Set()
let amityClearance=0
assert.equal(treads,286)
for(const [key,[at,n]] of Object.entries(index)){
 const tile=inflateSync(world.subarray(at,at+n)),end=4+tile.readUInt32LE(0)
 for(const [id] of JSON.parse(tile.subarray(4,end))[0])if(id>=44&&id<=49)count[id-44]++
 const [i,j]=key.split(',').map(Number)
 const inTown=i>=-15&&i<=6&&j>=-11&&j<=14
 if(!inTown&&!quadCells.has(key))continue
 const g=tile.subarray(end+288*288*4),off=g.length/2
 for(let k=0;k<off;k+=36){
    const marker=g.readFloatLE(k+off)
    if(marker===-4&&i>=-5&&i<=-2&&j>=8&&j<=13)shops++
    if(marker===-7)warnings++
    if(marker!==-6)continue
    if(key==='4,7'&&whitneySteps.delete(g.subarray(k,k+36).toString('hex')))continue
    if(key==='3,11'){
       const id=g.subarray(k,k+36).toString('hex')
       assert(g.subarray(off+k,off+k+36).equals(junctionSteps.get(id)??Buffer.alloc(0)),
              'Unexpected South Whitney tread or changed UVs')
       junctionSteps.delete(id)
       continue
    }
    if(key==='3,-9'&&entryFaces.delete(g.subarray(k,k+36).toString('hex')))continue
    if(quadCells.has(key)&&stairs.delete(key+':'+g.subarray(k,k+36).toString('hex')))continue
    const point=d=>[g.readFloatLE(k+d),g.readFloatLE(k+d+8),g.readFloatLE(k+d+4)]
    const [a,b,c]=[0,12,24].map(point)
    if(key==='-4,10'&&[a,b,c].every(([x,z])=>z>1550&&z<1568.2&&
       Math.abs((x+484.35)*Math.cos(.038)-(z-1550.35)*Math.sin(.038))<1.87)&&
       [a,b,c].some(q=>q[1]<1567.75)){
       // Library entrance is a private granite path with two elevated
       // treads. Check the risers and width separately from public paving.
       const id=g.subarray(k,k+36).toString('hex')
       const high=Math.abs(a[2]-5.831)<.001,low=Math.abs(a[2]-5.651)<.001
       const group=high||low?amitySteps:amityWalk
       assert(!group.has(id));group.add(id)
       for(const [x,z,y] of [a,b,c]){
          const u=(x+484.35)*Math.cos(.038)-(z-1550.35)*Math.sin(.038)
          const v=(x+484.35)*Math.sin(.038)+(z-1550.35)*Math.cos(.038)
          const near=(x,z)=>Math.abs(x-z)<.001
          assert(near(Math.abs(u),high?1.711:low?1.861:1.066))
          if(high||low){
             assert(y===a[2]&&near(Math.abs(v-(high?.629:1.415)),high?.585:.2105))
             assert(y-height(x,z)>.14&&y-height(x,z)<.44)
          }else{
             assert(v>1.519&&v<17.641&&near(y-height(x,z),.049))
          }
       }
       if(!high&&!low){
          const y=(a[2]+b[2]+c[2])/3
          const gap=y-height((a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3)
          assert(gap>.021&&gap<.079,'Jones path clearance '+gap)
          amityClearance=Math.max(amityClearance,Math.abs(gap-.049))
       }
       continue
    }
    pieces++
    const dx=b[0]-a[0],dz=b[1]-a[1],ex=c[0]-a[0],ez=c[1]-a[1]
    const det=dx*ez-dz*ex
    area+=Math.abs(det)/2
    const tapered=key==='0,2'&&testRamp([a,b,c],Math.abs(det)/2)
    const strong=key==='0,1'&&strongFaces.delete(g.subarray(k,k+36).toString('hex'))
    if(strong){
       strongArea+=Math.abs(det)/2
       for(const [x,z,y] of [a,b,c])assert(Math.abs(y-height(x,z)-.0725)<=.06051,'Strong ramp lift')
    }
    if(!tapered&&!strong)for(const [x,z,y] of [a,b,c]){
       const h=y-height(x,z)
       assert(h>.015&&h<.146,'sidewalk clearance '+[x,z,h])
    }
    const u=(a[0]+b[0]+c[0])/3,v=(a[1]+b[1]+c[1])/3
    const err=Math.abs(height(u,v)-(height(a[0],a[1])+height(b[0],b[1])+height(c[0],c[1]))/3)
    worst=Math.max(worst,err)
    if(key!=='2,5'||Math.abs(det)<1e-7)continue
    function covers([x,z]){
       const q=x-a[0],r=z-a[1],p=(q*ez-r*ex)/det,t=(dx*r-dz*q)/det
       return p>=0&&t>=0&&p+t<=1
    }
    assert(!stops.some(covers),'school stop post in walk')
    assert(!covers([337,775.5]),'concrete obstructs intersection')
    for(let i=0;i<sample.length;i++)if(covers(sample[i]))panels[i]=true
 }
}
assert.equal(strongFaces.size,0,'missing Strong Street landing faces')
assert(Math.abs(strongArea-16.83912355)<1e-6,'Strong ramp area')
for(const b of banks)assert(Math.abs(b.area-b.run*b.span)<.00012,'Wildwood ramp area '+b.area)
assert.equal(entryFaces.size,0,'missing entry tread surfaces')
assert.equal(whitneySteps.size,0,'missing Harvard Avenue entry steps')
assert.equal(junctionSteps.size,0,'missing South Whitney entry steps')
assert.equal(stairs.size,0,'missing campus treads')
assert.equal(amitySteps.size,4)
assert.equal(amityWalk.size,64)
console.log('Jones Library, two granite steps and 32 paving panels. Max centre clearance variation in metres',amityClearance)
console.log('Campus stair surfaces',treads,'triangles matched the packed mesh')
assert(sample.every((_,i)=>panels[i]),'missing school landing '+sample.filter((_,i)=>!panels[i]))
assert(count.every(n=>n>130)&&pieces>90000&&warnings>1100&&shops>80&&area>58000)
assert(worst<.0008,'sidewalk left terrain plane')
console.log('Parked vehicles by shape',count,'total',count.reduce((a,b)=>a+b))
console.log('Sidewalk area',area.toFixed(1),'m². Triangles',pieces,'warning panels',warnings,'shop glass',shops)
console.log('Max terrain interpolation error',(worst*1000).toFixed(3),'mm. All 8 school walk samples and 4 post clearances passed.')
