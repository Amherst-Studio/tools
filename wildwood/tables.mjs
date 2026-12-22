// The Amherst Current, Nov 1, 2024, Kurt Bahneman's Wildwood view.
// Five visible red perforated tables. The dimensions, steel weave,
// mountings and individual poses on the west lawn are interpretations.
import {height} from '../../scripts/graded-height.mjs'
import site from './picnic.json' with {type:'json'}
export const picnic=site.placements
const length=1.83,seat=.672,width=.276,black='#302e30',red='#bc3034'
export function tableSolids({world,a},rows=picnic){
 return rows.map(([u,v,r])=>{
  const [x,z]=world(u,v)
  return [x,z,length,2*seat+width,a+r,[]]
 })
}
function panel(m,y,z,w){
 const hx=length/2,hz=w/2
 // Folded coated-steel edges, chamfered outer corners and inner return.
 const loop=(d,h)=>{
   const l=hx-d,b=hz-d,k=.035-d*.66
   return [[-l+k,-b],[-l,-b+k],[-l,b-k],[-l+k,b],[l-k,b],[l,b-k],[l,-b+k],[l-k,-b]].map(([x,v])=>[x,y+h,z+v])
 }
 const bands=[loop(0,-.042),loop(0,-.005),loop(.005,0),loop(.03,0),loop(.03,-.042)]
 for(let i=0;i<5;i++){
   const a=bands[i],b=bands[(i+1)%5]
   for(let j=0;j<8;j++){const k=(j+1)%8;m.quad(a[j],a[k],b[k],b[j],['#ad272e','#cb4542',red,'#942329','#7d2728'][i])}
 }
 // Real openings without one mesh per hole. The two crossing sets of
 // diagonals are on different planes inside the rim, like expanded metal.
 const l=hx-.028,b=hz-.028
 for(const s of [-1,1]){
   const point=(c,t)=>[t,y-.01+s*.002,z+s*(c-t)]
   const span=c=>[point(c,Math.max(-l,c-b)),point(c,Math.min(l,c+b))]
   const n=Math.floor((l+b-.014)/.059)
   for(let i=-n;i<=n;i++){
     const [a,b]=span(i*.059-.012),[c,d]=span(i*.059+.012)
     const [p,q,r,t]=s>0?[a,c,d,b]:[a,b,d,c]
     m.quad(p,q,r,t,s>0?red:'#b02c31')
     m.quad(...[t,r,q,p].map(([x,h,z])=>[x,h-.0015,z]),'#8c262c')
   }
 }
}
export function buildTables(m,frame,rows=picnic){
 const report=[]
 for(const [x,z,,,yaw] of tableSolids(frame,rows)){
   m.frame(x,0,z,yaw)
   const bed=(u,v)=>{const [a,,b]=m.point(u,0,v);return height(a,b)}
   const base=bed(0,0),top=base+.749,sit=base+.449,feet=[]
   panel(m,top,0,.728)
   for(const s of [-1,1])panel(m,sit,s*seat,width)
   for(const u of [-.643,.643]){
     m.box(u,top-.051,0,.052,.03,.699,black)
     for(const s of [-1,1]){
       m.box(u,sit-.052,s*seat,.053,.031,.249,black)
       // Bend one tubular sled down from the bench and back up under
       // the top. Each tangent samples the terrain separately.
       const path=[[seat,sit-.049],[seat,bed(u,s*seat)+.11]]
       for(const [c,begin] of [[.588,0],[.359,Math.PI/2]]){
         for(let j=0;j<=4;j++){
           const a=begin+j*Math.PI/8,v=c+.084*Math.cos(a)
           const floor=bed(u,s*v)
           path.push([v,floor+.016+.084*(1-Math.sin(a))])
           if(Math.abs(v-c)<.00001)feet.push(m.point(u,floor,s*v))
         }
       }
       path.push([.275,top-.048])
       const rings=path.map(([v,h],i)=>{
         const [p,q]=path[Math.max(0,i-1)],[r,t]=path[Math.min(path.length-1,i+1)]
         const a=Math.atan2(t-q,s*(r-p))
         return Array.from({length:8},(_,j)=>{
           const b=j*Math.PI/4,d=.024*Math.sin(b)
           return [u+.024*Math.cos(b),h+d*Math.cos(a),s*v-d*Math.sin(a)]
         })
       })
       for(let k=1;k<rings.length;k++)for(let j=0;j<8;j++){
         const i=(j+1)%8,a=rings[k-1],b=rings[k]
         m.quad(a[j],a[i],b[i],b[j],black)
       }
     }
   }
   for(const s of [-1,1])m.rod([-.643,top-.13,s*.275],[.643,top-.13,s*.275],.017,.017,black,6)
   report.push({x,z,feet,sit,top})
 }
 m.frame()
 return report
}
