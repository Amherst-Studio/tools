// Native, signed-player seam QA. Reproject the measured asphalt meshes
// with the same FrontView eye, target and vertical FOV as the player.
// Run --historical for calibration only. Otherwise supply a new seam folder.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFileSync as read} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {height} from '../../graded-height.mjs'
import {Model} from '../../../src/models.js'
import {junctionWalk} from './landing.mjs'
import {junctionWalkBytes} from './walk-lod.mjs'
const dir='output/junction-verified-seam'
const [target]=process.argv.slice(2),old=target==='--historical',negative=target==='--negative'
assert(target,'Use --historical or supply a new seam capture folder')
const sha=b=>createHash('sha256').update(b).digest('hex')
const csv=read('scripts/field/junction/seam.csv','utf8')
assert.equal(sha(csv),'d459fcb790cbab6fe67c89a5dd7277eba191e05efa427cf05237253d18d35841')
const baseline={
 'junction-inner-south':'3d2a3c0dd99c272429acadba1f1a16d60f236ac92568313b695539cb1e9d88e3',
 'junction-outer-south':'a91bb630b945825e3e85b42c69a4fac1ed93099ddd2f1b9054e09204841377f5',
 'junction-inner-west':'b9d9d3e0c1b221e3fd13cd93bad0ce86e11682c42e947eaaeb8a2cc46b4a5616',
 'junction-outer-west':'48cf2ae6b96c2a83a8254e78c35af9ddb12ada6c906f5329344b00760934986a'
}
const b=junctionWalkBytes()
assert.equal(sha(b),'58c9787bd791a1a532886bf1a43445d76874aaf987e6a2ad42e243e5b1096929')
if(!old&&!negative)assert(b.equals(read('Unity/Assets/Resources/JunctionWalks.bytes')),'Stale walk resource')
for(const d of old||negative?[dir]:[dir,target]){
 const log=read(d+'/game.log','utf8')
 assert(/^AMHERST device .* Metal 1920x1080 offscreen=True/m.test(log),d+' native 1080p Metal required')
 assert(!/Shader error:|^ERROR: Shader|Exception:|AMHERST failed|Unhandled Exception/m.test(log))
}
const block=new Map()
let off=8
for(let j=0;j<6;j++){
 const [i,k,w,e,g,material,n,count]=Array.from({length:8},(_,i)=>b.readUInt16LE(off+i*2))
 off+=16
 const positions=Array.from({length:n},(_,i)=>[0,4,8].map(r=>b.readFloatLE(off+20*i+r)))
 off+=20*n
 const faces=Array.from({length:count/3},(_,i)=>[0,2,4].map(r=>positions[b.readUInt16LE(off+6*i+r)]))
 off+=count*2
 block.set(k+','+g,faces)
}
for(const j of [10,11]){
 const m=junctionWalk(new Model(),'3,'+j),faces=[]
 for(let i=0;i<m.pos.length;i+=9)if(m.col[i]===-28)faces.push([i,i+3,i+6].map(k=>m.pos.slice(k,k+3)))
 block.set(j+',0',faces)
}
function projection([x,z,X,Z,h,f,t]){
 const y=height(x,z)+h,dy=height(X,Z)+t-y
 const dx=X-x,dz=Z-z,D=Math.hypot(dx,dy,dz),s=Math.hypot(dx,dz)
 const focus=540/Math.tan(f*Math.PI/360)
 return ([a,b,c])=>{
  a-=x;b-=y;c-=z
  const d=focus*D/(a*dx+b*dy+c*dz)
  return [960+d*(-a*dz+c*dx)/s,540-d*(s*b-dy*(a*dx+c*dz)/s)/D]
 }
}
const ctx=createCanvas(1920,1080).getContext('2d')
const frame=async path=>{
 const img=await loadImage(read(path))
 assert(img.width===1920&&img.height===1080)
 ctx.drawImage(img,0,0)
 return ctx.getImageData(0,0,1920,1080).data
}
const median=values=>values.sort((a,b)=>a-b)[values.length>>1]
function mask(eye){
 const project=projection(eye),[x,z]=eye,pixels=new Uint16Array(1920*1080),visible=new Map()
 for(const j of [10,11]){
  const grid=+(Math.abs(Math.floor(x/144)-3)>3)+2*+(Math.abs(Math.floor(z/144)-j)>3)
  const [left,right]=j===10?[5306,5171]:[5134,5121]
  for(const f of block.get(j+','+grid)){
   const id=f[0][0]<(j===10?540:533)?left:right
   visible.set(id,grid)
   const p=f.map(project)
   const X=p.map(t=>t[0]),Y=p.map(t=>t[1])
   const x0=Math.max(0,Math.floor(Math.min(...X))),x1=Math.min(1919,Math.ceil(Math.max(...X)))
   const y0=Math.max(0,Math.floor(Math.min(...Y))),y1=Math.min(1079,Math.ceil(Math.max(...Y)))
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
     const sign=p.map(([a,b],i)=>{
      const [c,d]=p[(i+1)%3]
      return (x+.5-a)*(d-b)-(y+.5-b)*(c-a)
     })
     if(sign.every(q=>q>=0)||sign.every(q=>q<=0))pixels[y*1920+x]=id
   }
  }
 }
 const cores=new Map()
 for(const id of visible.keys())cores.set(id,[])
 for(let i=0;i<pixels.length;i++){
  const id=pixels[i];if(!id)continue
  if([-2,2,-3840,3840,-1921,-1919,1919,1921].every(d=>pixels[i+d]===id))cores.get(id).push(i)
 }
 return {pixels,visible,cores}
}
const measurements=[],issues=[]
const check=(ok,why)=>{if(!ok)issues.push(why)}
for(const line of csv.trim().split('\n')){
 const [name,...a]=line.split(','),eye=a.map(Number)
 const {pixels,visible,cores}=mask(eye)
 const prior=dir+'/'+name+'.png'
 assert.equal(sha(read(prior)),baseline[name])
 const src=await frame(prior),dst=old||negative?src:await frame(target+'/'+name+'.png')
 const delta=i=>Math.max(...[0,1,2].map(k=>Math.abs(dst[i*4+k]-src[i*4+k])))
 // Leave a three-pixel fringe for the antialiasing filter. All remaining
 // pixels, including buildings and paint, are unaffected controls.
 const fringe=new Uint8Array(pixels.length)
 for(let p=0;p<pixels.length;p++)if(visible.get(pixels[p])){
  for(let y=-3;y<=3;y++)fringe.fill(1,p+y*1920-3,p+y*1920+4)
 }
 let n=0,sum=0,changed=0
 for(let p=0;p<pixels.length;p++)if(!fringe[p]){
  const d=delta(p);n++;sum+=d;if(d>8)changed++
 }
 check(n>2000000&&sum/n<2&&changed/n<.025,name+' changed outside the projected walk surfaces')
 const report={name,controls:n,outsideMeanMax:+(sum/n).toFixed(3),outsideChanged:+(changed/n).toFixed(4),walks:[]}
 for(const [id,idx]of cores){
  const grid=visible.get(id)
  assert(idx.length>1500)
  const chroma=tile=>median(idx.map(i=>tile[4*i+2]-tile[4*i]))
  const before=chroma(src),after=chroma(dst)
  const changed=idx.filter(i=>delta(i)>5).length/idx.length
  const note=name+' '+id
  report.walks.push({id,grid,pixels:idx.length,before,after,changed:+changed.toFixed(3)})
  if(!grid)check(changed<.12&&Math.abs(before-after)<=2,note+' active geometry changed')
  if(name==='junction-inner-west'&&(id===5134||id===5121))assert.equal(before,10)
  if(name==='junction-outer-west'&&(id===5134||id===5121)){
   assert.equal(before,-5)
   if(!old)check(after>=5&&changed>.43,note+' missing blue-grey asphalt on the southern arm')
  }
  if(name==='junction-outer-south'&&id===5134){
   assert.equal(before,6)
   if(!old)check(after>=12&&changed>.3,note+' southwest arm missing at distance')
  }
  // Western trees obscure the nearest part of the northwest arm. 
  // From the south the northern grid is distant in both captures.
  if(!old&&grid&&id===5306&&name.endsWith('south'))
    check(changed>.19,note+' northwestern arm missing')
  if(!old&&grid&&id===5171&&name.endsWith('west'))
    check(changed>.12,note+' northeastern arm missing')
 }
 measurements.push(report)
}
console.log(JSON.stringify({mode:old?'historical only':negative?'unchanged release rejection':'candidate',measurements,issues}))
if(negative)assert.equal(issues.length,6,'unchanged views must fail every visible-arm test')
else assert.deepEqual(issues,[])
