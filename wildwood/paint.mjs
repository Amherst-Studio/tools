// Wildwood entry loop. TOA09 positions in metres, one translation to the
// spring 2025 reference frame. No inferred traffic signs or stall symbols.
import survey from '../../src/wildwood-parking.json' with {type:'json'}
import {plane} from '../site-tools.mjs'
import {height} from '../graded-height.mjs'

const [du,dv]=survey.registration.offsetUV
const lines=new Map([...survey.parking,...survey.crosswalk].map(({id,line})=>[id,line.map(([u,v])=>[u+du,v+dv])]))
const along=([u,v],[x,z],t)=>[u+t*(x-u),v+t*(z-v)]
const axis=(line,v)=>along(line[0],line[1],(v-line[0][1])/(line[1][1]-line[0][1]))
const gap=([u,v],[x,z])=>Math.hypot(u-x,v-z)
const white='#dddace',faded='#c3c1b7'

// Cut a convex brush stroke out of any later stroke. This prevents double
// surfaces at the crosswalk rails, hatch joins and directional changes.
function subtract(poly,quad){
 let portion=poly
 const out=[]
 for(let i=0;i<4;i++){
   const [x,z]=quad[i],[u,v]=quad[(i+1)%4]
   const d=portion.map(([a,b])=>(u-x)*(b-z)-(v-z)*(a-x))
   // Ignore edge-only contact before computing unstable near-parallel cuts.
   const tolerance=.00003*Math.hypot(u-x,v-z)
   if(Math.max(...d)<tolerance)return [poly]
   if(Math.min(...d)>-tolerance)continue
   const inside=[],outside=[]
   for(let j=0;j<portion.length;j++){
     const k=(j+1)%portion.length,p=portion[j]
     if(d[j]>=0)inside.push(p)
     if(d[j]<=0)outside.push(p)
     if(d[j]*d[k]<0){
       const q=along(p,portion[k],d[j]/(d[j]-d[k]))
       inside.push(q)
       outside.push(q)
     }
   }
   out.push(outside)
   portion=inside
 }
 return out
}

