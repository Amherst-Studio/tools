// Low shoulders, old gutter seams and windrows of leaves. Nothing here adds
// paint or routes. Preserve drive aprons, street junctions and the bespoke loop.
import {random,project} from '../src/geo.js'
import {height} from './graded-height.mjs'
import {edgeWidth,lineWidth} from './widths.mjs'
import {Model} from '../src/models.js'
import {edgeBlocks,atReturn} from './cherry-corners.mjs'
import {roadsideRails} from './cherry-rails.mjs'
import {frontages} from './lane-walks.mjs'
import {sidewalk} from './path-clearance.mjs'
import {landingGap,landings} from './walk-landings.mjs'
import {grate} from './storm-inlet.mjs'
import {loopSites,driveGap} from './loop-sites.mjs'
import {plantStreets} from './frontage-art.mjs'
import {onFrontage} from './frontage-surfaces.mjs'
import {homeAt} from './house-sites.mjs'
import map from './map-native.mjs'
const reach=new Map(),frontRoads=[],roads=[],aprons=[]
function block(x,z){
 const key=[Math.floor(x/144),Math.floor(z/144)].join()
 if(!reach.has(key))reach.set(key,{mesh:new Model(),trees:[],solids:[]})
 return reach.get(key)
}
for(let lot of homeAt.values())if(lot.drive&&!lot.drive.surveyed){
 const end=lot.drive.line.at(-1)
 aprons.push([...lot.world(...end),end[2]])
}
const fronts=[...loopSites.values()].map(h=>h.drive.surface)
const lanes=['Cherry Lane','Sheerman Lane','Weaver Circle','Emily Lane']
for(const [name,t,p]of map.roads){
 if(t<0)continue
 for(let i=2;i<p.length;i+=2){
  const a={x:p[i-2],z:p[i-1]},b={x:p[i],z:p[i+1]}
  if(lanes.includes(name))frontRoads.push({a,b})
  if(Math.min(a.x,b.x)>670||Math.max(a.x,b.x)<-60||Math.min(a.z,b.z)>-970||Math.max(a.z,b.z)<-1670)continue
  roads.push({name,t,path:p,k:i,a,b})
 }
}
function gap(x,z,path,index){
 let d=100
 for(const l of roads){
   if(l.path===path&&Math.abs(index-l.k)<7)continue
   if(x<Math.min(l.a.x,l.b.x)-15||x>Math.max(l.a.x,l.b.x)+15||z<Math.min(l.a.z,l.b.z)-15||z>Math.max(l.a.z,l.b.z)+15)continue
   const q=project(x,z,l.a,l.b)
   d=Math.min(d,q.d-lineWidth(l,q)/2)
 }
 return d
}
// Shared mitres follow the registered half widths. Do not join a gap cut
// for a driveway, crossing or surveyed curb return.
const strips=[],tail=[]
function section(a,b,x,z,w){
 const den=1+a.u*b.u+a.v*b.v
 if(den<1.85)throw Error('Review sharp shoulder bend at '+[x,z])
 const ux=-(a.v+b.v)*a.s/den,uz=(a.u+b.u)*a.s/den
 const rail=(d,h)=>[x+ux*(w+d),z+uz*(w+d),h]
 return [rail(-.18,.014),rail(-.067,.014),rail(.082,.021),rail((a.outer+b.outer)/2,.005)]
}
function append(row){
 const {cx,cz,u,v,s,p,w0,w1,step}=row,prev=tail[s+1]
 const x=cx-u*step/2,z=cz-v*step/2
 if(prev&&prev.p===p&&Math.hypot(x-prev.ex,z-prev.ez)<.0001){
   if(Math.abs(prev.w1-w0)>.0001)throw Error('Nonmatching shoulder widths at '+[x,z])
   row.start=prev.end=section(prev,row,x,z,w0)
   row.prev=prev;prev.next=row
 }else row.start=section(row,row,x,z,w0)
 row.ex=cx+u*step/2;row.ez=cz+v*step/2
 row.end=section(row,row,row.ex,row.ez,w1)
 tail[s+1]=row
 strips.push(row)
}
// Split convex pieces without moving the already-surveyed drain or path.
// Vertices carry their lift so a clipped bevel stays on its own plane.
function split(poly,dist){
 const a=[],b=[]
 let p=poly.at(-1),d=dist(p)
 for(const q of poly){
   const f=dist(q)
   if((d<0&&f>0)||(d>0&&f<0)){
     const t=d/(d-f),hit=p.map((e,i)=>e+(q[i]-e)*t)
     a.push(hit);b.push(hit)
   }
   if(f>=0)a.push(q)
   if(f<=0)b.push(q)
   d=f;p=q
 }
 return [a,b].filter(g=>g.length>=3)
}
function clearInlet(poly,inlet){
 const {u,v,s,drain:[x,z]}=inlet
 const along=([a,b])=>(a-x)*u+(b-z)*v
 const back=([a,b])=>((b-z)*u-(a-x)*v)*s-.247
 return subtract(poly,[q=>along(q)-.4,q=>-along(q)-.4,back])
}
function subtract(poly,planes){
 if(planes.some(f=>poly.every(q=>f(q)>=0)))return [poly]
 const clear=[]
 for(const f of planes){
    if(poly.every(q=>f(q)<=0))continue
    if(poly.every(q=>f(q)>=0)){clear.push(poly);break}
    const [outside,inside]=split(poly,f)
    clear.push(outside)
    if(!inside)break
    poly=inside
 }
 return clear
}
function painted(mesh,poly,paint){
 // Terrain samples lie on the 3 m grid, split along x+z=3n. Split the
 // narrow ribbon on those same lines, even where they cross tile seams.
 let pieces=[poly]
 for(const axis of [p=>p[0],p=>p[1],p=>p[0]+p[1]]){
   const d=poly.map(axis),min=Math.min(...d),max=Math.max(...d)
   for(let w=(Math.floor(min/3)+1)*3;w<max-1e-8;w+=3){
      pieces=pieces.flatMap(g=>split(g,p=>axis(p)-w))
   }
 }
 for(const piece of pieces){
   const verts=piece.map(([x,z,h])=>[x,height(x,z)+h,z])
   for(let i=2;i<verts.length;i++){
     const a=verts[0],b=verts[i-1],c=verts[i]
     const cross=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])
     if(Math.abs(cross)<1e-7)continue
     if(cross<0)throw Error('Inverted shoulder face '+[a,b,c])
     mesh.tri(a,b,c,paint)
   }
 }
}
// Carry the two sides of each surveyed cut straight across the shoulder.
// Stopping at the apron polygon alone leaves a raised bar on the road side.
const openings=landings.filter(e=>e.path).map(({a,b,len,w,h})=>{
   const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
   const along=([x,z])=>(x-a[0])*u+(z-a[1])*v
   const across=([x,z])=>(z-a[1])*u-(x-a[0])*v
   return [p=>-along(p)-.025,p=>along(p)-len-.025,p=>-across(p)-.27,p=>across(p)-Math.max(w,h)-.27]
})
function pavement(mesh,poly,paint){
 let pieces=[poly]
 // A complete 1.56 m station with its longest mitre fits within 3 m.
 if(landingGap(poly[0][0],poly[0][1])<3){
   for(const opening of openings)pieces=pieces.flatMap(p=>subtract(p,opening))
 }
 for(const p of pieces)painted(mesh,p,paint)
}
function dress(){
 for(const r of strips){
   r.m.frame()
   for(let i=0;i<3;i++){
     const face=[r.start[i],r.start[i+1],r.end[i+1],r.end[i]]
     if(r.s<0)face.reverse()
     let patches=[face]
     if(i===0)for(const q of [r.prev,r,r.next])if(q?.drain){
        patches=patches.flatMap(p=>clearInlet(p,q))
     }
     for(const poly of patches)pavement(r.m,poly,r.colors[i])
   }
 }
}
const foliage=['#8e6234','#a96e32','#d3943b','#bd8137','#916239','#834532','#815331','#9f7138','#a69646']
const stone=['#5f5c57','#565450','#605c55','#655f55','#776e5d']
let stations=0,leaves=0,trees=0
const placed=[]
for(const [n,l] of roads.entries()){
 const {name,t,path:p,k,a,b}=l
 if(!lanes.includes(name))continue
 const throat=p.findIndex((x,i)=>i%2===0&&x===649.7&&p[i+1]===-1088.3)
 if(name==='Cherry Lane'&&throat>=0&&k>throat)continue
 const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)
 if(len<.2)continue
 const u=dx/len,v=dz/len,steps=Math.ceil(len/1.56),step=len/steps
 const lower=random(n*5673121+7457),upper=random(n*888631+531)
 for(let s of [-1,1])for(let j=0;j<steps;j++){
   const f=(j+.5)/steps,w=edgeWidth(t,p,k,f)*.5
   const cx=a.x+f*dx,cz=a.z+f*dz
   if(cx>645||cx< -8)continue
   // The fitted south lip takes over at station 4/13 of the final
   // approach. The north side and earlier leaves retain their seeds.
   // The discarded tail is last on this segment's private random stream.
   if(name==='Cherry Lane'&&k===throat&&s===1&&j>=4){
     if(steps!==13||a.x!==631.4||b.x!==649.7)throw Error('Review Cherry south curb tie')
     continue
   }
   const r=cx>564?upper:lower,choose=arr=>arr[Math.floor(r()*arr.length)]
   function at(t,d,h){
     const x=cx+u*t-v*d*s,z=cz+v*t+u*d*s
     return [x,height(x,z)+h,z]
   }
   const [x,,z]=at(0,w,0)
   if(gap(x,z,p,k)<1.68)continue
   if(x>570&&z> -1140&&fronts.some(p=>driveGap(p,x,z)<1.05))continue
   if(onFrontage(x,z,.88)||aprons.some(([a,b,r])=>Math.hypot(x-a,z-b)<r+1.05))continue
   const site=block(x,z),m=site.mesh,arc=atReturn(x,z)
   m.frame()
   // Consume the same seeded choices regardless of clipping. The surveyed
   // locations, illustrative inlet poses and nearby trees remain stationary.
   const colors=[null,choose(stone)]
   colors[0]=choose(['#393936','#40413e','#4b4943'])
   const outer=.135+r()*.153
   colors.push(choose(['#71664c','#776447','#8d7f62','#76664a']))
   if(r()<.053)colors[0]='#4b4842'
   let drain
   if(r()<.028&&step>1.15&&!arc){
     const [gx,,gz]=at(0,w-.394,0)
     drain=[gx,gz,Math.atan2(v,u)]
     grate(m,...drain)
   }
   if(!arc)append({cx,cz,u,v,s,p,step,m,outer,colors,drain,
     w0:edgeWidth(t,p,k,j/steps)*.5,w1:edgeWidth(t,p,k,(j+1)/steps)*.5})
   const density=1.6+.82*Math.sin((cx+cz*.7)*.51)+.84*Math.sin((cz-cx*.6)*.16)
   for(let a=0;a<density*5;a++){
     const t=(r()-.5)*step,dist=r()<.64?w+.145-r()**3*1.22:w+.21+r()*.48
     const pt=at(t,dist,arc?.032+r()*.014:.041+r()*.014)
     m.frame(...pt,r()*6.28)
     let size=.029+r()*.046
     const fold=r()*.014,color=choose(foliage)
     if(landingGap(pt[0],pt[2])<.39)continue
     m.quad([-size*.29,0,.52*size],[0,fold,size*.88],[size*.33,0,.59*size],[0,fold,-size],color)
     for(const side of [-1,1]){
       m.quad([0,fold,.47*size],[side*.76*size,0,.55*size],[side*.5*size,0,-.33*size],[0,fold,-.66*size],color)
     }
     leaves++
   }
   if(r()<.64){
     const pt=at((r()-.5)*step,w+.27+r()*.42,0)
     m.frame(...pt,r()*6.28)
     for(let i=0;i<6;i++){
       const a=r()*.45,b=r()*.253
       // A bent blade, rooted at its own grade. The old broad triangles
       // stood up to 15 cm above a single shared origin on sloped lawns.
       const rise=.019+r()*.025,tint=choose(['#655f34','#88834e','#807848','#6c692c'])
       const [x,,z]=m.point(a,0,b)
       if(arc||landingGap(x,z)<.39||sidewalk(x,z,.078)||onFrontage(x,z,.07))continue
       const ground=height(x,z)-pt[1]
       m.quad([a-.008,ground-.006,b],[a+.008,ground-.006,b],[a+.022,ground+rise*.67,b+.014],[a+.011,ground+rise*.67,b+.014],tint)
       m.tri([a+.011,ground+rise*.67,b+.014],[a+.022,ground+rise*.67,b+.014],[a+.058,ground+rise,b+.021],tint)
     }
   }
   // High branching deciduous street trees, kept outside the shoulder
   // and door sight lines. Species and individual positions are interpretive.
   if((cx<47||cx>560&&cx<=564)&&r()<.126){
     let [a,y,b]=at(0,w+3.7+r()*2.2,0)
     if(onFrontage(a,b,2.56)||sidewalk(a,b,.57)||gap(a,b,p,k)<3.1||placed.some(([x,z])=>Math.hypot(a-x,b-z)<16))continue
     if([...homeAt.values()].some(h=>{
        const [u,v]=h.local(a,b),d=h.drive
        if(d&&d.line.some(([x,z,w])=>Math.hypot(u-x,v-z)<w+2.55))return true
        return v>0&&v<h.nearLocal[1]+2&&Math.abs(u)<5.3||h.parts.some(([l,t,r,b])=>u>l-5&&u<r+5&&v>t-5&&v<b+5)
     }))continue
     const size=.66+r()*.33
     block(a,b).trees.push([15+Math.floor(6*r()),a,y,b,r()*6.28,size,size*1.14,size])
     placed.push([a,b]);trees++
   }
   stations++
 }
}
dress()
plantStreets(block)
edgeBlocks(block)
frontages(block,frontRoads)
roadsideRails(block)
console.log('Residential shoulders',stations,'sections,',leaves,'leaves,',trees,'trees')
export default reach
