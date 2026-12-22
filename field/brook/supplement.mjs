// From project root. No captures, launches, cache writes or evidence edits.
// check.mjs --control reproduces the successful Linden/LindenPond controls.
import {readFileSync as read,readdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {createCanvas,loadImage} from '@napi-rs/canvas'
const [prefix='output/brook-release',suffix='LindenBrook']=process.argv.slice(2)
const base=prefix==='--control',test=!base
const controls={traffic:'output/linden-release-traffic',cast:'output/linden-release-cast',pond:'output/linden-pond-pond'}
const dir=k=>base?controls[k]:prefix+'-'+k
const file=f=>read(f,'utf8')
const expected=(k,keys)=>{for(const word of keys)assert(log[k].includes('AMHERST '+word),word)}
const one=(k,re)=>{const m=log[k].match(re); assert(m,'Missing '+re); return m.slice(1).map(Number)}
const log={}
assert(base||/^output\/[-\w]+$/.test(prefix)&&/^LindenBrook\w*$/.test(suffix))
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
// Independent diagnostics. Does not substitute for the strict GT bright-red threshold.
const gt=await shot('cast','wheel-gt')
function stats(image,x,y,w,h){
 const values=[[],[],[]]
 const raw=region(image,x,y,w,h,(r,g,b)=>{
  values[0].push(r);values[1].push(g);values[2].push(b)
  return r>1.7*g&&r>1.6*b&&r>Math.max(g,b)+24
 })
 const median=values.map(row=>row.sort((a,b)=>a-b)[row.length>>1])
 return {median,raw}
}
console.log('caliper core',stats(gt,1024,351,30,40))
console.log('rotor opposite',stats(gt,870,719,30,40))
console.log('wheel vs coupe',stats(gt,714,285,510,510),stats(await shot('cast','wheel-coupe'),714,285,510,510))
const east=await shot('traffic','eastman-queue')
for(const [x,y] of [[912,439],[956,439],[1097,537],[1189,537]]){
 console.log('Eastman lamp',x,y,region(east,x,y,33,24,(r,g,b)=>r>=136&&r>1.7*g&&r>1.6*b))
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
 const right=changed(aim,release,956,350,279,308),settle=changed(release,follow,956,350,279,308)
 console.log('Wrist sweep m',sweep,'right shoulder region change',right,settle)
 assert(right>500&&settle>500,'third-person movement missing')
}

