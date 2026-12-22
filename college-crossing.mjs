// Mapped pedestrian bridges at the south end of Campus Pond. Deck ends
// follow the OSM centerlines. The island edge, walk width and railing
// spacing are approximate. Basis for horizontal dimensions is MassGIS 2025.
import * as T from 'three'
import map from '../src/map.json' with {type:'json'}
import {grade} from './college-site.mjs'
const level=-27.89
const bank=[[-954.45,172.82],[-954.34,170.25],[-953.48,168.34],[-951.21,166.97],
 [-947.28,167.09],[-942.98,168.26],[-939.14,170.14],[-937.28,172.46],
 [-936.86,174.94],[-937.6,176.77],[-940.34,178],[-944.1,178.12],
 [-948.2,176.87],[-951.28,175.29]]
const row=i=>{
 const [,t,p]=map.roads[i]
 if(t!==-2)throw Error('Campus crossing centerline changed')
 return Array.from({length:p.length/2},(_,j)=>p.slice(j*2,2*j+2))
}
const cap='#c0bba9',side='#999580',steel='#95968e',dark='#464e4c'
export function crossing(m,trees){
 m.frame()
 function surface(start,id){
   for(let i=start;i<m.col.length;i+=3){
     m.col[i]=id;m.col[i+1]=m.pos[i]/4;m.col[i+2]=m.pos[i+2]/4
   }
 }
 const links=[]
 const stations=row(6054)
 function rail(A,B,H,K){
   const [x,z]=A,[u,v]=B,n=Math.ceil(Math.hypot(u-x,v-z)/.16)
   for(const y of [.18,.96,1.055])m.rod([x,H+y,z],[u,K+y,v],.027,.027,steel,6)
   for(let j=0;j<=n;j++){
     const t=j/n,X=x+(u-x)*t,Z=z+(v-z)*t,Y=H+(K-H)*t
     const post=j%8===0||j===n
     m.box(X,Y+.53,Z,post?.056:.018,post?1.06:.81,post?.056:.018,post?steel:'#a8a79e')
   }
 }
 function span(A,B,y,h,w,hasRail){
   const [x,z]=A,[u,v]=B,L=Math.hypot(u-x,v-z),dx=(z-v)/L,dz=(u-x)/L
   const left=[x-dx*w,y,z-dz*w],right=[x+dx*w,y,z+dz*w]
   const end=[u+dx*w,h,v+dz*w],far=[u-dx*w,h,v-dz*w]
   const start=m.col.length; m.quad(left,right,end,far,cap);surface(start,-13)
   const deep=p=>[p[0],p[1]-.267,p[2]]
   m.quad(right,deep(right),deep(end),end,side)
   m.quad(far,deep(far),deep(left),left,side)
   m.quad(deep(left),deep(far),deep(end),deep(right),dark)
   for(const s of [-1,1]){
     const X=x+dx*w*s,Z=z+dz*w*s,U=u+dx*w*s,V=v+dz*w*s
     if(hasRail)rail([X,Z],[U,V],y,h)
   }
   if(hasRail){
     links.push([x,z,y,u,v,h,w])
     for(let i=0;i<11;i++){
       const t=(i+.4)/11,X=x+t*(u-x),Z=z+t*(v-z),Y=y+t*(h-y)
       m.quad([X-dx*w,Y+.006,Z-dz*w],[X+dx*w,Y+.006,Z+dz*w],
         [X+dx*w+.018*dz,Y+.006,Z+dz*w-.018*dx],[X-dx*w+.018*dz,Y+.006,Z-dz*w-.018*dx],side)
     }
     for(const t of [.04,.96]){
       m.rod([x+(u-x)*t,-31,z+(v-z)*t],[x+(u-x)*t,Math.min(y,h)-.15,z+(v-z)*t],.59,.59,side,10)
     }
   }
 }
 for(const [i,start] of [[6080,true],[6072,false]]){
   const [A,B]=row(i)
   if((start?A[0]:B[0])!==(start?-963.8:-926.1))throw Error('Expected bridge bank')
   span(A,B,start?grade(...A)+.046:level, start?level:grade(...B)+.043,1.074,true)
 }
 const ring=bank.map(([x,z])=>[x,level-.037,z])
 for(const tri of T.ShapeUtils.triangulateShape(bank.map(([x,z])=>new T.Vector2(x,z)),[])){
    const [a,b,c]=tri.map(i=>ring[i])
    const start=m.col.length;m.tri(a,c,b,'#72763e');surface(start,-12)
 }
 for(let i=0;i<ring.length;i++){
   const A=ring[i],B=ring[(i+1)%ring.length]
   m.quad(A,[A[0],-31,A[2]],[B[0],-31,B[2]],B,side)
   m.quad(B,[B[0],-31,B[2]],[A[0],-31,A[2]],A,side)
   m.rod(A,B,.126,.126,cap,7)
 }
 for(let j=1;j<stations.length;j++){
   const point=stations[j]
   span(stations[j-1],point,level,level,1.076,false)
   // A circular slab joins adjacent sections at every inside corner.
   if(j<stations.length-1)for(let k=0;k<20;k++){
     const edge=n=>[point[0]+Math.sin(n*Math.PI*.1)*1.07,level+.008,point[1]+Math.cos(n*Math.PI*.1)*1.07]
     const start=m.col.length;m.tri([point[0],level+.008,point[1]],edge(k),edge(k+1),cap);surface(start,-13)
   }
 }
 for(const [x,z,h] of [[-951,169.98,6.42],[-945.2,171.13,9.15],[-949.2,174.83,5.07]]){
    trees.push([x,z,h,h*.069,10,147,level-.06])
 }
 return {level,bank,links,stations}
}
