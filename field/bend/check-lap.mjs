// Compare the actual keyboard replay on the closed street, including
// captures at the entrance and the east and south driveways. The 60 Hz
// replay fixes simulation time. Wall time is not an FPS benchmark.
import {readFileSync as read} from 'node:fs'
import assert from 'node:assert/strict'
import {createCanvas,loadImage} from '@napi-rs/canvas'
const [key]=process.argv.slice(2)
assert(key,'--control or output/bend-release')
const old=key==='--control'
const gables=key==='output/gables-release'
const hawthorn=key==='output/hawthorn-release'
const paths=hawthorn?['output/gables-release-shots',key+'-shots']:gables?['output/bend-release-shots',key+'-shots']:old?['output/porchlight-shots','output/stroll-fix-shots']:['output/stroll-fix-shots',key+'-shots']
const apps=hawthorn?['Gables','Hawthorn']:gables?['Bend','Gables']:old?['Porchlight','Streetside']:['Streetside','Bend']
function table(file){
 const [head,...rows]=read(file,'utf8').trim().split(/\r?\n/)
 const cols=head.split(',')
 return rows.map(row=>Object.fromEntries(row.split(',').map((v,i)=>[cols[i],Number(v)])))
}
const [a,b]=paths.map((path,i)=>{
 const log=read(path+'/game.log','utf8')
 assert(log.includes('/Amherst '+apps[i]+'.app/Contents/Resources/Data/Managed'))
 assert(/AMHERST device .* Metal 1920x1080 offscreen=True/.test(log))
 assert(log.includes('AMHERST wheel replay passed')&&log.includes('AMHERST Eastbank 4571 clockwise HUD=False'))
 assert(!/AMHERST failed|Unhandled Exception|Shader error:|^ERROR: Shader|Exception:/m.test(log))
 const controls=table(path+'/controls.csv'),steps=table(path+'/replay.csv')
 assert.equal(controls.length,steps.length)
 assert.equal(steps.length,1633)
 const samples=controls.map((c,i)=>{
   assert.equal(c.update,i+1);assert.equal(c.contacts,4)
   const s=steps[i]
   assert(s.edge_m>0&&Math.abs(s.motion_ms-1000/60)<.001)
   return [c.gas_key,c.steer_key,c.space,c.progress_m,c.cross_track_m,c.front_deg,s.east,s.south,s.yaw_deg,s.speed_mps,s.edge_m]
 })
 return samples
})
for(let i=0;i<a.length;i++)assert.deepEqual(b[i],a[i],'Different input, path or dynamics at update '+(i+1))
const w=1920,h=1080,ctx=createCanvas(w,h).getContext('2d')
async function capture(path,id){
 const im=await loadImage(read(path+'/'+id+'.png'))
 assert.equal(im.width,w);assert.equal(im.height,h)
 ctx.drawImage(im,0,0)
 return ctx.getImageData(0,0,w,h).data
}
const shots=[42,116,150,158,165,171,176,189].map(m=>'drive-'+m).concat('arrival')
const summary=[]
for(const id of shots){
 const [A,B]=await Promise.all(paths.map(dir=>capture(dir,id)))
 let mean=0,changed=0
 for(let i=0;i<A.length;i+=4){
   const diff=Math.max(Math.abs(A[i]-B[i]),Math.abs(A[i+1]-B[i+1]),Math.abs(A[i+2]-B[i+2]))
   mean+=diff;changed+=diff>15
 }
 const m=mean/(w*h),p=changed/(w*h)
 summary.push({id,mean:+m.toFixed(3),p15:+p.toFixed(5)})
 assert(p<.06&&m<5,'Review driving view '+JSON.stringify(summary.at(-1)))
}
console.table(summary)
console.log('Matched clockwise updates at CSV precision',a.length,'minimum recorded edge clearance m',Math.min(...b.map(q=>q.at(-1))))

