// TOA09 TREE on the 4623 frontage. X,Z are surveyed stem locations (m).
// Ten 36-degree sectors start at +X, rotating toward +Z. Each gives
// P90 horizontal reach, P15 and P80 stem-relative AGL from 2015 LAS.
// Sector 8 of the smallest tree is unobserved. Interpolate only that one.
// Folded leaves, colours, branching and inferred crown edge are artistic.
import {height} from '../../graded-height.mjs'
import {random} from '../../../src/geo.js'
const crowns=[
 [6798,467.77893,-1351.59254,2.228,1.36,
  [[.76,1.99,1.99],[1.34,2.11,2.24],[1.73,1.88,2.16],[1.59,1.55,1.82],[1.01,1.69,1.89],[1.47,1.58,1.84],[.83,1.63,1.63],[.48,1.61,1.78],[.695,1.645,1.89],[.91,1.68,2.00]],
  ['#46512b','#615f2b','#716729','#83752e','#a16e31','#af6630','#bc7d42']],
 [6321,464.23125,-1345.82293,2.958,1.82,
  [[1.96,1.83,2.62],[1.93,2.35,2.63],[2.16,1.96,2.48],[2.01,1.83,2.69],[1.62,2.37,2.81],[1.65,2.42,2.72],[2.12,1.44,2.63],[1.88,2.18,2.54],[1.89,2.21,2.92],[2.10,2.21,2.89]],
  ['#344826','#425529','#56632e','#65752f','#7d7b37','#8e843e','#a78a44']],
 [6797,474.34560,-1329.54076,3.029,1.88,
  [[1.58,2.30,2.56],[1.81,2.24,2.88],[2.03,2.05,2.69],[2.06,1.81,2.76],[1.94,1.60,2.86],[1.99,1.56,2.04],[2.04,1.77,2.39],[2.05,1.46,1.98],[2.08,2.25,2.97],[1.98,2.04,2.79]],
  ['#48412a','#5e4925','#78532e','#86432b','#a44830','#b85a32','#cb733e']]
]
const mix=(a,b,t)=>a.map((n,i)=>n+t*(b[i]-n))
export function ridgeGarden(m){
 const counts=[]
 for(const [id,x,z,H,max,limits,leaves]of crowns){
  const before=m.pos.length
  const rnd=random(id*4753+109),az=rnd()*Math.PI*2,Y=height(x,z)
  m.frame(x,Y,z)
  const polar=(angle,rise,r)=>[r*Math.cos(angle),rise,r*Math.sin(angle)]
  const stem=(a,b,r,t,n=4)=>m.rod(a,b,r,t,n>4?'#564337':'#58442e',n)
  const foot=[0,-.123,0],bend=polar(az,.21*H,.071),fork=polar(az+1.27,.398*H,.093)
  // Bury each flare on the actual hillside, preserving the surveyed stem.
  stem(foot,bend,H*.039,.046,7);stem(bend,fork,.048,.036,6)
  for(let j=0;j<5;j++){
    const a=az+1.26*j,r=.174+.115*rnd(),end=polar(a,0,r)
    end[1]=height(x+end[0],z+end[2])-Y-.035
    stem(end,mix(foot,bend,.344+.132*rnd()),.011,.041)
  }
  function leaf(base,a,length,sun){
   const c=Math.cos(a),s=Math.sin(a),width=(.27+.13*rnd())*length
   const tipUp=length*(rnd()*.96-.42),curl=length*(.14+.18*rnd()),tilt=width*(rnd()-.5)
   const p=(t,n,k)=>[base[0]+length*c*t-width*s*n,base[1]+tipUp*t+curl*k+n*tilt,base[2]+length*s*t+width*c*n]
   const tip=p(1,0,0),colour=leaves[Math.min(6,Math.floor(sun*3.7+rnd()*3.28))]
   m.tri(base,p(.42,1,.71),tip,colour);m.tri(base,tip,p(.58,-1,1),colour)
  }
  // Low forks pick up the asymmetric fringe, four central shoots carry
  // the crown above and between them. Outer twigs sag under their weight.
  for(let j=0;j<14;j++){
   const high=j>=10
   const a=high?az+(j-10)*1.571:(j+.46*rnd()-.23)*Math.PI/5
   const [span,lo,hi]=limits[high?Math.round((a*5/Math.PI)%10)%10:j]
   const r=high?.29*max:Math.min(max,span)*(.87+.06*rnd())
   const top=high?H-.04-.15*rnd():Math.min(H-.12,hi-.092)
   const bottom=high?top-H*.21:Math.min(top-.26,lo-.154)
   const root=high?fork:mix(bend,fork,.16+.77*rnd())
   const elbow=polar(a+.47*rnd()-.24,root[1]+(bottom-root[1])*.54,r*.39)
   const joint=polar(a-.19+.38*rnd(),bottom+(top-bottom)*.31,r*.72)
   stem(root,elbow,.032,.021,5);stem(elbow,joint,.021,.012)
   for(let k=0;k<5;k++){
    const t=(k+.51*rnd())/4.51
    const side=(k%2?1:-1)*(.06+.332*rnd())
    const start=k===0?mix(elbow,joint,.52):joint
    const spray=polar(a+side,bottom+(top-bottom)*t,r*(.79+.24*rnd()))
    stem(start,spray,.011,.003,3)
    for(let i=0;i<10;i++){
      const q=(i+1)/10,P=mix(start,spray,q)
      const run=(.10+.098*rnd())*(id===6798?.91:1)
      leaf(P,a+2.4*i+.61*rnd(),run,Math.min(1,.62*q+.32*t+(high?.12:0)))
    }
   }
  }
  counts.push([id,(m.pos.length-before)/9])
 }
 m.frame()
 return counts
}
