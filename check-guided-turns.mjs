// Compare two native Wildwood traces. The older player had no yaw column,
// so measure both path angles identically with 1 m chords every 25 cm.
// The new player also records exact body yaw on each game update.
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {strict as assert} from 'node:assert'
import {createCanvas} from '@napi-rs/canvas'
import rules from '../Unity/Assets/Resources/RoadRules.json' with {type:'json'}
const [baseline='avenues-trip',current='avenues-smooth']=process.argv.slice(2)
const books=baseline==='--books'
const athletics=baseline==='--track'
const beach=baseline==='--beach'
const civic=beach||athletics||books||baseline==='--hall'
const root='Unity/Assets/StreamingAssets/Amherst/'
const index=JSON.parse(read(root+'index.bin')),world=read(root+'world.bin'),paint=read(root+'paint.bin')
const tiles=new Map()
function paved(x,z){
 const i=Math.floor(x/144),j=Math.floor(z/144),key=i+','+j
 if(!tiles.has(key)){
    const [off,n]=index[key],b=inflateSync(world.subarray(off,off+n)),start=4+b.readUInt32LE()
    tiles.set(key,b.subarray(start,start+288*288*4))
 }
 const p=tiles.get(key),k=4*(Math.floor(2*(x-144*i))+288*Math.floor(2*(z-144*j)))
 return Math.abs(p[k]-89)+Math.abs(p[k+1]-86)+Math.abs(p[k+2]-101)<39
}
const angle=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI
const change=(a,b)=>Math.abs((a-b+900)%360-180)
const round=v=>Number(v.toFixed(2))
function trace(name){
 const [head,...lines]=read('output/'+name+'/trip.csv','utf8').trim().split(/\r?\n/)
 const yaw=head.split(',').indexOf('yaw_deg')
 const data=lines.map(line=>line.split(',').map(Number))
 const path=[]
 let m=0,p=data[0]
 for(const q of data){
    const dx=q[0]-p[0],dz=q[1]-p[1],d=Math.hypot(dx,dz)
    assert(d<3,'gap in recording')
    while(d&&path.length*.25<=m+d){
       const f=(path.length*.25-m)/d
       path.push([p[0]+dx*f,p[1]+dz*f])
    }
    p=q;m+=d
 }
 if(beach){
    assert(m>2680&&m<2860)
    assert(Math.hypot(p[0]+431.69,p[1]+2988.85)<1)
 }else if(athletics){
    assert(m>4210&&m<4350)
    assert(Math.hypot(p[0]+64,p[1]-1107.45)<1)
 }else if(books){
    assert(m>3700&&m<4350)
    assert(Math.hypot(p[0]+361.99,p[1]-1593.16)<3)
 }else if(civic){
    assert(m>3950&&m<4100)
    assert(Math.hypot(p[0]+329.29,p[1]-1608.84)<2)
 }else{
    assert(m>2800&&m<2900)
    assert(Math.hypot(p[0]-108.59,p[1]-272.8)<5)
 }
 const misses=[]
 let peak=0,uncovered=0,checks=0
 if(yaw!==-1)for(let i=1;i<data.length;i++){
    const [x,z]=data[i],r=data[i][yaw]*Math.PI/180
    peak=Math.max(peak,change(data[i][yaw],data[i-1][yaw]))
    // Relative to the centre of the car, using the player's actual
    // collision box on level ground. No tire or suspension simulation.
    for(const u of [-.99,.99])for(const v of [-1.97,2.12]){
       const e=x+u*Math.cos(r)+v*Math.sin(r),s=z+u*Math.sin(r)-v*Math.cos(r)
       if(!paved(e,s)){
          if(civic&&!misses.some(a=>Math.hypot(a.x-e,a.z-s)<2))misses.push({x:round(e),z:round(s)})
          uncovered++
       }
       checks++
    }
 }
 function peakTurn(x,z){
    let turn=-1
    for(let k=4;k<path.length-4;k++){
      const p=path[k]
      if(Math.hypot(p[0]-x,p[1]-z)>12)continue
      turn=Math.max(turn,change(angle(path[k-4],p),angle(p,path[k+4])))
    }
    assert(turn>=0)
    return round(turn)
 }
 return {peakTurn,path,misses,summary:{metres:round(m),updates:data.length,
     ...yaw<0?{}:{maxHeadingChangePerUpdate_deg:round(peak),cornerSamples:checks,outsideAsphalt:uncovered}}}
}
if(civic){
 const t=trace(current)
 if(beach){
    const summary={...t.summary,offRoadLocations:t.misses,
      firstTurn:t.peakTurn(649.7,-1088.3),eastPleasant:t.peakTurn(11,-1629),millStreet:t.peakTurn(-431.17,-2922.47),
      metric:'Peak turn between successive 1 m chords within 12 m of the Cherry Lane bend, its exit at East Pleasant and the entrance on Mill Street'}
    console.log(summary)
    write('output/'+current+'/corners.json',JSON.stringify(summary,null,2)+'\n')
    assert(summary.maxHeadingChangePerUpdate_deg<12,'Abrupt rotation on the North Beach drive')
    assert(summary.cornerSamples>0&&summary.outsideAsphalt===0,'Review the route to North Beach')
    process.exit(0)
 }
 if(athletics){
    const summary={...t.summary,offRoadLocations:t.misses,
      firstTurn:t.peakTurn(649.7,-1088.3),schoolApproach:t.peakTurn(175.2,1126.1),
      metric:'Direction change in degrees between 1 m chords within 12 m of the Cherry Lane bend and the school drive'}
    console.log(summary)
    write('output/'+current+'/corners.json',JSON.stringify(summary,null,2)+'\n')
    assert(summary.maxHeadingChangePerUpdate_deg<12,'Abrupt rotation on school drive')
    assert(summary.cornerSamples>0&&summary.outsideAsphalt===0,'Review the school route')
    process.exit(0)
 }
 const summary={...t.summary,offRoadLocations:t.misses,
     [books?'mainApproach':'boltwoodTurn']:books?t.peakTurn(-400.3,1593.7):t.peakTurn(-330.7,1588.7),
     metric:'Largest change in degrees between adjoining 1 m chords within 12 m of Main and '+(books?'North Pleasant':'Boltwood')}
 console.log(summary)
 write('output/'+current+'/corners.json',JSON.stringify(summary,null,2)+'\n')
 assert(summary.maxHeadingChangePerUpdate_deg<12,'Abrupt rotation downtown')
 assert(summary.cornerSamples>0&&summary.outsideAsphalt===0,'Review the downtown route')
 process.exit(0)
}
const old=trace(baseline),now=trace(current)
const checks=[['Cherry Lane loop',649.7,-1088.3],['Emily to Sheerman',273.9,-1295.1],['East Pleasant to Strong',-160.3,187.1]]
const turns=checks.map(([name,x,z])=>({name,before:old.peakTurn(x,z),after:now.peakTurn(x,z)}))
const output='output/'+current+'/'
const report={metric:'Largest direction change in degrees between 1 m chords within 12 m of each junction',baseline:old.summary,current:now.summary,turns}
console.log(report)
write(output+'corners.json',JSON.stringify(report,null,2)+'\n')
const canvas=createCanvas(1736,905),g=canvas.getContext('2d')
const ink='#153539',light='#f6f3e9',orange='#ffab71',mint='#74ebcc'
g.fillStyle=light;g.fillRect(0,0,1736,905)
function label(s,x,z,size,weight='normal',color=ink,align='left'){
 g.textAlign=align;g.font=weight+' '+size+'px Arial';g.fillStyle=color;g.fillText(s,x,z)
}
label('AMHERST    /    THE LONG WAY HOME',52,51,20,'bold','#b84627')
label('Turning toward Wildwood',52,120,56,'bold')
function line(pts,col,w,dashed=false){
 g.beginPath();for(const p of pts)g.lineTo(...p)
 g.lineWidth=w;g.strokeStyle=col;g.setLineDash(dashed?[13,9]:[]);g.stroke();g.setLineDash([])
}
for(let [i,text] of ['Previous ride','Updated ride'].entries()){
 const x=1171+i*270
 g.fillStyle=ink;g.fillRect(x,71,242,58)
 line([[x+17,100],[x+71,100]],i?mint:orange,6,!i)
 label(text,x+86,108,21,'bold',light)
}
for(const [i,[name,x,z]] of checks.entries()){
 const x0=Math.floor(x)-15,z0=Math.floor(z)-15,u=52+i*550,v=176
 const scale=17.6,project=([a,b])=>[u+(a-x0)*scale,v+(b-z0)*scale]
 g.save();g.beginPath();g.rect(u,v,528,528);g.clip()
 for(let j=0;j<60;j++)for(let k=0;k<60;k++){
    g.fillStyle=paved(x0+(k+.5)/2,z0+(j+.5)/2)?'#35494e':'#a1b8a0'
    g.fillRect(u+k*8.8,v+j*8.8,9.8,9.8)
 }
 for(let [a,b,start,length]of rules.index){
    if(Math.abs(a*144+72-x)>110||Math.abs(b*144+72-z)>110)continue
    for(let k=start;k<start+length;k+=13){
       if(paint[k]>1)continue
       g.fillStyle=paint[k]?'#d9af59':'#a6b4af'
       g.beginPath()
       for(let t=k+1;t<k+13;t+=4)g.lineTo(...project([a*144+paint.readUInt16LE(t)/400-4,b*144+paint.readUInt16LE(t+2)/400-4]))
       g.closePath();g.fill()
    }
 }
 line(now.path.map(project),ink,15);line(now.path.map(project),mint,9)
 line(old.path.map(project),orange,4,true)
 g.restore()
 label(name,u,755,29,'bold')
 label(turns[i].before+'°  →  '+turns[i].after+'°',u,797,27)
}
label('Peak change in direction over adjoining 1 m segments. North is up. Each square spans 30 m.',52,866,23)
label('© OpenStreetMap contributors',1684,866,19,'normal',ink,'right')
write(output+'corners.png',canvas.toBuffer('image/png'))
assert(turns.every(row=>row.after<row.before*.6),'A sharp corner remains')
assert(now.summary.maxHeadingChangePerUpdate_deg<12,'Abrupt rotation on the guided drive')
assert(now.summary.cornerSamples>0&&now.summary.outsideAsphalt===0,'Review car placement on the school route')