// The school-colored material is opaque. Worn markings use a duller white.
// Heights and widths follow the existing school kit, not legal dimensions.
export function paint(m,{world}){
 const strokes=[],cells=[]
 function line(p,q,width=.107,color=white,start=0,end=0){
   const len=gap(p,q)
   if(len-start-end<.04)throw Error('Short Wildwood marking')
   const [u,v]=along(p,q,start/len),[x,z]=along(q,p,end/len)
   const k=width/(2*Math.hypot(u-x,v-z)),dx=(z-v)*k,dz=(u-x)*k
   const quad=[[u+dx,v+dz],[x+dx,z+dz],[x-dx,z-dz],[u-dx,v-dz]]
   const lo=Math.min(u,x)-width,hi=Math.max(u,x)+width
   const top=Math.min(v,z)-width,bottom=Math.max(v,z)+width
   let parts=[quad]
   for(const before of strokes){
     if(before.hi<lo||before.lo>hi||before.top>bottom||before.bottom<top)continue
     parts=parts.flatMap(poly=>subtract(poly,before.quad))
   }
   strokes.push({quad,lo,hi,top,bottom})
   for(const part of parts)plane(part.map(p=>world(...p)),poly=>cells.push({poly,color}))
 }
 m.frame()
 // Walk rails stop short of concrete at the school and the planted edges.
 // The asymmetric north approach follows its two recorded kinks.
 const [A,B,C]=lines.get(19602),[D,E,F]=lines.get(19854)
 line(A,B,.147,white,.22)
 line(B,C,.147)
 line(D,E,.147)
 line(E,F,.147,white,0,.24)
 const [G,H]=lines.get(19635),[I,J]=lines.get(26148)
 const K=lines.get(26149)[1],L=lines.get(26151)[0]
 line(H,axis(lines.get(26150),-9.64),.147,white,.21)
 line(I,axis(lines.get(19636),-9.64),.147,white,.21)
 // Preserve the mapped return onto the approach but stop before its lip.


 // Independent bright bands measured along the two rails in local V.
 // The last two school-side bars are partly obscured by shade.
 function bars(left,right,stations,width=.279,tone=white){
   for(const [l,r] of stations)line(axis(left,l),axis(right,r),width,tone)
 }
 bars([B,C],[D,E],[[-52.36,-54.27],[-50.44,-52.55],[-48.36,-50.79],
                    [-46.48,-48.71],[-44.60,-46.55],[-42.72,-44.39],[-40.52,-42.63]])
 bars([A,B],[E,F],[[-38.80,-40.24],[-36.84,-38.76],[-35.22,-36.72]])
 bars([G,H],[I,J],[[-25.90,-27.97]])
 bars([G,H],[I,J],[[-23.66,-26.01]])
 bars([G,L],[J,K],[[-21.62,-24.05],[-19.58,-22.01],[-17.62,-19.97],
                    [-15.46,-17.93],[-13.78,-15.69]])
 bars([G,L],[J,K],[[-11.34,-13.89],[-9.92,-11.49]],.279,faded)

 // Three historic pockets. The end rails are measured. Spacing between
 // faint strokes is interpreted, particularly in the taper at 19637.
 for(const id of [21122,21121]){
   const [p,q,r,s]=lines.get(id)
   line(p,q,.107,faded,.28)
   line(q,r,.107,faded)
   line(r,s,.107,faded,0,.28)
   bars([s,r],[p,q],[[-27.82,-26.52],[-26.68,-25.43],[-25.54,-24.31],[-24.4,-23.26]],.116,faded)
 }
 const [p,q,r]=lines.get(19637)
 line(p,q,.107,faded)
 line(q,r,.107,faded,0,.35)
 bars([q,r],[G,H],[[-27.58,-27.27],[-26.54,-26.08],[-25.42,-24.72],[-24.34,-23.36]],.116,faded)
 line(...lines.get(19638),.107,faded,.28)

 // The curved row is weak at the outer curb. Retain the clear inner
 // lengths rather than filling the wear with a bright 6 m stripe.
 for(let id=19589;id<=19600;id++){
   const [p,q]=lines.get(id)
   const limit=[2.75,2.10,2.35,2.90,2.35,2.60,2.45,3.20,2.80,2.10,2.65,1.75][id-19589]
   line(p,along(p,q,limit/gap(p,q)),.107,faded,id===19596?1.10:0)
 }
 // Bends 19588 and 19601 are indistinct on the image. No painted guess.
 for(let id=19603;id<=19618;id++)line(...lines.get(id),.107,faded,0,.30)
 for(let id=19619;id<=19634;id++)line(...lines.get(id),.107,faded,0,.30)
 for(let id=19639;id<=19653;id++)line(...lines.get(id),.107,faded,.30)
 line(...lines.get(19658),.107,faded,0,.30)
 line(...lines.get(19855),.107,faded,0,.38)

 // Existing intermittent edge treatment on measured 21119/21120 axes.
 for(const poly of [lines.get(21120).slice(1),lines.get(21119).slice(0,-1)]){
   const a=poly[0],c=poly.at(-1)
   const n=Math.round((c[0]-a[0])/4.1),span=(c[0]-a[0])/n
   function mark(t){
     const x=a[0]+t*span
     const k=poly.findIndex(point=>point[0]>=x)
     const u=poly[k-1],v=poly[k]
     return along(u,v,(x-u[0])/(v[0]-u[0]))
   }
   for(let i=0;i<n;i++)line(mark(i+.20),mark(i+.80),.126,faded)
 }
 stitch(m,cells)
}

// A shared slash endpoint must also be a rail vertex. Otherwise rounding
// to Float32 produces microscopic gaps or double coverage along that edge.
function stitch(m,cells){
 const nodes=cells.flatMap(c=>c.poly)
 const vertex=([x,z])=>[x,height(x,z)+.023,z].map(Math.fround)
 function face(a,b,c,color){
   const y=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])
   if(y>1e-7)m.tri(a,b,c,color)
   if(y< -1e-7)m.tri(a,c,b,color)
 }
 for(const {poly,color} of cells){
   const ring=[]
   for(let j=0;j<poly.length;j++){
     const a=poly[j],b=poly[(j+1)%poly.length]
     const dx=b[0]-a[0],dz=b[1]-a[1],L=dx*dx+dz*dz
     if(L<1e-14)continue
     const extra=[]
     for(const p of nodes){
       const u=p[0]-a[0],v=p[1]-a[1],t=u*dx+v*dz
       if(t>1e-8*L&&t<L*(1-1e-8)&&Math.abs(u*dz-v*dx)<1e-9*Math.sqrt(L))extra.push([t,p])
     }
     extra.sort((a,b)=>a[0]-b[0])
     ring.push(vertex(a))
     for(let i=0;i<extra.length;i++)if(!i||extra[i][0]-extra[i-1][0]>1e-8*L)ring.push(vertex(extra[i][1]))
   }
   if(ring.length>poly.length){
     const center=vertex([0,1].map(k=>poly.reduce((s,p)=>s+p[k],0)/poly.length))
     for(let j=0;j<ring.length;j++)face(center,ring[j],ring[(j+1)%ring.length],color)
   }else for(let i=1;i+1<ring.length;i++)face(ring[0],ring[i],ring[i+1],color)
 }
}
