// From root: node scripts/field/ridge/check-weather.mjs output/<weather-run>
// Three locked angles, six states. Screen obvious missing or stuck lighting.
// Review detail, reflection quality and transient flicker in the player.
import {readFileSync as read, readdirSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {createCanvas, loadImage} from '@napi-rs/canvas'
const dir=process.argv[2]
assert(dir,'Provide a ridge weather capture directory')
const log=read(join(dir,'run.txt'),'utf8')
const modes=['day','overcast','mist','rain','dusk','late-rain']
const views=['ridge-garage','ridge-door','ridge-roof']
assert.match(log,/^AMHERST device .*Metal 1920x1080 offscreen=True/m)
assert.match(log,/^AMHERST ridge weather passed 18 views$/m)
for(const [i,name] of modes.entries()){
 const sky=[0,1,3,2,0,2][i]
 assert(log.includes('AMHERST ridge weather '+name+' sky='+sky+' rain='+(sky===2?1:0)+' day='+(i<4?'True':'False')),name+' not applied')
}
const names=views.flatMap(v=>modes.map(m=>v+'-'+m+'.png'))
assert.deepEqual(readdirSync(dir).filter(p=>p.endsWith('.png')).sort(),names.sort())
const w=320,h=180,ctx=createCanvas(w,h).getContext('2d')
function metrics(rgba){
 const luma=new Float32Array(w*h)
 let n=0,black=0,white=0,pink=0,sum=0,square=0
 for(let j=0;j<w*h;j++){
   const k=4*j,r=rgba[k],g=rgba[k+1],b=rgba[k+2],x=j%w,y=Math.floor(j/w)
   const v=luma[j]=.2126*r+.7152*g+.0722*b
   if(r>116&&b>90&&g<.35*Math.min(r,b))pink++
   if(x<60||x>=260||y<34||y>=146)continue
   n++;sum+=v;square+=v*v
   if(v<4)black++
   if(v>251)white++
 }
 return {luma,mean:sum/n,sd:Math.sqrt(Math.max(0,square/n-(sum/n)**2)),black:black/n,white:white/n,pink:pink/(w*h)}
}
for(const view of views){
 const seen=[]
 for(const label of modes){
   const name=view+'-'+label,im=await loadImage(join(dir,name+'.png'))
   assert(im.width===1920&&im.height===1080,name+' dimensions')
   ctx.clearRect(0,0,w,h);ctx.drawImage(im,0,0,w,h)
   const s=metrics(ctx.getImageData(0,0,w,h).data)
   assert(s.sd>3&&s.black<.35&&s.white<.15&&s.pink<.005,name+' inspect contrast, clipping and shaders')
   for(const [prior,t] of seen){
     let diff=0
     for(let j=0;j<w*h;j++)diff+=Math.abs(s.luma[j]-t[j])
     assert(diff/(w*h)>1,name+' too similar to '+prior)
   }
   seen.push([label,s.luma])
   console.log(name,'center mean',s.mean.toFixed(1),'sd',s.sd.toFixed(1),'black %',(100*s.black).toFixed(2),'white %',(100*s.white).toFixed(2))
 }
}
