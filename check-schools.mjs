// Read back the packaged positions. A fit table by itself is not evidence
// that the shipped geometry, distant silhouette or route uses those heights.
import {readFileSync as read} from 'node:fs'
import assert from 'node:assert/strict'
import {schoolFrame,islandWild} from './school-sites.mjs'
import gardens from './school-gardens.mjs'
import {project,geography,inside} from '../src/geo.js'
import {highDivider,middleDivider} from './school-drives.mjs'
import lot from '../src/wildwood-parking.json' with {type:'json'}
// Compare against the registered native road geometry used by routes.bin.
import map from './map-native.mjs'
import {height} from './graded-height.mjs'
const resources='Unity/Assets/Resources/'
function meshes(file,n){
 const bytes=read(resources+file+'.bytes'),meshes=[]
 let k=0
 for(let i=0;i<n;i++){
   const length=bytes.readUInt32LE(k);k+=4
   assert(length>0&&length%72===0&&k+length<=bytes.length)
   const f=new Float32Array(bytes.buffer,bytes.byteOffset+k,length/4)
   assert(f.every(Number.isFinite))
   meshes.push(f.subarray(0,f.length/2))
   k+=length
 }
 assert.equal(k,bytes.length)
 return meshes
}
function top(mesh,x,z){
 let y=-Infinity
 for(let i=0;i<mesh.length;i+=9){
   const a=mesh[i],b=mesh[i+2],u=mesh[i+3]-a,v=mesh[i+5]-b,s=mesh[i+6]-a,t=mesh[i+8]-b,det=u*t-s*v
   if(Math.abs(det)<.000001)continue
   const p=((x-a)*t-(z-b)*s)/det,q=(u*(z-b)-v*(x-a))/det
   if(p>=-.000001&&q>=-.000001&&p+q<=1.000001)y=Math.max(y,mesh[i+1]*(1-p-q)+mesh[i+4]*p+mesh[i+7]*q)
 }
 return y
}
const all=meshes('Places',4),distant=meshes('SchoolDistance',3)
const near=all.slice(1,3),far=distant.slice(1),wild=schoolFrame('wild')
const route=JSON.parse(read('Unity/Assets/StreamingAssets/Amherst/routes.bin'))
const source=JSON.parse(read('native/data/routes.bin'))
assert.deepEqual(source.nodes,route.nodes)
assert.deepEqual(source.roads,route.roads)
for(const [id,stop] of route.stops.entries())if(id!==2&&id!==3&&id!==4)assert.deepEqual(stop,source.stops[id])
{
 const [x,z,,,,,a,b]=route.stops[2], [u,v]=wild.local(x,z)
 const point=id=>({x:route.nodes[id][0],z:route.nodes[id][1]})
 assert(project(x,z,point(a),point(b)).d<.002&&Math.hypot(u+48.9,v+14.66)<.2)
 assert(distant[0].length<all[0].length/16)
 for(const mesh of [all[0],distant[0]]){
    for(const [X,Z,Y] of [[-44,7,8.70],[-56,9,7.62],[-20.5,7,8.38],[-10,15,7.60],[0,9,8.41],
      [10,37,10.73],[25,32,11.26],[-50,50,10.19],[-84,19,7.97],[-64,68,8.24]]){
       const y=top(mesh,...wild.world(X,Z))
       assert(Math.abs(y-Y)<.145,'Wildwood roof '+[X,Z,y,Y])
    }
    for(const [X,Z] of [[-65.5,33],[-56.9,19],[-30.5,19.6],[-10.1,52.5],[10.3,19.3]]){
       assert(!Number.isFinite(top(mesh,...wild.world(X,Z))),'closed court')
    }
 }
 for(const X of [-43.6,-42.6,-41.6])for(let z=-25;z<=-1;z+=.25){
    const p=wild.world(X,z)
    assert(!(top(all[0],...p)>height(...p)+.185),'blocked front walk')
 }
 console.log('Wildwood folded roofs, courtyards, crossing and stop on drive checked')
}
const sites=[['middle',[-13.3,-28],[
 [9,-18,'classrooms'],[84,-61,'classrooms'],[34,-41,'library'],[33,-164,'hall'],[10,-151,'wings'],
 [63,-150,'east'],[18,-103,'theater'],[2,-167,'service']]],['high',[-20,38],[
 [6,11,'southHall'],[-33,-8,'south'],[-88,-17,'sports'],[-124,-34,'west'],[-48,-55,'labs'],
 [-75,-109,'northEdge'],[-37,-116,'north'],[-26,-102,'connector'],[29,-54,'eastWing'],
 [40,-111,'eastEnd'],[42,-40,'annex'],[7,-51,'eastBridge']]]]
