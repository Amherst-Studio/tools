// Extra physical checks on a real windowed trip. The 3 m interpolation in
// graded-height reads the signed player's matching elevation corrections.
import {height} from './graded-height.mjs'
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {strict as assert} from 'node:assert'
import {islands,corners,coreRadius,hub,apronRadius} from './triangle-plan.mjs'
import {inside,project} from '../src/geo.js'
import rules from '../Unity/Assets/Resources/RoadRules.json' with {type:'json'}
const dir='output/'+process.argv[2]+'/'
const rows=read(dir+'trip.csv','utf8').trim().split(/\r?\n/).slice(1).map(t=>t.split(',').map(Number))
const boundaries=[...corners,...islands.map(p=>[...p,p[0]])]
const flat=islands.map(p=>p.flat())
const posts=rules.bars.filter(row=>row[9]<=-11).flatMap(([x,z,u,v,,,,,,,s,,r,...other])=>
 [[x+u*s-v*r,z+v*s+u*r],...(other.length?[other]:[])])
assert.equal(posts.length,7)
let nearest=Infinity,curb=Infinity,highest=-1e3,lowest=1e3,grade=0,kink=0,roll=0,previous,sampled=[],d=0
for(const row of rows){
 const [x,z]=row,yaw=row[15]*Math.PI/180,c=Math.cos(yaw),s=Math.sin(yaw)
 const h=height(x,z)
 if(previous)d+=Math.hypot(x-previous[0],z-previous[1])
 previous=row
 if(!sampled.length||d-sampled.at(-1).d>=1)sampled.push({d,h})
 if(Math.hypot(x-hub[0],z-hub[1])>46)continue
 highest=Math.max(highest,h);lowest=Math.min(lowest,h)
 for(const [u,v] of posts){
   const a=Math.abs((u-x)*c+(v-z)*s),b=Math.abs((u-x)*s-(v-z)*c)
   nearest=Math.min(nearest,Math.hypot(Math.max(0,a-1.07),Math.max(0,b-2.46))-.055)
 }
 for(const forward of [1.4857,-1.313]){
   let sum=0
   for(const side of [-.975,.975]){
      const X=x+c*side+s*forward,Z=z+s*side-c*forward
      sum+=Math.sign(side)*height(X,Z)
      assert(flat.every(poly=>!inside(X,Z,poly)))
      curb=Math.min(curb,Math.hypot(X-hub[0],Z-hub[1])-apronRadius)
      for(const path of boundaries)for(let j=1;j<path.length;j++){
         const [x,z]=path[j-1],[a,b]=path[j]
         curb=Math.min(curb,project(X,Z,{x,z},{x:a,z:b}).d)
      }
   }
   roll=Math.max(roll,Math.abs(sum)/1.95)
 }
}
let last
for(let i=1;i<sampled.length;i++){
   const a=sampled[i-1],b=sampled[i],g=(b.h-a.h)/(b.d-a.d)
   grade=Math.max(grade,Math.abs(g))
   if(last!==undefined)kink=Math.max(kink,Math.abs(g-last))
   last=g
}
const report={frames:rows.length,length:d,nearbyHeightSpan:highest-lowest,minWheelCentreGap:curb,
 minYieldPoleBodyGap:nearest,maxGradePercent:grade*100,maxGradeChangePerSample:kink,maxCrossSlopePercent:roll*100}
write(dir+'elevation.json',JSON.stringify(report,null,2)+'\n')
console.log(report)
assert(d>380&&curb>.15&&nearest>0&&grade<.1&&roll<.1)
