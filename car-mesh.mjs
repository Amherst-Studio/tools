// Small, indexed surface builder for the original street vehicle set.
// Local +Y is up. The conversion to Unity's north-facing +Z happens on export.
export const add=(p,q,k=1)=>p.map((x,i)=>x+q[i]*k)
export const mix=(p,q,k)=>p.map((x,i)=>x+(q[i]-x)*k)
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
const dot=(p,q)=>p.reduce((s,x,i)=>s+x*q[i],0)
const unit=p=>{const n=Math.hypot(...p);if(n<1e-20)throw Error('undefined normal');return p.map(x=>x/n)}
const flip=p=>p.map(x=>-x)
export const up=[0,1,0],side=[1,0,0],end=[0,0,1]
export const arc=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n,i))
export const circle=(n,f)=>arc(n,t=>f(t*2*Math.PI))
// Each parametric patch owns its vertex normals. Soft body highlights stop
// at panel breaks. Double-sided ironwork uses the same tangent calculation.
export class Surface{
 constructor(){this.data=[];this.tris=[]}
 vert(p,n,c,v=0){
    const id=this.data.length/8
    this.data.push(p[0],p[1],-p[2],n[0],n[1],-n[2],c,v)
    return id
 }
 mesh(u,v,point,normal,mat){
   const cols=u+1,at=this.data.length/8
   let reverse=false
   const e=.0001
   for(let j=0;j<=v;j++)for(let i=0;i<=u;i++){
      const a=i/u,b=j/v,P=point(a,b)
      const du=add(point(Math.min(1,a+e),b),point(Math.max(0,a-e),b),-1)
      const dv=add(point(a,Math.min(1,b+e)),point(a,Math.max(0,b-e)),-1)
      const h=typeof normal==='function'?normal(a,b):normal
      const raw=cross(du,dv)
      let N=Math.hypot(...raw)<1e-14?unit(h):unit(raw)
      if(i===0&&j===0)reverse=dot(N,h)<0
      if(dot(N,h)<0)N=flip(N)
      this.vert(P,N,mat,b)
      if(!i||!j)continue
      const d=at+j*cols+i,c=d-1,r=d-cols,l=r-1
      if(reverse)this.tris.push(l,r,d,d,c,l)
      else this.tris.push(l,c,d,d,r,l)
   }
 }
 patch(a,b,c,d,m,h=unit(cross(add(b,a,-1),add(d,a,-1)))){
    this.mesh(1,1,(s,t)=>mix(mix(a,b,s),mix(d,c,s),t),h,m)
 }
 box(x,y,z,w,h,d,m){
    for(const s of [-1,1]){
      this.mesh(1,1,(i,j)=>[x+s*w/2,y+(i-.5)*h,z+(j-.5)*d],[s,0,0],m)
      this.mesh(1,1,(i,j)=>[x+(i-.5)*w,y+s*h/2,z+(j-.5)*d],[0,s,0],m)
      this.mesh(1,1,(i,j)=>[x+(i-.5)*w,y+(j-.5)*h,z+s*d/2],[0,0,s],m)
    }
 }
 // Polygonal tubes with a transported tangent, including bent pillars.
 tube(points,radius,m,n=6){
   let last,prior
   for(let j=0;j<points.length;j++){
     const p=points[j],D=unit(add(points[Math.min(points.length-1,j+1)],points[Math.max(0,j-1)],-1))
     const B=unit(cross(D,prior||(Math.abs(D[1])>.91?side:up))),A=unit(cross(B,D))
     prior=A
     const row=[]
     for(let i=0;i<n;i++){
       const t=i*Math.PI*2/n,N=add(A.map(q=>q*Math.cos(t)),B,Math.sin(t))
       row.push(this.vert(add(p,N,typeof radius==='number'?radius:radius[j]),N,m))
     }
     if(last)for(let i=0;i<n;i++){
       const k=(i+1)%n
       this.tris.push(last[i],row[i],row[k],row[k],last[k],last[i])
     }
     last=row
   }
 }
 oval(x,y,z,w,h,d,m,n=12,k=7){
   const q=(s,t)=>{let a=s*Math.PI*2,b=(t-.5)*3.137;return [Math.cos(a)*Math.cos(b),Math.sin(b),Math.sin(a)*Math.cos(b)]}
   this.mesh(n,k,(s,t)=>add([x,y,z],q(s,t).map((u,i)=>u*[w,h,d][i])),q,m)
 }
 bytes(){
   const count=this.data.length/8
   if(count>65535||!this.data.every(Number.isFinite)||this.tris.some(n=>n>=count||n<0))throw Error('Bad fleet mesh '+count)
   return Buffer.concat([Buffer.from(new Uint32Array([count,this.tris.length]).buffer),Buffer.from(new Float32Array(this.data).buffer),Buffer.from(new Uint16Array(this.tris).buffer)])
 }
}
