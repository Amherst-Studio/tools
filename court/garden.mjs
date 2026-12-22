// Village Park first court. TOA09 INFRA and WALL fix the axes. The globe
// hardware, stepped masonry and heights are period-informed interpretations.
import {height} from '../graded-height.mjs'
import {stone} from '../curbstone.mjs'

const foot=.127, halfCap=.146
export function gardenSolids(features){
 const find=(layer,fid)=>features.features.find(v=>v.layer===layer&&v.fid===fid).xy
 const [[x,z],[u,v]]=find('WALL',1110)
 return [
  ...[3825,3826].map(id=>[...find('INFRA',id)[0],2*foot,2*foot,0,[]]),
  [(x+u)/2,(z+v)/2,Math.hypot(u-x,v-z),2*halfCap,Math.atan2(v-z,u-x),[]]
 ]
}

export {light as courtyardLight}
function light(m,[x,z],lift){
 m.frame(x,height(x,z)+lift,z)
 const post='#45423e',rim='#706655',shade='#343431'
 // Turn the base, narrow tube and socket as a single continuous profile.
 function turn(rings,n){
  const pt=([h,r],a)=>[r*Math.cos(a),h,r*Math.sin(a)]
  for(let j=0;j<n;j++){
   const a=Math.PI*2*j/n,b=Math.PI*2*(j+1)/n
   for(let i=1;i<rings.length;i++){
    const lower=rings[i-1],upper=rings[i],color=upper[2]
    if(upper[1])m.quad(pt(lower,a),pt(upper,a),pt(upper,b),pt(lower,b),color)
    else m.tri(pt(lower,a),pt(upper,a),pt(lower,b),color)
   }
  }
 }
 turn([[-.105,foot],[.019,foot,shade],[.028,.118,rim],[.028,.085,post],
  [.047,.085,shade],[.057,.08,rim],[.149,.071,post],[.155,.068,rim],
  [.158,.061,shade],[2.702,.042,post],[2.702,.061,shade],[2.726,.061,rim],
  [2.746,.053,post],[2.821,.055,post],[2.865,.115,shade],
  [2.879,.115,rim],[2.881,.094,post]],16)
 for(const u of [-1,1])for(const v of [-1,1]){
   const p=[.069*u,.041,.069*v]
   m.rod([p[0],.025,p[2]],p,.011,.011,rim,6)
   m.rod(p,[p[0],.043,p[2]],.011,0,post,6)
 }
 // Opal globe, non-emissive. Bottom ring fits directly inside the socket.
 const latitude=i=>-Math.PI/3+5*Math.PI*i/72
 turn(Array.from({length:13},(_,i)=>[3.05+.218*Math.sin(latitude(i)),
  i===12?0:.218*Math.cos(latitude(i)),i<=2?'#d8d5c7':'#edece1']),24)
}

function terrace(m,[x,z,length,depth,yaw]){
 m.frame(x,0,z,yaw)
 const n=9,span=length/n,half=depth/2
 // CurbStone is the town's eight-unit stone atlas. All six faces use
 // actual material coordinates. A narrow bevel catches light on each cap.
 function block(a,b,d,y,t,id,cap=false){
  const rect=(h,j)=>[[a+j,h,-d+j],[a+j,h,d-j],[b-j,h,d-j],[b-j,h,-d+j]].map(p=>m.point(...p))
  const lo=rect(y,0),hi=rect(t-(cap?.008:0),0),top=cap?rect(t,.008):hi
  const unit=id%8
  for(let k=0;k<4;k++){
   const l=(k+1)%4
   stone(m,lo[k],lo[l],hi[l],hi[k],unit,0,cap?.22:.55,false,0,k%2?1:.36)
   if(cap)stone(m,hi[k],hi[l],top[l],top[k],unit,.22,.255,false,0,k%2?1:.36)
  }
  stone(m,top[1],top[2],top[3],top[0],unit,.26,.92)
  if(cap)stone(m,lo[0],lo[3],lo[2],lo[1],unit,.28,.87)
 }
 for(let i=0;i<n;i++){
  const a=-length/2+i*span,b=a+span,c=(a+b)/2
  const [X,,Z]=m.point(c,0,0),h=height(X,Z)+.40
  // The backing embeds below the sloping terrain, visible only in joints.
  m.box(c,h-.303,0,span,.576,.225,'#756f65')
  const row=(cuts,r,y,t,d,cap=false)=>{
   for(let k=1;k<cuts.length;k++)block(a+span*cuts[k-1]+.003,
    a+span*cuts[k]-.003,d,h+y,h+t,i*5+r*3+k,cap)
  }
  row([0,.48,1],0,-.55,-.244,.129)
  row([0,.23,.73,1],1,-.237,-.079,.129)
  row([0,.5,1],2,-.073,0,half,true)
 }
}

export function garden(m,features){
 const [north,south,wall]=gardenSolids(features)
 light(m,north,0)
 light(m,south,.014) // survey places this one on the SWALK 1733 paving
 terrace(m,wall)
 m.frame()
}
