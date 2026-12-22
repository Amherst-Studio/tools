// A narrow vertical alignment pass on the 3 m collision lattice. Solve the
// adjacent bends together, including roads that meet at an OSM way boundary.
// All distances and height corrections in this module are in metres.
import {terrain} from './terrain.mjs'
import {edgeWidth} from './widths.mjs'
import {buried} from './road-layers.mjs'
import {clamp} from '../src/geo.js'
const pitch=11000,cell=(i,j)=>(i/48|0)+256*(j/48|0),slot=(i,j)=>i%48+48*(j%48)

export function verticalCurves(roads,grades,bridges,vertices,refine=false){
 const override=new Map(),deckGrid=new Map(),locked=new Set()
 for(let i=0;i<vertices.length;i+=2)override.set(vertices[i],vertices[i+1]*.001)
 for(const b of bridges){
   const R=b.end+b.half+51
   for(let z=Math.floor((b.z-R)/3);z<=Math.ceil((b.z+R)/3);z++)
   for(let x=Math.floor((b.x-R)/3);x<=Math.ceil((b.x+R)/3);x++){
     const s=(x*3-b.x)*b.u+(z*3-b.z)*b.v,t=(z*3-b.z)*b.u-(x*3-b.x)*b.v
     if((Math.abs(s)<=b.end+5&&Math.abs(t)<=b.half+8)||(Math.abs(s)<=b.end+46&&Math.abs(t)<=b.half+1))locked.add(x+3600+(z+3100)*pitch)
   }
   for(let i=Math.floor((b.x-R)/144);i<=Math.floor((b.x+R)/144);i++)
   for(let j=Math.floor((b.z-R)/144);j<=Math.floor((b.z+R)/144);j++){
     const k=i+256*j
     if(!deckGrid.has(k))deckGrid.set(k,[])
     deckGrid.get(k).push(b)
   }
 }
 let road
 function deck(x,z){
   const entries=deckGrid.get(Math.floor(x/144)+256*Math.floor(z/144))
   if(entries)for(const b of entries){
      const s=(x-b.x)*b.u+(z-b.z)*b.v
      if(Math.abs(s)>b.end||b.below.includes(road))continue
      const a=b.trace
      let v=a[1]
      for(let j=2;j<a.length;j+=2){
        v=a[j-1]+(a[j+1]-a[j-1])*clamp((s-a[j-2])/(a[j]-a[j-2]))
        if(s<=a[j])break
      }
      if(Math.abs((z-b.z)*b.u-(x-b.x)*b.v-v)<=b.half)return b.datum+s*b.slope
   }
 }
 const read=(i,j)=>override.get(i+j*pitch)??terrain(3*i-10800,3*j-9300)+.001*(grades.get(cell(i,j))?.[slot(i,j)]||0)
 function at(x,z){
   const d=deck(x,z);if(d!==undefined)return d
   const a=x/3+3600,b=z/3+3100,i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j
   return u+v<=1?read(i,j)*(1-u-v)+read(i+1,j)*u+read(i,j+1)*v:
       read(i+1,j+1)*(u+v-1)+read(i,j+1)*(1-u)+read(i+1,j)*(1-v)
 }
 // Detect curvature over several travelling lines at a different phase
 // from the evaluation probes. The middle line and both wheel tracks matter.
 const hotspots=new Map()
 function flag(x,z,amount){
   if(amount<(refine ? .78 : .91))return
   const i=Math.round(x/3+3600),j=Math.round(z/3+3100),k=i+j*pitch
   hotspots.set(k,Math.max(hotspots.get(k)||0,Math.min(6,amount)))
 }
 const knots=new Map(),junctions=[]
 for(road=0;road<roads.length;road++){
   if(buried.has(road))continue
   const [,type,points]=roads[road]
   const path=[]
   let dist=.25
   const step=1.2
   for(let j=2;j<points.length;j+=2){
     const x=points[j-2],z=points[j-1],dx=points[j]-x,dz=points[j+1]-z,d=Math.hypot(dx,dz)
     if(d<.001)continue
     for(;dist<d;dist+=step)path.push([x+dx*dist/d,z+dz*dist/d,Math.min(2.16,edgeWidth(type,points,j,dist/d)*.33)])
     dist-=d
   }
   for(let n=0;n<path.length;n++){
     const a=path[Math.max(0,n-2)],b=path[Math.min(path.length-1,n+2)]
     const dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz)||1
     path[n].push(-dz/d,dx/d)
   }
   for(const side of [-1,0,1]){
     let prev=0,diff=0,prev2=0,diff2=0
     for(let n=0;n<path.length;n++){
       const [u,v,r,s,t]=path[n],x=u+s*r*side,z=v+t*r*side,y=at(x,z)
       if(n>2){
         const m=path[n-1]
         flag(m[0],m[1],Math.abs(y-prev-diff)/.024)
       }
       if(n>1){
         const a=path[n-2],q=at(a[0]+a[3]*a[2]*side,a[1]+a[4]*a[2]*side)
         if(n>3){
           const m=path[n-2]
           flag(m[0],m[1],Math.max(Math.abs(y-q-(n%2?diff2:prev2))/.042,refine?0:Math.abs(y-q)/.476))
         }
         if(n%2)diff2=y-q;else prev2=y-q
       }
       diff=y-prev;prev=y
     }
   }
   if(path.length>3)for(let end=0;end<=1;end++){
     const x=points[end?points.length-2:0],z=points[end?points.length-1:1],key=x+','+z
     const p=path[end?path.length-4:3],dx=p[0]-x,dz=p[1]-z,d=Math.hypot(dx,dz)
     if(d<2.5)continue
     const slope=(at(p[0],p[1])-at(x,z))/d
     let arms=knots.get(key)
     if(!arms)knots.set(key,arms=[])
     for(const [u,v,g] of arms)if((u*dx+v*dz)/d<-.94){
       const mismatch=Math.abs(slope+g)
       if(mismatch<.16)flag(x,z,mismatch/.025)
       junctions.push([x,z,u,v,dx/d,dz/d,road])
     }
     arms.push([dx/d,dz/d,slope])
   }
 }
 // Smooth the actual road and its verges, fading out beyond the crest.
 // The plate energy vanishes on inclined planes as well as on level ones.
 const field=new Map()
 for(const [k,a] of hotspots){
   const radius=Math.ceil(6+.8*a),amp=refine?3*a:2.55*a**1.32
   for(let v=-radius;v<=radius;v++)for(let u=-radius;u<=radius;u++){
     const t=(u*u+v*v)/(radius*radius),j=k+u+v*pitch
     if(t>=1||j%pitch<2||j%pitch>10996||j<2*pitch||j>7796*pitch)continue
     const w=amp*(1-t)**3
     if(w>.001&&w>(field.get(j)||0))field.set(j,w)
   }
 }
 // Only the asphalt should contribute heights. On a cut across a hill the
 // retaining bank beyond the curb can change much faster than the lane.
 const distance=new Map()
 for(road=0;road<roads.length;road++){
   if(buried.has(road))continue
   const [,type,pts]=roads[road]
  for(let j=2;j<pts.length;j+=2){
   const x=pts[j-2],z=pts[j-1],dx=pts[j]-x,dz=pts[j+1]-z,len=Math.hypot(dx,dz)
   const N=Math.max(1,Math.ceil(len/1.5))
   for(let t=0;t<=N;t++){
    const a=(x+dx*t/N)/3+3600,b=(z+dz*t/N)/3+3100,k=Math.round(a)+Math.round(b)*pitch
    if(!field.has(k))continue
    for(let i=Math.floor(a-2);i<=a+2;i++)for(let l=Math.floor(b-2);l<=b+2;l++){
       const h=i+l*pitch,d2=(a-i)**2+(b-l)**2
       if(d2<(distance.get(h)??4.1))distance.set(h,d2)
    }
   }
  }
 }
 for(const [k,v] of field){
   const d2=distance.get(k)??100
   if(d2>3.9)field.delete(k)
   else field.set(k,v*clamp((3.9-d2)/2.2))
 }
 const ids=new Map()
 for(const k of field.keys())if(!locked.has(k))ids.set(k,ids.size+1)
 const n=ids.size+1,D=new Float64Array(n),B=new Float64Array(n)
 // Sparse normal matrix. Add each 3-point difference to its own
 // upper triangle so the two wheels and all roads share the same surface.
 const mat=Array.from({length:n},()=>new Map())
 for(const [k,i]of ids)D[i]=1+1/Math.max(.1,field.get(k))
 const pairs=new Map()
 function point(x,z){
   const a=x/3+3600,b=z/3+3100,i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j
   const k=i+pitch*j,h=u+v<=1
   return {x,z,y:at(x,z),nodes:[ids.get(h?k:k+pitch+1),ids.get(k+1),ids.get(k+pitch)],weights:[Math.abs(1-u-v),h?u:1-v,h?v:1-u]}
 }
 function row(p,q,r,w,l=1,h=1,margin=0){
   const bend=(p.y-q.y)*l+(r.y-q.y)*h
   const e=bend-clamp(bend,-margin,margin)
   pairs.clear()
   for(const pt of [p,q,r]){
     const f=pt===p?l:pt===q?-(l+h):h
     for(let j=0;j<3;j++){
       const i=pt.nodes[j]
       if(i)pairs.set(i,(pairs.get(i)||0)+pt.weights[j]*f)
     }
   }
   for(const [i,a]of pairs){
     const u=a*w
     D[i]+=a*u;B[i]-=e*u
     const m=mat[i]
     for(const [j,b]of pairs)if(j>i)m.set(j,(m.get(j)||0)+b*u)
   }
 }
 for(road=0;road<roads.length;road++){
   if(buried.has(road))continue
   const [,type,pts]=roads[road]
   let s=refine ? .17 : .31
   const a=[]
   for(let j=2;j<pts.length;j+=2){
     const x=pts[j-2],z=pts[j-1],u=pts[j]-x,v=pts[j+1]-z,d=Math.hypot(u,v)
     if(d<.0001)continue
     for(;s<d;s+=refine ? .865 : 1.05){
       const px=x+u*s/d,pz=z+v*s/d
       a.push({x:px,z:pz,w:field.get(Math.round(px/3+3600)+pitch*Math.round(pz/3+3100))||0})
     }
     s-=d
   }
   if(pts.length>2){
     const x=pts.at(-2),z=pts.at(-1)
     if(a.length&&Math.hypot(a.at(-1).x-x,a.at(-1).z-z)>.73)a.push({x,z,w:0})
   }
   for(let j=0;j<a.length;j++)if(a[j].w){
     const w=a[j].w
     for(let k=Math.max(0,j-4);k<=Math.min(j+4,a.length-1);k++){
       const q=a[k]
       if(q.tracks)continue
       const p=a[Math.max(0,k-2)],r=a[Math.min(a.length-1,k+2)]
       const dx=r.x-p.x,dz=r.z-p.z,d=Math.hypot(dx,dz)||1
       q.tracks=(refine?[-1.89,-1.43,-.63,0,.63,1.43,1.89]:[-2.04,-1.58,-.83,0,.83,1.58,2.04]).map(t=>point(q.x-dz*t/d,q.z+dx*t/d))
     }
     const c=a[j].tracks
     if(!refine)row(c[1],c[3],c[5],.38*w)
     for(const h of refine?[3,4]:[2,3]){
       if(j<h||j+h>=a.length)continue
       for(let k=0;k<c.length;k++){
         const p=a[j-h].tracks[k],r=a[j+h].tracks[k],q=c[k]
         const scale=(k===0||k===6 ? .28 : 1)*(h===2?2.8:1.3)
         if(refine){
           // A second phase considers broader wheelbase chords, including
           // between the original stations. Limit only excess curvature.
           row(p,q,r,w*scale*1.42,1,1,.008*h*.865)
           const l=Math.hypot(p.x-q.x,p.z-q.z),m=Math.hypot(q.x-r.x,q.z-r.z)
           if(Math.min(l,m)>1.1&&Math.abs(l-m)>.09)
             row(p,q,r,w*scale*.94,.865*h/l,.865*h/m,.008*h*.865)
           continue
         }
         row(p,q,r,w*scale)
         const d1=Math.hypot(p.x-q.x,p.z-q.z),d2=Math.hypot(r.x-q.x,r.z-q.z)
         if(Math.min(d1,d2)>.75&&Math.abs(d1-d2)>.18)
           row(p,q,r,w*scale*.72,h*1.05/d1,h*1.05/d2)
       }
     }
   }
 }
 // The two approaches of a through road must meet at the same grade.
 // Couple the tracks across artificial segment breaks in the source data.
 for(const [x,z,u,v,a,b,id] of junctions){
    const w=field.get(Math.round(x/3+3600)+pitch*Math.round(z/3+3100))||0
    if(!w||refine||roads[id][2].length===4)continue
    road=id
    const t=Math.hypot(a-u,b-v)
    for(const side of [-1.55,0,1.55]){
      const X=x-side*(b-v)/t,Z=z+side*(a-u)/t
      const mid=point(X,Z)
      for(const d of [2.5,4]){
        const left=point(X+u*d,Z+v*d),right=point(X+a*d,Z+b*d)
        row(left,mid,right,w*(d<3?1.8:.46))
        for(const [p,q] of [[u,v],[a,b]])row(mid,point(X+p*d,Z+q*d),point(X+p*d*2,Z+q*d*2),w*.36)
      }
    }
 }
 // Couple neighbouring corrections to avoid a step on the verge. This
 // term acts only on the change and leaves existing crossfall in place.
 for(const [k,i]of ids)for(const dir of [1,pitch]){
   const j=ids.get(k+dir)
   if(!j)continue
   const m=mat[Math.min(i,j)],idx=Math.max(i,j),w=refine ? .4 : .82
   m.set(idx,(m.get(idx)||0)-w)
   D[i]+=w;D[j]+=w
 }
 const ptr=new Int32Array(n+1)
 for(let i=0;i<n;i++)ptr[i+1]=ptr[i]+mat[i].size
 const col=new Int32Array(ptr[n]),weight=new Float64Array(ptr[n])
 for(let i=0;i<n;i++){
   let j=ptr[i]
   for(const [k,c]of mat[i]){col[j]=k;weight[j++]=c}
 }
 const x=new Float64Array(n),p=new Float64Array(n),ap=new Float64Array(n)
 let rr=0
 for(let i=1;i<n;i++){p[i]=B[i]/D[i];rr+=B[i]*p[i]}
 const initial=rr
 let iterations=0
 for(;iterations<550&&rr>initial*1e-10;iterations++){
   let den=0
   for(let i=1;i<n;i++)ap[i]=D[i]*p[i]
   for(let i=1;i<n;i++)for(let j=ptr[i];j<ptr[i+1];j++){
       const k=col[j]
       ap[i]+=weight[j]*p[k];ap[k]+=weight[j]*p[i]
   }
   for(let i=1;i<n;i++)den+=ap[i]*p[i]
   const alpha=rr/den
   let next=0
   for(let i=1;i<n;i++){
     x[i]+=alpha*p[i]
     B[i]-=alpha*ap[i]
     next+=B[i]*B[i]/D[i]
   }
   for(let i=1;i<n;i++)p[i]=B[i]/D[i]+p[i]*next/rr
   rr=next
 }
 let peak=0,touched=0,over=0
 for(const [k,i]of ids){
   if(!Number.isFinite(x[i]))throw Error('Non-finite alignment')
   const shift=Math.round(1000*clamp(x[i],-2.4,2.4))
   if(!shift)continue
   const u=k%pitch,v=Math.floor(k/pitch)
   override.set(k,read(u,v)+shift*.001)
   peak=Math.max(peak,Math.abs(shift));touched++
   if(Math.abs(shift)>500)over++
 }
 // Cap isolated bends without re-solving the already smooth neighbourhood.
 // Project the excess onto the original triangle vertices. Keep lower
 // curvatures inactive. Stagger centre spacing, wheelbase and lane tracks.
 if(refine){
   const constraints=[],shift=new Float64Array(n)
   for(road=0;road<roads.length;road++){
     if(buried.has(road))continue
     const pts=roads[road][2],line=[]
     const step=.42
     let s=.11
     for(let j=2;j<pts.length;j+=2){
       const x=pts[j-2],z=pts[j-1],u=pts[j]-x,v=pts[j+1]-z,d=Math.hypot(u,v)
       if(d<.001)continue
       for(;s<d;s+=step)line.push([x+u*s/d,z+v*s/d])
       s-=d
     }
     for(let h of [6,7])for(let j=h;j<line.length-h;j++){
       const [x,z]=line[j]
       if(!field.has(Math.round(x/3+3600)+pitch*Math.round(z/3+3100)))continue
       function track(i){
         const [x,z]=line[i],a=line[Math.max(0,i-h)],b=line[Math.min(line.length-1,i+h)]
         const u=b[0]-a[0],v=b[1]-a[1],d=Math.hypot(u,v)||1
         return [x,z,-v/d,u/d]
       }
       const a=track(j-h),b=track(j),c=track(j+h)
       for(const t of [-1.66,-1.46,-1.24,0,1.24,1.46,1.66]){
         const x1=a[0]+t*a[2],z1=a[1]+t*a[3],x2=b[0]+t*b[2],z2=b[1]+t*b[3],x3=c[0]+t*c[2],z3=c[1]+t*c[3]
         const bend=at(x1,z1)-2*at(x2,z2)+at(x3,z3)
         if(Math.abs(bend)<.017*step*h)continue
         pairs.clear()
         function add(q,scale){
           for(let k=0;k<3;k++){
             const i=q.nodes[k]
             if(i)pairs.set(i,(pairs.get(i)||0)+q.weights[k]*scale)
           }
         }
         add(point(x1,z1),1);add(point(x2,z2),-2);add(point(x3,z3),1)
         let norm=0
         for(const v of pairs.values())norm+=v*v
         if(norm>.02)constraints.push({weights:[...pairs],norm,bend,limit:.023*step*h})
       }
     }
   }
   for(let pass=0;pass<24;pass++)for(const c of constraints){
     let e=c.bend
     for(const [i,w] of c.weights)e+=w*shift[i]
     if(Math.abs(e)<=c.limit)continue
     const d=(e-Math.sign(e)*c.limit)*.82/c.norm
     for(const [i,w] of c.weights)shift[i]=clamp(shift[i]-w*d,-.045,.045)
   }
   let corrected=0,largest=0
   for(const [k,i] of ids){
     // A sharp bend can require a much larger correction on the outside
     // track than the inside. Cap the final displacement below a centimetre
     // so smoothing one lane cannot introduce a new step in its neighbour.
     const delta=clamp(Math.round(shift[i]*1000),-9,9)
     if(!delta)continue
     override.set(k,read(k%pitch,Math.floor(k/pitch))+delta*.001)
     corrected++;largest=Math.max(largest,Math.abs(delta))
   }
   console.log('Residual curvature constraints',constraints.length,'changed',corrected,'max mm',largest)
 }
 vertices.length=0
 for(const [k,v] of override)vertices.push(k,Math.round(v*1000))
 return {hotspots:hotspots.size,n,iterations,peak,touched,over}
}
