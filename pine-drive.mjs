// Read release captures locally. The world track uses geometry only, never
// the timing of a run interrupted by diagnostic image readbacks.
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {height} from './graded-height.mjs'
import map from './map-native.mjs'
const pack='Amherst.app/Contents/Resources/Data/StreamingAssets/Amherst/'
const {roads}=JSON.parse(read(pack+'routes.bin')),data=read(pack+'world.bin')
const idx=JSON.parse(read(pack+'index.bin'))
const tiles=new Map()
function asphalt(x,z){
 const i=Math.floor(x/144),j=Math.floor(z/144),key=i+','+j
 if(!tiles.has(key)){
   const [start,len]=idx[key],buf=inflateSync(data.subarray(start,start+len))
   tiles.set(key,buf.subarray(4+buf.readUInt32LE()))
 }
 const k=(Math.floor((x-i*144)*2)+288*Math.floor((z-j*144)*2))*4
 const a=tiles.get(key)
 return Math.abs(a[k]-89)+Math.abs(a[k+1]-86)+Math.abs(a[k+2]-101)<39
}
const rounded=x=>+x.toFixed(2)
// terrain.mjs subtracts this height for local transforms. The graph and
// captions use approximate road elevations in the source reference frame.
const elevation=(x,z)=>rounded(height(x,z)+95)
const out='output/pine-study/'
const report={}
function track(id,key,expected){
 const dir='output/'+key+'/',log=read(dir+'run.txt','utf8')
 const data=read(dir+'travel.csv','utf8').trim().split(/\r?\n/),header=data.shift()
 assert(header.endsWith('yaw_deg,speed_mps,edge_m'))
 assert(log.includes('offscreen=True')&&log.includes('drive passed '+expected+' gates'))
 const samples=data.map(row=>row.split(',').map(Number))
 const gates=[...log.matchAll(/AMHERST gate (\d+) at \(([^,]+), ([^)]+)\) on (.+)/g)]
 assert.equal(gates.length,expected)
 const points=[],photos=[],bad=[]
 let distance=0,last=0,peak=0,step=0,miss=0,sideMisses=0
 for(let i=0;i<samples.length;i++){
    const a=samples[i],b=samples[Math.max(0,i-1)]
    const [x,z]=a,ds=Math.hypot(x-b[0],z-b[1])
    distance+=ds
    peak=Math.max(peak,Math.abs(((a[15]-b[15]+540)%360)-180))
    step=Math.max(step,ds)
    a.push(distance)
    const rad=a[15]*Math.PI/180
    for(let s of [0,-.78,.78]){
       if(!asphalt(x+s*Math.cos(rad),z+s*Math.sin(rad))){
          if(!s)miss++
          else sideMisses++
          if(bad.length<6)bad.push([i,x,z,s])
       }
    }
    if(!i||distance-last>3||i===samples.length-1){
        points.push([x,z,rounded(distance),elevation(x,z)])
        last=distance
    }
 }
 const end=samples.at(-1)
 const add=(img,row,street='')=>{
    const file=img+'.png'
    const buf=read(dir+file)
    assert.equal(buf.readUInt32BE(16),1920)
    assert.equal(buf.readUInt32BE(20),1080)
    photos.push([img,row[0],row[1],rounded(row[18]),Math.round(row[15]),street,elevation(row[0],row[1])])
 }
 add('departure',samples[0])
 let start=0
 for(const [,n,x,z,name]of gates){
    const at=samples.findIndex((a,i)=>i>=start&&Math.hypot(a[0]-Number(x),a[1]-Number(z))<.05)
    assert(at>=start,'gate position '+n)
    add('gate-'+n,samples[at],name)
    start=at+1
 }
 add('arrival',end)
 assert(end[16]===0&&step<1.45)
 const result={samples:samples.length,metres:rounded(distance),gates:gates.length,stopped:end[16]===0,maxDisplacement:rounded(step),maxTurnPerSample:rounded(peak),centerMisses:miss,sideMisses,examples:bad}
 console.log(id,JSON.stringify(result))
 assert.equal(miss+sideMisses,0,'review unpaved track samples on '+id)
 report[id]=result
 return {dir:key,points,photos}
}
const routes={}
const prefix=process.argv.find(s=>s.startsWith('--prefix='))?.slice(9)||'pine-mac'
assert(/^[a-zA-Z0-9_-]+$/.test(prefix))
const early=process.argv.includes('--earlier')
for(const [id,name,n,old,m]of [['pond','pond',17,'pond',11],['west','west',9,'trip',7],['state','state',5,'state',4]]){
 if(!process.argv.includes('--'+id)&&process.argv.some(s=>['--pond','--west','--state'].includes(s)))continue
 routes[id]=early?track(id,'pine-'+old,m):track(id,prefix+'-'+name,n)
}
if(early||Object.keys(routes).length!==3)process.exit(0)
const near=p=>p.some((x,i)=>i%2===0&&x>=-1790&&x<=1250&&p[i+1]>=-3450&&p[i+1]<=-480)
const street=roads.filter(([,t,p])=>t>=0&&near(p)).map(([,t,p])=>[t,p])
const land=map.areas.filter(([k,p])=>['lake','park','farm','field'].includes(k)&&near(p))
const destination=prefix==='pine-mac'?out:'output/'+prefix+'/'
write(destination+'trips.json',JSON.stringify(report,null,2)+'\n')
write(destination+'route.js','const trips='+JSON.stringify({routes,street,land})+'\n')
