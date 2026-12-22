// Actual shipped instance positions and all near LOD vertices. Positive
// margins are inside the curb / projected edge of the parking strip.
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {spaces,edge,center,route} from '../../scripts/main-plan.mjs'
const where=(process.env.AMHERST_LOT_REPORT||'output/daybreak-study')+'/'
const worldRoot='Unity/Assets/StreamingAssets/Amherst/'
const index=JSON.parse(read(worldRoot+'index.bin')),world=read(worldRoot+'world.bin')
const cars=[]
for(let x=-3;x<=-2;x++)for(let z=10;z<=11;z++){
 const [p,n]=index[x+','+z],raw=inflateSync(world.subarray(p,p+n))
 for(const [id,x,,z,a,u,,v] of JSON.parse(raw.subarray(4,4+raw.readUInt32LE(0)))[0]){
   if(id<44||id>=50)continue
   const space=spaces.find(s=>Math.hypot(s.x-x,s.z-z)<.02&&s.model===id)
   if(space)cars.push({id,x,z,a,u,v,space})
 }
}
assert.equal(cars.length,26)
function parse(path){
 const b=read(path),models=[]
 let p=12+b.readUInt32LE(4)*6+b.readUInt32LE(8)*3
 for(let id=44;id<50;id++){
   const points=[],spec=Array.from({length:6},(_,i)=>b.readFloatLE(p+4*i))
   p+=24
   for(let j=0;j<3;j++)for(let part=0;part<3;part++){
     const n=b.readUInt32LE(p),len=b.readUInt32LE(p+4);p+=8
     if(j===0)for(let i=0;i<n;i++){
       const x=b.readFloatLE(p+i*32),y=b.readFloatLE(p+i*32+4),z=b.readFloatLE(p+i*32+8)
       if(part<2)points.push([x,z,y])
       else for(let s of [-1,1])for(let axle of [spec[4],spec[5]])points.push([s*(x+spec[3]),-axle+s*z,y+spec[2]])
     }
     p+=n*32+len*2
   }
   models.push({id,spec,points})
 }
 assert.equal(p,b.length)
 return models
}
// Prior measured maximum half-widths in m, including mirrors.
const prior=[1.08195,1.0472,1.0494,1.14265,1.06395,1.177]
const staged=parse('Unity/Assets/Resources/Afterhours/Cars/Traffic.bytes')
const round=x=>Number(x.toFixed(4))
const report={models:[],slots:[],warnings:[]}
const widths=Object.fromEntries([-1,1].map(side=>[side,Float32Array.from({length:4001},(_,k)=>{
 const x=-330+k/20,near=spaces.filter(s=>s.side===side&&Math.abs(s.x-x)<=2.86)
 return near.length?Math.max(...near.map(s=>s.width)):0
})]))
for(let j=0;j<staged.length;j++){
 const {points,id,spec}=staged[j]
 // Lane sweep uses full-scale traffic beside the divider on both directions.
 // Exact Main Street guides vary with the through lane and turn pocket.
 const halfWidth=Math.max(...points.map(p=>Math.abs(p[0])))
 const bodyWidth=Math.max(...points.filter(p=>p[2]<.86).map(p=>Math.abs(p[0])))
 const hbase=prior[j]
 const centerMargin=Math.min(...route.slice(4,-6).flatMap(([x,a,b])=>[center(x)-a-halfWidth,b-center(x)-halfWidth]))
 const envelope=points.filter(([x,z])=>Math.abs(x)>halfWidth-.24).map(([x,z])=>[x,z])
 let turnMargin=1e3,outer=1e3
 // A segment of constant heading spans curb-to-curb bends; include each
 // car's length, mirror width and direction of travel in the projected test.
 for(let i=4;i<route.length-6;i++)for(const side of [-1,1]){
   const pt=route[i],slot=side<0?1:2
   const a=Math.atan2(route[i+1][slot]-route[i-1][slot],2),s=Math.sin(a),c=Math.cos(a)
   for(const [x,z] of envelope){
     const X=pt[0]+side*(c*z-s*x),Z=pt[slot]+side*(s*z+c*x)
     turnMargin=Math.min(turnMargin,side*(Z-center(X)))
     if(X>=-319.3&&X<=-159){
       const margin=side*(edge(X,side)-Z)-widths[side][Math.round((X+330)*20)]
       outer=Math.min(outer,margin)
     }
   }
 }
 report.models.push({id,width:round(halfWidth*2),below86cm:round(bodyWidth*2),deltaWidth:round(2*(halfWidth-hbase)),centerMargin:round(centerMargin),bendMargin:round(turnMargin),outer:round(outer)})
 assert(halfWidth<=hbase+.003,'staged width increased')
 assert(turnMargin>0,'crosses center on Main Street')
}
for(const {id,x,z,a,u,v,space} of cars){
 const model=staged[id-44],s=Math.sin(a),c=Math.cos(a)
 let curb=1e3,lane=1e3,lowCurb=1e3,lowLane=1e3
 for(const [dx,dz,h] of model.points){
   const X=x+c*dx*u+s*dz*v,Z=z+s*dx*u-c*dz*v
   const d=space.side*(edge(X,space.side)-Z)
   curb=Math.min(curb,d);lane=Math.min(lane,space.width-d)
   if(h<.86){lowCurb=Math.min(lowCurb,d);lowLane=Math.min(lowLane,space.width-d)}
 }
 report.slots.push({slot:space.id,model:id,slotWidth:round(space.width),curb:round(curb),lane:round(lane),lowCurb:round(lowCurb),lowLane:round(lowLane)})
 if(Math.min(curb,lane)<0)report.warnings.push(report.slots.at(-1))
}
assert.equal(report.slots.length,26)
assert.equal(report.warnings.length,0)
assert(report.models.length===6&&report.models.every(m=>m.outer>0))
write(where+'width.json',JSON.stringify(report,null,2)+'\n')
console.table(report.models)
console.log('Main slot count',report.slots.length,'minimum clearances over all vertex heights and below 86 cm',
 ['curb','lane','lowCurb','lowLane'].map(k=>Math.min(...report.slots.map(s=>s[k]))))
console.table(report.warnings)