for(let i=0;i<2;i++){
 const [name,goal,checks]=sites[i],{world,heights,local}=schoolFrame(name)
 assert(far[i].length<near[i].length/16)
 for(const [u,v,wing] of checks)for(const m of [near[i],far[i]]){
    const y=top(m,...world(u,v))
    assert(Math.abs(y-heights[wing])<.025,name+' '+wing+' height '+y+' vs '+heights[wing])
 }
 const [x,z,,,,,a,b]=route.stops[3+i], [u,v]=local(x,z)
 const point=id=>({x:route.nodes[id][0],z:route.nodes[id][1]})
 assert(project(x,z,point(a),point(b)).d<.002,'off graph')
 assert(Math.hypot(u-goal[0],v-goal[1])<.33)
 assert(!Number.isFinite(top(near[i],x,z))||top(near[i],x,z)<height(x,z)+.06,'blocked stop')
 console.log(name,checks.length,'near and distant roof samples verified, approach offset in meters',project(x,z,point(a),point(b)).d.toFixed(4))
}
const middle=schoolFrame('middle'),high=schoolFrame('high')
const canopy=top(near[0],...middle.world(-4,-39))
assert(Math.abs(canopy-middle.heights.entrance)<.4)
assert(top(near[1],...high.world(-4.41,4.43))>4.7,'skylight')
const geo=geography(map)
assert.deepEqual(route.roads[2277],map.roads.filter(r=>r[1]>=0)[2277],'Wildwood loop registration')
// Check the whole registered surveyed outline, not the superseded six-point
// RGB mask. The checker closes the ring below.
const [du,dv]=lot.registration.offsetUV
assert.deepEqual(lot.median.ring.at(-1),lot.median.ring[0])
const expected=lot.median.ring.slice(0,-1).map(([u,v])=>[u+du,v+dv])
assert.deepEqual(islandWild,expected,'Wildwood PARKING 999 registration')
for(const [site,divider] of [[wild,islandWild],[middle,middleDivider],[high,highDivider]]){
 let distance=Infinity
 for(const [i,[u,v]] of divider.entries()){
   const [r,b]=divider[(i+1)%divider.length]
   const n=Math.ceil(Math.hypot(u-r,v-b)/.5)
   for(let j=0;j<=n;j++)distance=Math.min(distance,geo.nearest(...site.world(u+(r-u)*j/n,v+(b-v)*j/n)).d)
 }
 assert(distance>=3.5,'island too close to lane')
 console.log('Nearest road centerline to planted divider',distance.toFixed(2),'m')
}
const parked=[]
for(const [key,rows] of gardens)for(const [id,x,y,z,rotation] of rows){
 assert.equal(Math.floor(x/144)+','+Math.floor(z/144),key)
 assert(Math.abs(y-height(x,z))<.51)
 if(id<24)continue
 const frame=z<490?wild:middle
 const [u,v]=frame.local(x,z)
 if(frame===wild)assert(v< -22&&Math.abs(u+43)>4||u< -92&&v>15)
 else assert((u< -18&&Math.abs(v+39)>6)||v>5)
 for(const a of [-1,1])for(const b of [-1,1]){
    const angle=rotation-frame.a
    const e=u+Math.cos(angle)*a-2.38*Math.sin(angle)*b,s=v+Math.sin(angle)*a+2.38*Math.cos(angle)*b
    assert(!inside(e,s,(frame===wild?islandWild:middleDivider).flat()),'parked on divider')
    assert(geo.nearest(...frame.world(e,s)).d>3.05,'parked near lane')
 }
 for(const [a,b] of parked)assert(Math.hypot(a-x,b-z)>2.8)
 parked.push([x,z])
}
assert.equal(parked.length,24)
console.log('Three campuses, entrance covers,',parked.length,'parking spaces and registered street graph checked')
// Force the packed pavement to meet the same planes as the car. Probe
// triangle centers between vertices, where terrain clipping errors show up.
for(const mesh of all.slice(0,3)){
 let tested=0,worst=0
 for(let k=0;k<mesh.length;k+=9){
    const dy=mesh[k+1]-height(mesh[k],mesh[k+2])
    if(dy<.02||dy>.125)continue
    let x=0,y=0,z=0,spread=0
    for(let j=k;j<k+9;j+=3){
       x+=mesh[j];y+=mesh[j+1];z+=mesh[j+2]
       spread=Math.max(spread,Math.abs(mesh[j+1]-height(mesh[j],mesh[j+2])-dy))
    }
    if(spread>.00025)continue
    worst=Math.max(worst,Math.abs(y/3-height(x/3,z/3)-dy));tested++
 }
 assert(tested>3000&&worst<.00025,'campus terrain drape')
 console.log(tested,'pavement triangle centers, largest deviation from intended offset in mm',(1000*worst).toFixed(3))
}
let clearance=Infinity,marks=0
const packed=read(resources+'Places.bytes')
let skip=0
for(let i=0;i<2;i++)skip+=packed.readUInt32LE(skip)+4
const colors=new Float32Array(packed.buffer,packed.byteOffset+skip+4+near[1].byteLength,near[1].length)
for(let i=0;i<colors.length;i+=3){
 const [x,y,z]=near[1].subarray(i,i+3)
 if(Math.abs(colors[i]-.7758)>.002||colors[i+2]>.065||Math.abs(y-height(x,z)-.024)>.0003)continue
 const [u,v]=high.local(x,z)
 if(u< -35||u>27.4||v<21||v>66)continue
 marks++
 clearance=Math.min(clearance,geo.nearest(x,z,0,'Regional High School Drive').d)
}
assert(marks>450&&clearance>1.5,'high school hatching intrudes on through lane '+[marks,clearance])
console.log('High school yellow paint to lane centerline, minimum',clearance.toFixed(2),'m')

