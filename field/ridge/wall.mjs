// Retaining wall 1014 at the 4623 frontage. All 34 TOA09 vertices in
// order, no smoothing of the bends. The preserved colliders follow the
// landbase simplified to 55 mm, half width .206 m. Width, joint details,
// cap finish and the small reveal above neighbouring turf are inferred.
import {height} from '../../graded-height.mjs'
const line=[
 [470.58999,-1334.367],[470.99576,-1334.25558],[471.41547,-1334.22544],
 [471.83301,-1334.27779],[472.23229,-1334.41063],[472.59786,-1334.61879],
 [472.91583,-1334.8942],[473.06738,-1335.18185],[473.13996,-1335.49876],
 [473.12851,-1335.82379],[473.03399,-1336.13493],[472.86266,-1336.41125],
 [472.53063,-1336.71538],[472.24333,-1337.06194],[472.00621,-1337.4445],
 [471.82357,-1337.85602],[471.69901,-1338.28862],[471.69998,-1338.76462],
 [471.78757,-1339.23264],[471.95868,-1339.67694],[472.03233,-1339.97137],
 [472.04554,-1340.27458],[471.99788,-1340.57437],[471.89128,-1340.85856],
 [471.72987,-1341.11569],[471.5205,-1341.33536],[471.27125,-1341.50884],
 [470.93486,-1341.63238],[470.58105,-1341.68941],[470.22296,-1341.67777],
 [469.87357,-1341.59792],[469.54586,-1341.45282],[469.25208,-1341.24771],
 [469.00283,-1340.99031]]
const stone=['#867c69','#8b806c','#807867','#796f60','#827567','#897d72','#7e766d']
const cap=['#aaa090','#aba18e','#aba391','#b3a592','#a69989']
const grout='#655c51'
const mix=(a,b,t)=>a.map((v,j)=>v+t*(b[j]-v))
export function wall1014(m){
 m.frame()
 const last=line.length-1
 const dir=line.slice(1).map(([x,z],i)=>{
  const dx=x-line[i][0],dz=z-line[i][1],l=Math.hypot(dx,dz)
  return [-dz/l,dx/l]
 })
 // Dot-corrected bisectors keep both faces continuous at every station.
 // Ground LAS behind the low side sits near +1.04 and +1.10 m over
 // site datum. Maintain a modest reveal where the coarse game grade
 // rounds off the step, tapering the cap gently back into both banks.
 const sections=line.map(([x,z],i)=>{
  const a=dir[Math.max(i-1,0)],b=dir[Math.min(i,last-1)]
  const k=1+a[0]*b[0]+a[1]*b[1]
  const nx=(a[0]+b[0])/k,nz=(a[1]+b[1])/k
  const y=height(x,z),crest=Math.max(y+.068,-16.74+1.056+.058*i/last)
  return (lateral,dy)=>[x+nx*lateral,dy===null?Math.min(y-.118,crest-.14):crest+dy,z+nz*lateral]
 })
 for(let i=0;i<last;i++){
  const A=sections[i],B=sections[i+1],colour=cap[(i*7+(i>>2))%5]
  const q=(a,b,c,d,t,flip=false)=>flip?m.quad(a,d,c,b,t):m.quad(a,b,c,d,t)
  const at=(t,x,y)=>mix(A(x,y),B(x,y),t)
  // Recessed joint beds close the cap seams without coplanar faces.
  q(A(.209,-.012),B(.209,-.012),B(-.209,-.012),A(-.209,-.012),grout)
  q(at(.019,.193,0),at(.019,-.193,0),at(.981,-.193,0),at(.981,.193,0),colour,true)
  for(let end=0;end<2;end++){
    const p=end?B:A,t=end?.981:.019
    q(p(-.209,-.012),p(.209,-.012),at(t,.193,0),at(t,-.193,0),colour,end===1)
  }
  for(const sign of [-1,1]){
   const edge=(t,w,dy)=>at(t,sign*w,dy)
   q(edge(0,.209,-.012),edge(1,.209,-.012),edge(.981,.193,0),edge(.019,.193,0),colour,sign<0)
   q(edge(0,.209,-.012),edge(0,.209,-.074),edge(1,.209,-.074),edge(1,.209,-.012),colour,sign<0)
   q(edge(0,.209,-.074),edge(0,.155,-.074),edge(1,.155,-.074),edge(1,.209,-.074),stone[2],sign<0)
   q(edge(0,.155,-.074),edge(0,.155,null),edge(1,.155,null),edge(1,.155,-.074),grout,sign<0)
   for(let j=0;j<4;j++){
    const top=-.074-j*.143,bottom=top-.143
    if(Math.max(A(0,top)[1]-height(...line[i]),B(0,top)[1]-height(...line[i+1]))<-.061)continue
    const tint=stone[(i*3+j*4+(i+j)%3)%stone.length]
    const depth=.176+.006*Math.sin(3.75*i+1.43*j)
    const block=[edge(.022,depth,top-.006),edge(.978,depth,top-.006),
      edge(.978,depth,bottom+.005),edge(.022,depth,bottom+.005)]
    const base=[edge(0,.155,top),edge(1,.155,top),edge(1,.155,bottom),edge(0,.155,bottom)]
    q(...block,tint,sign>0)
    for(let k=0;k<4;k++){
     const n=(k+1)%4
     q(base[k],base[n],block[n],block[k],k===2?grout:tint,sign>0)
    }
   }
  }
 }
 // Seal the exposed cheeks down to grade.
 for(const p of [sections[0],sections[last]]){
  const cheek=(a,b,c,d,t)=>p===sections[0]?m.quad(a,b,c,d,t):m.quad(a,d,c,b,t)
  cheek(p(-.209,-.012),p(-.209,-.074),p(.209,-.074),p(.209,-.012),cap[0])
  cheek(p(-.155,-.074),p(-.155,null),p(.155,null),p(.155,-.074),stone[1])
 }
 return m
}
