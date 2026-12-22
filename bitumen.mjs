// Run from the project root with Node and local FFmpeg. No network or Unity.
// Sources are the original CC0 Clean Asphalt by Dimitrios Savva and Worn
// Asphalt by Amal Kumar, Poly Haven. The wear and patch masks are procedural.
// Output is a repeatable sRGB albedo compatible with the existing HDRP/Lit
// slots and wetness controls. No extra samplers or runtime passes.
import {execFileSync} from 'node:child_process'
import {existsSync,writeFileSync} from 'node:fs'
import {mkdirSync} from 'node:fs'
const dir='.cache/bitumen/'
mkdirSync(dir,{recursive:true})
const ff=existsSync('/opt/homebrew/bin/ffmpeg')?'/opt/homebrew/bin/ffmpeg':'ffmpeg'
const n=1024,mask=n-1,N=n*n
const bytes=(...args)=>execFileSync(ff,['-v','error','-threads','1',...args],{maxBuffer:12<<20})
const read=name=>bytes('-i','Unity/Assets/Resources/'+name+'.jpg','-vf','scale=1024:1024:flags=area','-pix_fmt','rgb24','-f','rawvideo','-')
const save=(name,buf,w=n,h=n)=>execFileSync(ff,['-v','error','-y','-f','rawvideo','-pixel_format','rgb24','-video_size',w+'x'+h,'-i','-','-frames:v','1','-threads','1',(name.endsWith('Bitumen')?'Unity/Assets/Resources/':dir)+name+'.png'],{input:buf})
const clean=read('clean_asphalt'),worn=read('worn_asphalt_Diffuse'),relief=read('worn_asphalt_nor_gl')
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x))
const fade=t=>t*t*(3-2*t),mix=(a,b,u)=>a+(b-a)*u
const at=(x,y)=>((y&mask)*n+(x&mask))
function random(seed){return ()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}}
function field(cells,r){
 const data=Float32Array.from({length:cells*cells},()=>r()*2-1)
 return (x,y)=>{
  x*=cells/n;y*=cells/n
  const i=Math.floor(x),j=Math.floor(y),u=fade(x-i),v=fade(y-j)
  const a=(i+cells)%cells,b=(a+1)%cells,c=((j+cells)%cells)*cells,d=(c+cells)%(cells*cells)
  return mix(mix(data[c+a],data[c+b],u),mix(data[d+a],data[d+b],u),v)
 }
}
// A small number of sealed and unrepaired hairlines with branching tips.
// Keep the contrast down and let the source aggregate show through.
function fatigue(r,drive){
 const depression=new Float32Array(N)
 function fissure(x,y,angle,steps,width,weight,spur=false){
  for(let k=0;k<steps;k++){
   angle+=(r()-.5)*.41
   const heading=angle+(r()-.5)*.72,len=3+r()*14
   const vx=Math.sin(heading),vy=Math.cos(heading)
   const taper=Math.min(1,(k+.4)/5,(steps-k)/5)
   const radius=Math.max(.36,width*taper*(.61+r()*.6))
   for(let j=0;j<len;j+=.72){
    const u=x+vx*j,v=y+vy*j
    for(let a=Math.floor(u)-5;a<=u+5;a++)for(let b=Math.floor(v)-5;b<=v+5;b++){
     const d=Math.hypot(a-u,b-v)
     const core=clamp(radius+.64-d,0,1)
     const shoulder=.16*clamp(radius+2.28-d,0,1)
     const id=at(a,b)
     depression[id]=Math.max(depression[id],weight*taper*(core+shoulder))
    }
   }
   x+=len*vx;y+=len*vy
   if(!spur&&k>3&&r()<.082)fissure(x,y,angle+(r()>.5?1:-1)*(.6+r()),6+Math.floor(r()*12),.55,weight*.67,true)
  }
 }
 fissure(n*r(),n*r(),r()*6.28,drive?31:43,1.33,drive?.26:.34)
 fissure(n*r(),n*r(),r()*6.28,24,.72,.31)
 fissure(n*r(),n*r(),r()*6.28,15,2.7,.17)
 return depression
}
function surface(drive){
 const r=random(drive?1798219:6131),stain=field(3,r),fadeout=field(8,r),oxidation=field(24,r)
 const grit=field(79,r),clumps=field(247,r),tear=fatigue(r,drive)
 const out=Buffer.alloc(3*N)
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const id=at(x,y),k=id*3,j=(drive?at(y+157,-x-34):at(x-177,y+309))*3
  const fine=clean[k+1]-70,grain=clamp(worn[j+1]-57,-28,34)
  const tint=clamp(worn[j]-worn[j+2]-23,-15,35)
  const compress=(relief[j+2]-228)*.142
  const m=oxidation(x,y),p=grit(x,y),g=clumps(x,y)
  const macro=7*stain(x,y)+7.5*fadeout(x,y)+6*m+4.1*p+4.9*g
  const stone=fine*1.39+grain*(drive?.82:.64)+compress+(r()-.5)*12
  const chip=(r()<.044&&g>-.4?(11+26*r()):0)
  const v=(drive?66:77)+macro+stone+chip
  const age=drive?.52:.28, warmth=(.26*m+.21*p+.17*tint+1.3)*age+clamp(tint-21,0,13)*.41
  const cut=1-tear[id]*(1+.21*g)
  // Compensate the existing cool multiplier applied to slot 8 by Rain().
  if(drive){
    out[k]=clamp(Math.round((v*1.128+warmth)*cut),16,161)
    out[k+1]=clamp(Math.round((v*.991)*cut),13,153)
    out[k+2]=clamp(Math.round((v*.869-.56*warmth)*cut),11,145)
  }else{
    out[k]=clamp(Math.round((v*1.025+warmth)*cut),17,165)
    out[k+1]=clamp(Math.round(v*cut),17,163)
    out[k+2]=clamp(Math.round((v*.96-.63*warmth)*cut),16,162)
  }
 }
 return out
}
const walk=surface(false),drive=surface(true)
save('CommonBitumen',walk);save('ApronBitumen',drive)
function stats(data){
 const values=[]
 for(let span of [1,4,12,32,96]){
  let a=0,b=0,q=0
  for(let y=0;y<=n-span;y+=span)for(let x=0;x<=n-span;x+=span){
   let s=0
   for(let u=0;u<span;u++)for(let v=0;v<span;v++)s+=data[at(x+u,y+v)*3+1]
   s/=span*span;a+=s;b+=s*s;q++
  }
  values.push({span,mean:+(a/q).toFixed(2),sd:+Math.sqrt(b/q-(a/q)**2).toFixed(2)})
 }
 let seam=0,ref=0
 for(let i=0;i<n;i++)for(let u of [0,1]){
  function fetch(a){return data[(u?at(i,a):at(a,i))*3+1]}
  seam+=Math.abs(fetch(0)-fetch(-1))
  ref+=Math.abs(fetch(511)-fetch(512))
 }
 return {levels:values,seamDelta:+(seam/n*.5).toFixed(2),middleDelta:+(ref/n*.5).toFixed(2)}
}
const evidence={clean:stats(clean),path:stats(walk),worn:stats(worn),drive:stats(drive)}
writeFileSync(dir+'metrics.json',JSON.stringify(evidence,null,2)+'\n')
console.log("Material maps, grade comparison and texture measurements:",dir)
// Standalone CPU material test. Left half old, right half proposed. Solid
// neutral framing, no Unity scene pixels. Geometry is a sampled flat test
// plane at eye height 1.67 m, 48 degree FOV. At centre the sample is 5 m
// ahead. Use the matching game cameras for final lighting and wetness.
function grade(before,after,isDrive){
 const w=642,h=452,pix=Buffer.alloc(2*w*h*3)
 const focal=h/(2*Math.tan(Math.PI*24/180)),tilt=.312,co=Math.cos(tilt),si=Math.sin(tilt)
 const period=isDrive?5.35:4.75
 let sky=0
 for(let y=0;y<h;y++){
  const ray=(y-h/2)/focal,d=si+ray*co
  const len=1.67/d,range=(co-si*ray)*len
  if(d<=0||range>20){sky=y;continue}
  const xstep=len/focal,ystep=len/d/focal
  const nx=clamp(Math.ceil(xstep*n/period),2,5),ny=clamp(Math.ceil(ystep*n/period),3,14)
  for(let x=0;x<w;x++){
   const lateral=(x-w/2)*xstep
   let offset=3*(x+2*w*(y-sky))
   if(Math.abs(lateral)>(isDrive?2.23:.778)){
     for(const o of [offset,offset+3*w])pix[o]=pix[o+1]=pix[o+2]=43
     continue
   }
   const val=[0,0,0,0,0,0]
   for(let u=0;u<nx;u++)for(let v=0;v<ny;v++){
     const a=lateral+((u+.5)/nx-.5)*xstep,z=range+((v+.5)/ny-.5)*ystep
     const tx=isDrive?z:(a*.6+z*.8),ty=isDrive?a:(a*.8-z*.6)
     const k=3*at(Math.floor(tx*n/period),Math.floor(-ty*n/period))
     for(let i=0;i<3;i++){val[i]+=before[k+i];val[i+3]+=after[k+i]}
   }
   for(let i=0;i<6;i++)pix[offset+(i>=3?3*w:0)+i%3]=Math.min(255,Math.round(val[i]/(nx*ny)*(isDrive?[.9632,1.0976,1.2656]:[1.0584,1.0692,1.10592])[i%3]))
  }
 }
 const cut=h-sky
 save(isDrive?'drive-grade':'path-grade',pix.subarray(0,6*w*cut),w*2,cut)
}
grade(clean,walk,false);grade(worn,drive,true)
