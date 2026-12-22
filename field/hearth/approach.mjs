// TOA09 SWALK 2428 and retaining lines 1405 and 1406. Units are metres.
// Drape to the same terrain triangles as the adjoining asphalt. The 24 mm
// joint ends under the 36 mm lifted edge. No second pad covers this route.
import packet from './approach.json' with {type:'json'}
import {height} from '../../graded-height.mjs'
import {terrainPatch} from '../../hillside.mjs'
import {random} from '../../../src/geo.js'
const {survey,walkXZ}=packet
export const bushes=[[-4.31,10.60,.86],[-2.78,10.90,1.15],[-1.25,10.62,.87],[.16,10.49,.91]]
export function approach(m,world,stamp,ink){
 m.frame()
 for(const tri of walkXZ)terrainPatch(m,tri,.036,ink,.000002)
 stamp(survey[6408].uv.map(p=>world(...p)),1.39,182,93,0,.37)
}
// The side bed narrows to meet the walk, with the same number of coping
// stones and hostas as before. The four shrubs flank the opposite edge.
export function porchBed(m,world,stamp,bark,edgeStone,hosta,hydrangea,rnd){
 const line=[],rim=t=>world(.93-5.78*t,7.269+.123*t+.019*Math.sin(t*8))
 const rear=t=>world(.93-5.78*t,7.04)
 for(let i=0;i<23;i++){
   const t=i/23,k=(i+1)/23,a=rim(t),b=rim(k)
   m.frame()
   terrainPatch(m,[a,b,rear(k),rear(t)],.023,bark)
   edgeStone(m,...rim((t+k)/2),Math.atan2(b[1]-a[1],b[0]-a[0]),Math.hypot(b[0]-a[0],b[1]-a[1])*.97)
   line.push(a)
 }
 stamp(line,.25,253,163,0,.53)
 for(let i=0;i<17;i++){
   const t=(i+.29)/17
   hosta(m,...world(.93-5.78*t,7.175+.052*t+.017*rnd()),.153+.045*rnd(),i%3===0)
   if(i%5===2)hydrangea(m,...world(.89-5.77*t,10.19+.18*t),.277+rnd()*.145,i%5)
 }
}
// Height, masonry and coping widths are interpretive. Use 1405 as the
// centre of the drive-side run. The short curved 1406 is referenced at
// its inner face where the porch lattice meets the wall.
export function retaining(m,world,stamp){
 const rand=random(14051406),colors=['#8c7966','#786e61','#938675','#6e675c','#726354']
 for(const id of [1405,1406]){
   const line=survey[id].uv.map(p=>world(...p)),long=id===1405
   const spans=[],normal=[]
   for(let i=1;i<line.length;i++){
     const [x,z]=line[i-1],[u,v]=line[i],len=Math.hypot(u-x,v-z)
     normal.push([(z-v)/len,(u-x)/len])
     const n=Math.ceil(len/.52)
     for(let j=0;j<n;j++)spans.push([x+(u-x)*j/n,z+(v-z)*j/n,i-1,j===0&&i>1?i-2:i-1])
   }
   spans.push([...line.at(-1),normal.length-1,normal.length-1])
   const rows=spans.map(([x,z,a,b],i)=>{
     const [u,v]=normal[a],[r,s]=normal[b],k=1+u*r+v*s
     const h=height(x,z),rise=(long?.435:.246)-(long?.173:.106)*i/(spans.length-1)
     return (t,y)=>[x+t*(u+r)/k,h+rise+y,z+t*(v+s)/k]
   })
   m.frame()
   for(let i=1;i<rows.length;i++){
     const A=rows[i-1],B=rows[i]
     function stone(w,h,base,mat){
       const l=(long?0:.068)-w,r=l+2*w,b=base,a=b+h
       m.quad(A(l,a),A(r,a),B(r,a),B(l,a),mat)
       m.quad(A(l,b),A(l,a),B(l,a),B(l,b),mat)
       m.quad(A(r,a),A(r,b),B(r,b),B(r,a),mat)
       if(i===1)m.quad(A(l,a),A(l,b),A(r,b),A(r,a),mat)
       if(i===rows.length-1)m.quad(B(l,b),B(l,a),B(r,a),B(r,b),mat)
     }
     for(let j=0;j<4;j++)stone((long?.094:.053)+rand()*.004,.132,-.132*(j+1),colors[Math.floor(rand()*5)])
     stone(long?.110:.064,.065,0,'#afa18f')
   }
   stamp(line,long?.22:.13,222,170,45,.33)
 }
}
