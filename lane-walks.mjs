// Historic Amherst frontage geometry, in metres east and south. The town
// provides the footprints and point positions. The fixture designs, sizes,
// pole connections, colour and dressing are original interpretations.
import {ShapeUtils,Vector2} from 'three'
import plan from '../src/lane-fronts.json' with {type:'json'}
import {terrainPatch} from './hillside.mjs'
import {height} from './graded-height.mjs'
import {project,random} from '../src/geo.js'
import {landings,droppedEdge} from './walk-landings.mjs'
import {protectWalk} from './curb-margins.mjs'
import {sidewalk} from './path-clearance.mjs'
const iron='#393a37',steel='#696d68',edge='#929189',light='#e1dec6',black='#222424'
function arm(m,h){
 for(const y of [h,h-.467]){
    m.box(0,y,0,.235,.086,.228,steel)
    m.box(.13,y,0,.16,.102,.089,iron)
 }
 const p=[[.173,h,0],[.791,h+.304,0],[1.137,h+.414,0],[1.50,h+.48,0],[2.059,h+.48,0]]
 for(let i=1;i<p.length;i++)m.rod(p[i-1],p[i],.038,.039,edge,10)
 m.rod([.12,h-.469,0],[.99,h+.37,0],.027,.026,steel,8)
 // Rolled metal top, seal, stepped reflector and bottom lens.
 m.box(1.969,h+.47,0,.171,.133,.129,steel)
 m.ball(2.253,h+.485,0,.396,.121,.201,steel,true)
 m.box(2.238,h+.431,0,.68,.055,.34,iron)
 m.ball(2.275,h+.403,0,.252,.082,.148,light,true)
 m.box(2.043,h+.598,0,.08,.071,.078,'#4a5355')
}
function cabinet(m,id){
 const wide=id%3===0,w=wide?1.256:.827,h=wide?1.068:.88,d=wide?.845:.653
 const color=['#5c6753','#636955','#566855','#4b5a4b'][id%4],lid='#747864',joint='#333f39'
 m.box(0,-.087,0,w+.215,.372,d+.192,'#888373')
 m.box(0,.146,0,w+.06,.082,d+.04,joint)
 m.box(0,.177+h/2,0,w,h,d,color)
 m.box(0,h+.19,0,w+.053,.063,d+.049,lid)
 for(let s of [-1,1]){
    m.box(-w*.245,.171+h/2,s*(d*.5+.012),.031,h-.043,.026,joint)
    for(let y of [.32,h-.014])m.box(w*.362,y,s*(d*.5+.019),.073,.054,.041,steel)
    for(let i=0;i<6;i++)m.box(.082,.329+.052*i,s*(d*.5+.022),w*.456,.021,.025,joint)
 }
 m.box(w*.5+.009,h*.697,0,.022,h*.855,.012,joint)
 m.box(w*.5+.025,h*.711,-.089,.057,.165,.055,steel)
 m.box(w*.5+.021,h*.86,.145,.021,.101,.128,'#c0aa72')
 m.box(w*.5+.033,h*.86,.145,.006,.016,.089,'#624e3b')
}
export function lamp(m){
 const base='#4f5551'
 m.box(0,-.035,0,.575,.301,.575,'#999180')
 for(const u of [-.19,.19])for(const v of [-.19,.19])m.rod([u,.112,v],[u,.165,v],.033,.029,steel)
 m.box(0,.136,0,.464,.04,.464,base)
 m.rod([0,.152,0],[0,.647,0],.191,.161,base,12)
 m.rod([0,.625,0],[0,7.635,0],.133,.076,steel,12)
 m.rod([0,.611,0],[0,.69,0],.179,.154,edge,12)
 m.box(.124,1.162,0,.029,.354,.122,base)
 m.box(.14,1.162,0,.011,.289,.088,steel)
 m.rod([0,7.615,0],[0,7.686,0],.094,.082,iron,10)
 arm(m,7.35)
}
export function utility(m,id,lit){
 const tone=id%2?'#6b503e':'#78604a'
 m.rod([0,-.42,0],[0,10.23,0],.169,.114,tone,12)
 for(const [y,w,h]of [[1.715,.174,.048],[6.53,.154,.053],[9.37,.139,.067]])m.rod([0,y,0],[0,y+h,0],w,w,iron,12)
 m.box(.157,1.44,0,.018,.172,.098,'#b5a783')
 m.box(0,9.66,0,2.187,.166,.148,'#907455')
 for(const s of [-1,1])m.rod([0,8.642,0],[s*.826,9.638,0],.029,.032,steel)
 for(const u of [-.911,0,.911]){
    m.rod([u,9.72,0],[u,10.043,0],.049,.047,black,8)
    for(let j=0;j<3;j++)m.rod([u,9.793+j*.084,0],[u,9.844+j*.084,0],.088,.063,'#5c736b',8)
 }
 if(lit)arm(m,7.638)
 if(id===5281||id===3932){
    m.rod([-.34,7.21,0],[-.34,8.08,0],.21,.226,'#a09d8c',14)
    m.rod([-.34,8.05,0],[-.34,8.147,0],.24,.237,iron,14)
    for(const y of [7.264,7.949])m.box(-.169,y,0,.321,.07,.053,steel)
 }
}
// Separate material code for the inferred fillers so the source survey
// can still be independently measured in the shipped file. Both codes
// share the same world-space bitumen texture and one renderer group.
function bitumen(block,v,code){
 const [x,,z]=v[0],m=block(x,z).mesh,j=m.pos.length
 for(const [a,h,b] of v){
    m.pos.push(a,h,b)
    m.col.push(code,(a*.8+b*.6)/4.75,(-a*.6+b*.8)/4.75)
 }
 protectWalk(m.pos,j)
}
function dropEnds(block){
 for(const {a,b,c,d,path} of landings){
   if(!path)continue
   // The top of each triangle meets the survey at +31 mm and the road
   // at +7 mm. Clip against the same diagonals as the collision mesh.
   for(const tri of [[a,b,c],[c,d,a]]){
     const [A,B,C]=tri,dx=B[0]-A[0],dz=B[1]-A[1]
     const cross=(x,z)=>(z-A[1])*dx-(x-A[0])*dz
     const scale=(A===a?-.024:.024)/cross(...C),base=A===a?.031:.007
     terrainPatch(null,tri,0,(_,v)=>{
        for(let p of v)p[1]+=base+cross(p[0],p[2])*scale
        bitumen(block,v,-32)
     },2e-7) // Keep narrow shards at 636,-1098 down to WalkLift precision.
   }
   // Close the cheeks only. No dark face across the travel direction.
   for(const [p,q,lo,hi] of [[b,c,.031,.007],[d,a,.007,.031],[c,d,.007,.007]]){
      const m=block(...p).mesh
      m.frame()
      const at=([x,z],h)=>[x,height(x,z)+h,z]
      m.quad(at(q,-.05),at(q,hi),at(p,lo),at(p,-.05),'#635f55')
   }
 }
}
export function frontages(block,roads){
 dropEnds(block)
 const poles=new Map()
 let triangles=0
 for(const [id,outer,holes]of plan.walks){
    const ring=p=>p.slice(0,-1).map(([x,z])=>new Vector2(x,z))
    const outline=ring(outer),voids=holes.map(ring),coords=[...outline,...voids.flat()]
    for(const t of ShapeUtils.triangulateShape(outline,voids)){
       const q=t.map(i=>coords[i].toArray())
       terrainPatch(null,q,.031,(ignored,v)=>{
          bitumen(block,v,-28)
          triangles++
       })
    }
    const r=random(id*70659)
    for(let i=1;i<outer.length;i++){
       const [x,z]=outer[i-1],[u,v]=outer[i],length=Math.hypot(u-x,v-z)
       const n=Math.max(1,Math.ceil(length/.67))
       const pt=(t,d,h)=>{
          let a=x+(u-x)*t-(v-z)*d/length,b=z+(v-z)*t+(u-x)*d/length
          return [a,height(a,b)+h,b]
       }
       if(length<.002)continue
       for(let j=0;j<n;j++){
          const c=pt((j+.5)/n,0,0),m=block(c[0],c[2]).mesh
          m.frame()
          if(!droppedEdge(id,i-1)){
             // Rolled mix at the verge, with outward, sky-facing normals.
             // A short mitre prevents pinholes between consecutive bevels.
             const toe=(k)=>{
                const t=k/n
                if(k>0&&k<n)return pt(t,.044,-.014)
                const end=k===n?i:i-1,last=outer.length-1
                const [a,b]=outer[end],[l,s]=outer[(end+last-1)%last],[r,j]=outer[(end+1)%last]
                const p=Math.hypot(a-l,b-s),q=Math.hypot(r-a,j-b)
                if(Math.min(p,q)<.003)return pt(t,0,-.014)
                const dx=(a-l)/p,dz=(b-s)/p,du=(r-a)/q,dv=(j-b)/q
                const d=Math.min(.044,.28*Math.min(p,q))/Math.max(.85,1+dx*du+dz*dv)
                const X=a-(dz+dv)*d,Z=b+(dx+du)*d
                return [X,height(X,Z)-.014,Z]
             }
             m.quad(toe(j+1),pt((j+1)/n,0,.031),pt(j/n,0,.031),toe(j),'#756e63')
          }
          if(r()<.37){
             const p=pt((j+r())/n,r()*.31-.155,.043)
             m.frame(...p,r()*6.28)
             const size=.024+r()*.04
             const tint=['#995b27','#a97738','#aa8544','#825529'][Math.floor(r()*4)]
             for(const k of [-1,1])m.quad([0,.007,size],[k*size*.7,.002,.49*size],[k*size*.46,.001,-.48*size],[0,.006,-size],tint)
          }
       }
    }
 }
 for(const [fid,kind,x,z]of plan.hardware){
    if(sidewalk(x,z,0))throw Error('Inspect sidewalk device '+fid)
    let closest={d:Infinity}
    for(const l of roads){
       const q=project(x,z,l.a,l.b)
       if(q.d<closest.d)closest=q
    }
    const angle=Math.atan2(closest.z-z,closest.x-x)
    const {mesh:m,solids}=block(x,z)
    const [w,d]=kind==='ELEC_BOX'?(fid%3===0?[1.47,1.037]:[1.042,.845]):kind==='LIGHT'?[.575,.575]:[.338,.338]
    solids.push([x,z,w,d,angle,[]])
    m.frame(x,height(x,z),z,angle)
    if(kind==='ELEC_BOX')cabinet(m,fid)
    else if(kind==='LIGHT')lamp(m)
    else {
       utility(m,fid,kind==='POLE-LT')
       poles.set(fid,[-.911,0,.911,0].map((u,i)=>m.point(u,i===3?6.58:10.039,0)))
    }
 }
 // One short west-end run. Do not continue wires into the newer loop.
 const circuits=[[6091,5286,5285,5281,3936,3935,3932,3937],[3935,3933,3932]]
 overhead(circuits,poles,block)
 console.log('Town frontages',plan.walks.length,'parts',triangles,'walk triangles',poles.size,'poles',plan.hardware.length,'fixtures')
}
export function overhead(circuits,poles,block){
 for(const chain of circuits)for(let i=1;i<chain.length;i++){
    const a=poles.get(chain[i-1]),b=poles.get(chain[i])
    const [x,,z]=a[1],d=Math.hypot(b[1][0]-x,b[1][2]-z)
    const m=block(x,z).mesh
    m.frame()
    const flip=Math.hypot(b[0][0]-a[0][0],b[0][2]-a[0][2])+Math.hypot(b[2][0]-a[2][0],b[2][2]-a[2][2])>
        Math.hypot(b[2][0]-a[0][0],b[2][2]-a[0][2])+Math.hypot(b[0][0]-a[2][0],b[0][2]-a[2][2])
    for(let k of [0,1,2,3]){
       const p=a[k],q=b[flip&&k<3?2-k:k]
       let prev=p
       for(let j=1;j<=15;j++){
          const t=j/15
          const cur=p.map((v,h)=>v+(q[h]-v)*t-(h===1?d*(k===3?.022:.017)*4*t*(1-t):0))
          const r=k===3?.019:.012
          m.rod(prev,cur,r,r,black,4)
          prev=cur
       }
    }
 }
}