// Independently probe the final quantized triangles, including the flared
// entrance and the second crossing on the western part of the access drive.
const rules=JSON.parse(read(resources+'RoadRules.json'))
const streetPaint=read('Unity/Assets/StreamingAssets/Amherst/paint.bin')
const packet=[]
for(const [i,j,start,n] of rules.index){
 if(i!==0||j<1||j>2)continue
 for(let k=start;k<start+n;k+=13)if(streetPaint[k]===0){
   for(const v of [k+1,k+5,k+9])packet.push(i*144+streetPaint.readUInt16LE(v)/400-4,0,j*144+streetPaint.readUInt16LE(v+2)/400-4)
 }
}
for(const [l,t,r,b,count] of [[...wild.local(40.31,207.51),...wild.local(55.83,200.70),12],[...wild.local(36.785,307.28),...wild.local(45.297,307.90),7]]){
 let runs=0,prev=false
 for(let k=0;k<=300;k++){
   const pt=wild.world(l+(r-l)*k/300,t+(b-t)*k/300)
   const marked=Number.isFinite(top(packet,...pt))
   if(marked&&!prev)runs++
   prev=marked
 }
 assert.equal(runs,count,'ladder crossing near '+[l,t])
}
const detail=read(resources+'Places.bytes')
const swatch=new Float32Array(detail.buffer,detail.byteOffset+4+all[0].byteLength,all[0].length)
const windows=new Set()
let mulch=0
for(let k=0;k<swatch.length;k+=3){
 if(swatch[k]===-5)windows.add(swatch[k+1])
 if(swatch[k]===1&&!swatch[k+1]&&!swatch[k+2])mulch++
}
assert(windows.size>80&&mulch>500)
console.log('Wildwood ladder crossings have 12 and 7 stripes.',windows.size,'glazed openings.',mulch,'mulch vertices.')
