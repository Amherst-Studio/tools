// Check recorded frame dimensions and real Update motion independently
// from the assertions in the Unity player. No GPU or decoding required.
import assert from 'node:assert/strict'
import {readFileSync,openSync,readSync,closeSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
const base=process.argv[2]
assert(base,'Pass the recorded output folder')
const text=readFileSync(join(base,'route.csv'),'utf8').trim().split(/\r?\n/)
const start=text.shift().split(',')
assert.equal(start.length,14)
const samples=text.map((line,i)=>{
 const a=line.split(',').map(Number)
 assert(a.length===14&&a[0]===i&&a.every(Number.isFinite),'bad route row '+i)
 return a
})
const frames=join(base,'frames')
const files=readdirSync(frames).filter(x=>/^[0-9]+\.jpg$/i.test(x)).sort()
assert.equal(samples.length,files.length)
function jpeg(file){
 const fd=openSync(file,'r')
 const buf=Buffer.alloc(1024)
 try{assert.equal(readSync(fd,buf,0,buf.length,0),buf.length)}finally{closeSync(fd)}
 assert.equal(buf.readUInt16BE(),0xffd8)
 for(let k=2;k<buf.length-9;k+=2+buf.readUInt16BE(k+2)){
   assert.equal(buf[k],255,'invalid JPG segment')
   if([192,193,194].includes(buf[k+1]))return [buf.readUInt16BE(k+7),buf.readUInt16BE(k+5)]
 }
 throw Error('no dimensions in '+file)
}
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x))
const radians=Math.PI/180
function ease(a,b,x){const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u)}
function pan(d){return radians*(6-73*ease(2.3,9.1,d)+38*ease(10.9,15.8,d)-52*ease(17.6,24.9,d))}
// Mono serializes these three-digit world coordinates with seven
// significant digits even under F5. A displayed 158.54470 therefore
// identifies a small interval of Float32s. Carry only complete chains
// consistent with every recorded step, keeping the original angle and
// stride checks on each candidate. Also report uncorrected CSV error.
const possible=v=>{
 const f=Math.fround(v),unit=2**(Math.floor(Math.log2(Math.abs(v)))-23)
 return Array.from({length:17},(_,i)=>f+(i-8)*unit).filter(n=>Math.abs(v-n)<.00005001)
}
let positions=[],rawHeadingError=0
function chain(i,x,z,step,bearing){
 const next=[]
 let best=Infinity
 for(const X of possible(x))for(const Z of possible(z)){
   if(!i){next.push([X,Z]);continue}
   for(const [A,B]of positions){
     const dist=Math.hypot(X-A,Z-B)
     if(Math.abs(dist-step)>.0000051)continue
     const error=step===0?0:Math.abs(wrap(Math.atan2(X-A,B-Z)-bearing))
     if(error>=.1*radians)continue
     next.push([X,Z]);best=Math.min(best,error)
   }
 }
 assert(next.length>0,'no continuous Float32 trajectory at '+i)
 positions=[...new Map(next.map(p=>[p.join(),p])).values()]
 return i?best:0
}
let yaw=6*radians,headingError=0,gazeError=0,trackingError=0,peakYawStep=0
let distance=0,rises=0,peak=0,motion=0,first=Infinity,middle=Infinity,arm=10
for(const row of samples){
 const [i,x,z,y,lift,u,v,h,length,step,bearing,look,foot,crown]=row
 assert.equal(files[i],String(i).padStart(4,'0')+'.jpg')
 assert.deepEqual(jpeg(join(frames,files[i])),[1920,1080])
 const [,a,b,c,,d,e,f]=samples[Math.max(0,i-1)]
 const advance=Math.hypot(x-a,z-b)
 headingError=Math.max(headingError,chain(i,x,z,step,bearing))
 const moving=i>=15&&i<samples.length-25
 assert(Math.abs(step-(moving?1.63/30:0))<.00035,'stride at '+i)
 if(distance>4.6)assert(lift>.009)
 // Signed angular offsets are radians. The commanded view is heading
 // plus gaze. The rendered arm lags by the normal walking camera filter.
 const desired=bearing+look
 const actual=Math.atan2(x-u,v-z)
 if(moving)rawHeadingError=Math.max(rawHeadingError,Math.abs(wrap(Math.atan2(x-a,b-z)-bearing)))
 gazeError=Math.max(gazeError,Math.abs(wrap(desired-pan(distance))))
 trackingError=Math.max(trackingError,Math.abs(wrap(actual-yaw-wrap(desired-yaw)*(1-Math.exp(-19/30)))))
 peakYawStep=Math.max(peakYawStep,Math.abs(wrap(actual-yaw)))
 yaw=actual
 if(y-c>.055)rises++
 assert(foot>.04&&crown<.96&&crown>foot)
 peak=Math.max(peak,Math.abs(y-c))
 motion=Math.max(motion,Math.hypot(u-d,v-e,h-f))
 arm=Math.min(arm,length)
 first=Math.min(first,Math.hypot(x-151.78501,z+414.84988))
 middle=Math.min(middle,Math.hypot(x-150.10875,z+404.11883))
 distance+=advance
}
const [,x,z,y]=samples.at(-1)
assert(rises===2&&Math.abs(y-13.317)<.002&&Math.hypot(x-145.76825,z+415.84241)<.55)
assert(motion<.15&&arm>3.09&&peak<.18&&distance>27&&distance<27.5)
assert(first<.4&&middle<.4)
const degrees=v=>+(v/radians).toFixed(5)
assert(headingError<.1*radians&&gazeError<.08*radians&&trackingError<.02*radians&&peakYawStep<1.5*radians)
const report={rawHeadingErrorDeg:degrees(rawHeadingError),minHeadingErrorDeg:degrees(headingError),gazeErrorDeg:degrees(gazeError),trackingErrorDeg:degrees(trackingError),peakYawStepDeg:degrees(peakYawStep),frames:samples.length,seconds:samples.length/30,distance,rises,peak,motion,arm,first,middle,x,z,y}
if(process.argv[3]){
 const other=readFileSync(join(process.argv[3],'route.csv'),'utf8').trim().split(/\r?\n/).slice(1)
 assert.equal(other.length,samples.length,'repeat frame count')
 let player=0,camera=0,heading=0,gaze=0,view=0
 other.forEach((line,i)=>{
   const b=line.split(',').map(Number),a=samples[i]
   assert(b.length===14&&b[0]===i&&b.every(Number.isFinite))
   player=Math.max(player,Math.hypot(a[1]-b[1],a[2]-b[2],a[3]-b[3]))
   camera=Math.max(camera,Math.hypot(a[5]-b[5],a[6]-b[6],a[7]-b[7]))
   heading=Math.max(heading,Math.abs(wrap(a[10]-b[10])))
   gaze=Math.max(gaze,Math.abs(wrap(a[11]-b[11])))
   view=Math.max(view,Math.abs(wrap(a[10]+a[11]-b[10]-b[11])))
 })
 report.repeat={playerMetres:player,cameraMetres:camera,headingDeg:degrees(heading),gazeDeg:degrees(gaze),viewDeg:degrees(view)}
 assert(player<.001&&camera<.001&&heading<.001&&gaze<.001&&view<.001,JSON.stringify(report.repeat))
}
console.log(JSON.stringify(report,null,2))
