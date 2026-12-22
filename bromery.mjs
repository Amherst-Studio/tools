// Bromery Center. Keep the folded outline along the pond. At the south
// edge the upper studios span a colonnade, with separate concrete piers.
import * as T from 'three'
import map from '../src/map.json' with {type:'json'}
import {Model} from '../src/models.js'
export const artsCell='-7,1'
export const arts=map.buildings.find(b=>b[6]==='Randolph W. Bromery Center for the Arts')
const [x,z,w,d,a,,,plan]=arts
if(x!==-893.8||z!==184.2||plan.length!==148)throw Error('Bromery Center survey changed')
const c=Math.cos(a),s=Math.sin(a)
const world=(u,v)=>[x+u*c-v*s,z+u*s+v*c]
const local=(u,v)=>[(u-x)*c+(v-z)*s,(v-z)*c-(u-x)*s]
const hull=Array.from({length:plan.length/2},(_,k)=>local(plan[k*2],plan[k*2+1]))
// Vertices 8–13 are the elevated studio wing rather than a 197 m wall.
const floor=hull.slice(0,8).concat(hull.slice(13))
const columns=[-94,-80,-64,-44,-22,0,22,44,64,80,94]
const piers=columns.flatMap(u=>[u-3.05,u+3.05].map(U=>[...world(U,39.65),1.18,11.86,a,[]]))
export const footprints=[[x,z,w+.1,d+.1,a,floor.flatMap(([u,v])=>world(u,v))],...piers]
const concrete='#01ffff',joints='#91897b',cap='#c4bdad',dark='#404344',glass='#ffff00'
export function bromery(){
 const m=new Model()
 m.frame(x,0,z,a)
 const box=(l,t,r,b,y,h,color=concrete)=>m.box((l+r)/2,(h+y)/2,(t+b)/2,r-l,h-y,b-t,color)
 // East academic wing, concert hall volume, stage, fly tower and west
 // gallery. Local elevations constrain the different roof plates.
 const heights=[
 [-101.84,-30.18,-71.27,-15.18,-16.17],[-93.07,-10.33,-77.78,14.68,-17.73],
 [-77.58,5.08,-63.53,30.1,-4.04],[-62.93,9.72,-44.77,28.15,-11.4],
 [-40.9,14.15,-25.77,25.9,-11.83],[-25.22,-4.73,-14.89,31.7,-17.65],
 [-14.84,-2.98,29.36,24.74,-9.15],[29.24,-.35,40.48,21.1,-9.09],
 [56.55,-4.77,68.48,33.22,-9.25],[68.57,-45.87,83.18,-1.22,-16.43],
 [83.18,-45.85,102.75,-32.59,-16.44]]
 for(const [l,t,r,b,Y] of heights){
   box(l,t,r,b,-21.2,Y)
   box(l-.092,t-.092,r+.092,b+.092,Y-.25,Y+.06,cap)
   box(l+.34,t+.34,r-.34,b-.34,Y+.069,Y+.1,joints)
   for(let u=l+4;u<r;u+=4)for(let v of [t,b])m.box(u,(Y-21.1)/2,v,.048,Y+21.1,.052,joints)
 }
 function rim(i,j){
   const [u,v]=floor[i],[U,V]=floor[j],L=Math.hypot(U-u,V-v)
   if(L<.02)return
   const q=Math.atan2(V-v,U-u),low=-33,high=-20.06
   m.quad([u,low,v],[u,high,v],[U,high,V],[U,low,V],concrete)
   m.quad([U,low,V],[U,high,V],[u,high,v],[u,low,v],concrete)
   const [X,Z]=world((u+U)/2,(v+V)/2);m.frame(X,0,Z,a+q)
   m.box(0,high,0,L,.24,.35,cap)
   // Recessed horizontal glazing and vertical fins under projecting lintels.
   if(L>6){
     const n=Math.max(3,Math.round(L/1.63))
     m.box(0,high-2.76,0,L-.51,2.87,.118,glass)
     m.box(0,high-1.29,0,L+.05,.21,.68,cap)
     m.box(0,high-4.18,0,L+.05,.23,.51,joints)
     for(let t=0;t<=n;t++){
       const X=(L-.5)*(t/n-.5)
       if(t%4===0||t===n)m.box(X,high-4,0,.32,8,.77,concrete)
       else m.box(X,high-2.76,0,.074,2.91,.28,dark)
     }
   }
   m.frame(x,0,z,a)
 }
 for(let i=0;i<floor.length;i++)rim(i,(i+1)%floor.length)
 for(const [A,B,C] of T.ShapeUtils.triangulateShape(floor.map(([u,v])=>new T.Vector2(u,v)),[])){
   const P=k=>[floor[k][0],-20.06,floor[k][1]]
   m.tri(P(A),P(C),P(B),joints)
 }
 // A concrete lintel, an inclined studio roof with a continuous north
 // clerestory, and pairs of thin fins supporting the elevated span.
 for(const u of columns)for(const U of [u-3.05,u+3.05]){
   box(U-.59,33.72,U+.59,45.58,-33,-13.74)
   m.box(U,-14.03,39.65,1.71,.64,12.15,joints)
 }
 box(-98.14,33.55,98.94,46.08,-13.85,-9.37)
 box(-98.38,33.32,99.18,46.32,-13.9,-13.5,cap)
 box(-98.38,33.32,99.18,46.32,-9.46,-9.18,cap)
 box(-97.95,36.92,98.82,37.34,-9.23,-3.94,glass)
 for(let i=0;i<=100;i++){
   const u=-98.14+i*1.9708
   m.box(u,-6.47,37.076,.109,5.29,.84,cap)
   if(i%4===0)m.box(u,-11.53,46.114,.055,4.1,.11,joints)
 }
 for(const sign of [-1,1]){
   const u=sign===-1?-98.14:98.94
   m.tri([u,-9.19,37],[u,-3.86,37],[u,-9.19,42.9],concrete)
   m.tri([u,-9.19,42.9],[u,-3.86,37],[u,-9.19,37],concrete)
 }
 m.quad([-98.25,-3.79,36.79],[-98.25,-9.13,43.01],[99.1,-9.13,43.01],[99.1,-3.79,36.79],concrete)
 m.box(.4,-3.8,36.9,197.5,.21,.53,cap)
 for(let i=0;i<=28;i++){
   const X=-98.19+197.19*i/28
   m.rod([X,-3.746,36.79],[X,-9.086,43.01],.048,.048,cap)
 }
 // Reuse the campus concrete, with local rectified UVs.
 for(let k=0;k<m.pos.length;k+=9){
   if(m.col[k]<=0||m.col[k]>.001||m.col[k+1]!==1||m.col[k+2]!==1)continue
   const pts=[0,3,6].map(i=>[...local(m.pos[k+i],m.pos[k+i+2]),m.pos[k+i+1]])
   const span=j=>Math.max(...pts.map(p=>p[j]))-Math.min(...pts.map(p=>p[j]))
   const horizontal=span(2)<.01,idx=span(0)>=span(1)?0:1
   for(let i=0;i<3;i++){
     const q=k+i*3
     m.col[q]=-3;m.col[q+1]=pts[i][idx]/4;m.col[q+2]=pts[i][horizontal?1-idx:2]/4
   }
 }
 return m
}
