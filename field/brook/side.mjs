// From project root. No captures, launches, cache writes or evidence edits.
// side.mjs --control reproduces the successful Linden/LindenPond controls.
import {readFileSync as read,readdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {createCanvas,loadImage} from '@napi-rs/canvas'
const [prefix='output/brookside-release',suffix='LindenBrookside']=process.argv.slice(2)
const base=prefix==='--control',test=!base
const controls={traffic:'output/linden-release-traffic',cast:'output/linden-release-cast',pond:'output/linden-pond-pond'}
const dir=k=>base?controls[k]:prefix+'-'+k
const file=f=>read(f,'utf8')
const expected=(k,keys)=>{for(const word of keys)assert(log[k].includes('AMHERST '+word),word)}
const one=(k,re)=>{const m=log[k].match(re); assert(m,'Missing '+re); return m.slice(1).map(Number)}
const log={}
assert(base||/^output\/[-\w]+$/.test(prefix)&&/^LindenBrookside\w*$/.test(suffix))
for(const k of Object.keys(controls)){
 const app=base?k==='pond'?'LindenPond':'Linden':suffix
 const d=dir(k),full=file(d+'/game.log'),lines=log[k]=file(d+'/run.txt')
 assert(full.includes('/Amherst '+app+'.app/Contents/Resources/Data/Managed'),d)
 assert(!/Exception:|Shader error:|^ERROR: Shader|AMHERST failed|AMHERST FilteredPaint fallback|AMHERST cast fault/im.test(full),d)
 assert.equal(lines.trim(),full.split(/\r?\n/).filter(s=>s.startsWith('AMHERST')).join('\n').trim(),d)
 assert(lines.includes('Metal 1920x1080 offscreen='+(k==='pond'?'False vsync=1':'True vsync=0')+' pipeline=ValleyHDRP'),d)
 const png=d=>readdirSync(d).filter(s=>s.endsWith('.png')).sort()
 const list=png(d),required=png(controls[k])
 assert.equal(required.length,{traffic:2,pond:7,cast:54}[k])
 for(const name of required)assert(list.includes(name),'missing '+d+'/'+name)
 assert.equal(new Set(list.map(s=>createHash('sha256').update(read(d+'/'+s)).digest('hex'))).size,list.length,'duplicate capture '+d)
}
execFileSync(process.execPath,['scripts/check-captures.mjs',...Object.keys(controls).map(k=>dir(k).slice(7))],{stdio:'inherit'})
// Each sampled image below is read from the original 1080p frame. 
const ctx=createCanvas(1920,1080).getContext('2d')
async function shot(k,id,d=dir(k)){
 const img=await loadImage(d+'/'+id+'.png')
 assert.deepEqual([img.width,img.height],[1920,1080])
 ctx.drawImage(img,0,0)
 return ctx.getImageData(0,0,1920,1080).data
}
function region(image,x,y,w,h,select){
 let n=0,X=0,Y=0
 for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
  const p=(j*1920+i)*4
  if(select(image[p],image[p+1],image[p+2],p)){n++;X+=i;Y+=j}
 }
 return {n,x:Math.round(X/n),y:Math.round(Y/n)}
}
function changed(a,b,x,y,w,h){
 return region(a,x,y,w,h,(r,g,v,p)=>Math.max(Math.abs(r-b[p]),Math.abs(g-b[p+1]),Math.abs(v-b[p+2]))>24).n
}
expected('traffic',['Pine Street traffic passed in both directions'])
const rows=file(dir('traffic')+'/linden-traffic.csv').trim().split(/\r?\n/)
assert.equal(rows.shift(),'step,frame,x,z,step_m,yaw_delta_deg,side_m,wheel_m,velocity,station_error_m')
assert.equal(rows.length,72)
const paths=[]
for(const s of [1,-1]){
 const path=rows.map(r=>r.split(',').map(Number)).filter(r=>r[0]===s)
 paths.push(path)
 assert.equal(path.length,36)
 let roll=0,first=0,angle=0,bend=0,yaw=0
 for(const [i,r] of path.entries()){
   const [,frame,x,z,step,turn,side,wheel,speed,err]=r
   assert(r.length===10&&r.every(Number.isFinite)&&frame===i&&1.04<side&&side<1.89&&0<=err&&err<.009)
   assert(0<=step&&step<.46&&turn>=0&&turn<2.2&&speed>0)
   yaw+=turn
   if(i){
    const dx=x-path[i-1][2],dz=z-path[i-1][3],d=Math.hypot(dx,dz)
    assert(d>.16&&Math.abs(step-d)<.0011&&s*dx>.16)
    roll+=d
    const direction=Math.atan2(dz,dx)*180/Math.PI
    if(i===1)first=direction
    else bend=Math.max(bend,Math.abs(direction-angle))
    angle=direction
   }
   assert(Math.abs(roll-wheel)<.001)
 }
 assert(s*(first-angle)>25&&s*(first-angle)<34&&yaw>28&&yaw<32)
 if(test){
  const [mismatch,stepChange]=one('traffic',new RegExp('AMHERST Pine lane speed '+s+' mismatch=([.0-9]+)m/s step=([.0-9]+)m/s'))
  let integrated=0,peak=0,accel=0,odom=0
  for(let i=1;i<path.length;i++){
   const prev=path[i-1],r=path[i]
   integrated+=prev[8]/30
   odom=Math.max(odom,Math.abs(integrated-r[7]))
   peak=Math.max(peak,Math.abs(r[4]*30-prev[8]))
   if(i>=2)accel=Math.max(accel,Math.abs((r[4]-prev[4])*30))
  }
  console.log('Pine lane speed',s,{mismatch,stepChange,peak,accel,odom})
  assert(peak<.03&&mismatch<.03&&stepChange<.16&&accel<.16&&odom<.009,'Pine movement drift '+s)
  // Step is reported to 10 microns, speed to .0001 m/s, peak to .0001 m/s.
  assert(Math.abs(peak-mismatch)<.0003&&Math.abs(accel-stepChange)<.0004,'Pine trace and log disagree')
 }
 const img=await shot('traffic',s>0?'linden-east':'linden-west')
 const car=region(img,731,514,351,85,(r,g,b)=>r>40&&r>g*1.5&&r>b*1.25)
 assert(car.n>700&&Math.abs(car.x-(s>0?810:962))<39,'missing car in lane '+s)
 console.log('Pine',s,'red body',car,'wheel m',roll.toFixed(3),'net position turn',(first-angle).toFixed(2),'peak segment bend',bend.toFixed(2),'deg, body yaw max',Math.max(...path.map(r=>r[5])))
}
const gap=Math.min(...paths[0].flatMap(a=>paths[1].map(b=>Math.hypot(a[2]-b[2],a[3]-b[3]))))
assert(gap>2.75&&gap<3.35,'opposing traces overlap or drift')
console.log('Closest opposite traces, m',gap.toFixed(4))
if(test){
 expected('traffic',['Eastman queue passed'])
 const queue=file(dir('traffic')+'/eastman-queue.csv').trim().split(/\r?\n/)
 assert.equal(queue.shift(),'frame,aspect,front_to_line,rear_to_line,gap,front_mps,rear_mps,rear_decel,rear_brake')
 assert.equal(queue.length,322)
 let last=12,first=0,peak=0,minGap=Infinity,stopped=0,held=0,departure=0
 for(const [i,line] of queue.entries()){
  const r=line.split(',').map(Number)
  const [frame,lamp,front,rear,space,a,b,decel,braking]=r
  assert(r.length===9&&r.every(Number.isFinite)&&frame===i&&lamp===(i<210?0:2)&&[0,1].includes(braking))
  assert(Math.abs(space+front-rear)<.0002&&Math.abs(decel-30*(last-b))<.0032&&a>=0&&b>=0,'inconsistent gap or deceleration '+i)
  if(decel>.25){assert(braking===1);if(!first)first=space}
  if(i<210){
   assert(front>2.7&&front<3.2&&a===0)
   if(b===0&&braking)stopped++
   held=space
  }
  peak=Math.max(peak,decel);minGap=Math.min(minGap,space);last=b;departure=-rear
 }
 console.log('Eastman queue',{first,peak,minGap,held,stopped,departure,last})
 assert(first>29&&peak<4.3&&minGap>7&&held<7.6&&stopped>=10&&departure>4&&last>7)
 const [signal]=one('traffic',/AMHERST Eastman lane speed mismatch=([.\d]+)m\/s/)
 const [lastFrame,splitFrame]=[316,317].map(i=>queue[i].split(',').map(Number))
 const split=(lastFrame[2]-splitFrame[2])*30
 console.log('Eastman split 317, m/s',{signal,split,expected:lastFrame[5]})
 assert(signal<.03&&Math.abs(split-lastFrame[5])<.10,'speed jump at Eastman split')
 await shot('traffic','eastman-queue')
}
expected('cast',['cast target offscreen fixed step 60','cast passed 3 adults 2 vehicles 6 pairings 12 gait tests 2 drives'])
const coverage=JSON.parse(file(dir('cast')+'/review/coverage.json'))
for(const [key,value]of Object.entries({target:'offscreen',seated:12,standing:6,strides:12,drives:2,inspected:5,rimChecks:2,doorContacts:2,faults:[],missing:[],wrongSize:[]}))assert.deepEqual(coverage[key],value,key)
assert(coverage.captures>=53)
for(const car of ['coupe','gt']){
 const [travel,speed,steer,contact,degrees,pivot,reverse,stop]=one('cast',new RegExp('AMHERST cast driving '+car+' travel=(\\S+) speed=(\\S+) steer=(\\S+) contacts=(\\S+) minimumWheelRotation=(\\S+) maxPivotError=(\\S+) reverse=(\\S+) stopped=(\\S+)'))
 assert(travel>1&&speed>3.15&&steer>1&&contact===4&&degrees>90&&pivot<.055&&reverse<-.18&&Math.abs(stop)<.2)
 const [arc,error,grip]=one('cast',new RegExp('AMHERST cast steering '+car+' sweep=(\\S+) error=(\\S+) maxKnuckle=(\\S+)'))
 assert(arc>10&&error<.25&&grip<.09)
 const lamps=[]
 for(const mode of ['moving','brake','reverse']){
   const img=await shot('cast',mode+'-'+car)
   lamps.push([730,960].map(x=>region(img,x,744,230,158,(r,g,b)=>r>205&&r>2*g&&r>2*b).n))
 }
 console.log(car,'lit red pixels left/right moving, braking, reversing',lamps)
 for(const i of [0,1])assert(lamps[1][i]>Math.max(lamps[0][i],lamps[2][i])+80,'brake light missing '+car+' '+i)
}
if(test)for(const car of ['gt','coupe']){
 const [frames,pivot,angle,roll,disc,turn,split]=one('cast',new RegExp('AMHERST cast calipers '+car+' frames=(\\S+) pivot=(\\S+) angle=(\\S+) roll=(\\S+) disc=(\\S+) minTurn=(\\S+) minSplit=(\\S+)'))
 assert(frames>=87&&pivot<.0015&&angle<.35&&roll<.25&&disc<.25&&turn>1&&split>150,car+' brake hardware')
 const area=car==='gt'?[520,120,880,850]:[1040,330,210,340]
 const caliper=region(await shot('cast','wheel-'+car),...area,(r,g,b)=>r>88&&r>1.7*g&&r>1.6*b)
 console.log(car,'brake hardware',{frames,pivot,angle,roll,disc,turn,split,caliper})
 assert(caliper.n>100,car+' absent or dim red caliper, pixels='+caliper.n)
}
expected('pond',['both skips passed 5 and 7','pond skip tour passed','beach approach 41 steps around','skip timing, retry, timeout and records passed'])
const journal=await shot('pond','skip-journal'),done=await shot('pond','skip-complete')
const record=changed(journal,done,1040,826,172,58)
const stage=changed(await shot('pond','skip-aim'),await shot('pond','skip-score'),690,911,548,100)
console.log('Journal record and HUD changes',record,stage)
assert(record>12&&stage>1500,'score fields not visually updated')
if(test){
 const [sweep,pose,launch,rest]=one('pond',/AMHERST third person stone passed sweep=(\S+) m weight=([.\d]+)\/([.\d]+)\/([.\d]+)/)
 assert(sweep>.35&&pose>.92&&launch>.92&&rest===0)
 const aim=await shot('pond','skip-windup'),release=await shot('pond','skip-throw'),follow=await shot('pond','skip-follow')
 // Unity projects from bottom left. PNG pixels start at the upper left.
 const [gap,x,y,z]=one('pond',/AMHERST stone finger release wristGap=([.\d]+) m screen=\(([.\d]+),\s*([.\d]+),\s*([.\d]+)\)/)
 assert(gap>.10&&gap<.20&&z>0&&x>960&&x<1280&&y>320&&y<790,'wrist-to-fingers distance or screen point')
 const marker=region(release,Math.round(x)-10,Math.round(1080-y)-10,21,21,(r,g,b)=>r>200&&g>155&&b<175&&r-b>60)
 const residual=Math.hypot(marker.x+.5-x,marker.y+.5-(1080-y))
 console.log('Finger launch',{gap,x,y,z,marker,residual})
 assert(marker.n>=10&&residual<=3,'visible stone failed to align with fingertips')
 const right=changed(aim,release,956,350,279,308),settle=changed(release,follow,956,350,279,308)
 console.log('Wrist sweep m',sweep,'right shoulder region change',right,settle)
 assert(right>500&&settle>500,'third-person movement missing')
}
console.log(base?'Linden and LindenPond controls reproduced.':'Signed replay evidence verified for '+suffix+'. Inspect actual gestures and moving cars separately.')


