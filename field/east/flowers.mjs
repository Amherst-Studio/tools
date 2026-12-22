// Only the three established beds beside walk 2427. Read the original
// stalks and leaves before triangulation. Keep every root, tip, stalk,
// border stone, flower position and seed of the shared planting kit.
const add=(p,v,f)=>p.map((x,i)=>x+v[i]*f)
const sub=(a,b)=>a.map((x,i)=>x-b[i])
const unit=v=>v.map(x=>x/Math.hypot(...v))
const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d]
const up=[0,1,0]
export function eastFlowers(m,start,group){
 if(group<7||group>9)throw Error('East flower bed changed')
 const src=m.pos.splice(start),tone=m.col.splice(start)
 if(src.length!==(group===8?828:282)*9)throw Error('Check plant topology at 4571')
 const pt=(j,k=0)=>src.slice(9*j+k*3,9*j+k*3+3)
 const rgb=j=>tone.slice(9*j,9*j+3)
 const keep=(i,n)=>{
   m.pos.push(...src.slice(i*9,(i+n)*9))
   m.col.push(...tone.slice(i*9,(i+n)*9))
 }
 function tri(a,b,c,h,x=1,y=x,z=x){
   m.pos.push(...a,...b,...c)
   for(const f of [x,y,z])m.col.push(h[0]*f,h[1]*f,h[2]*f)
 }
 // A curved midrib, pinched shoulders, cupped lamina and narrow raised vein.
 function leaf(i,index,hosta){
   const foot=pt(i),tip=pt(i+2-Number(!hosta),hosta?0:1),knee=pt(i,1)
   const edge=pt(i,2),toneA=rgb(i),toneB=rgb(i+(hosta?3:2))
   const axis=sub(tip,foot),side=unit(cross(up,axis))
   const width=Math.abs(sub(edge,foot).reduce((n,a,k)=>n+a*side[k],0))
   const lift=knee[1]-foot[1]-axis[1]*(hosta?.45:.645)
   const phase=index*2.399963,twist=Math.sin(phase)*.26
   const spine=t=>add(add(add(foot,axis,t),up,lift*4*t*(1-t)),side,twist*width*Math.sin(3.14159*t))
   const T=[0,.18,.414,.658,.849,1],C=T.map(spine)
   for(const sign of [-1,1]){
     const h=sign<0?toneA:toneB
     const edge=T.map((t,k)=>{
       const w=[0,.61,.99,.867,.535,0][k]*width
       return add(add(C[k],side,sign*w),up,w*(-.28+.44*twist*sign+.09*Math.sin(phase+4*k)))
     })
     for(let k=0;k<5;k++){
       const c=.78+.37*T[k],d=.78+.37*T[k+1],v=edge[k],w=edge[k+1]
       if(k>0)tri(C[k],v,C[k+1],h,c+.14,c-.09,d+.14)
       if(k<4)tri(C[k+1],v,w,h,d+.14,c-.09,d-.09)
     }
   }
   const vein=(k,s)=>add(add(C[k],up,.00123),side,s*(.00104-.00014*k))
   for(let k=0;k<4;k++){
     const a=vein(k,1),b=vein(k,-1),c=vein(k+1,-1),d=vein(k+1,1)
     tri(a,b,c,toneA,1.27,1.27,1.44);tri(a,c,d,toneA,1.27,1.44,1.44)
   }
 }
 // Preserve the spiral of the old florets. Fold four individually curled
 // lobes towards a small warm centre, with a tapered stem under each cup.
 function blossom(foot,j,i,colour){
   const angle=2.4*(i+j),f=Math.sqrt(i/21)
   const dir=[Math.sin(angle),0,Math.cos(angle)]
   const p=add(add(foot,dir,.122*f),up,.162*(1-f))
   const n=unit(add(up,dir,1.92*f)),x=unit(cross(n,dir)),z=cross(n,x)
   const at=(a,r,h)=>add(add(add(p,x,r*Math.cos(a)),z,r*Math.sin(a)),n,h)
   const a=i*1.39+j*2.83,bark=[.111,.096,.029]
   for(let j=0;j<2;j++){
     const side=j?x:z,aa=add(foot,side,.0034),bb=add(foot,side,-.0034)
     const cc=add(p,side,-.0016),dd=add(p,side,.0016)
     tri(aa,bb,cc,bark);tri(aa,cc,dd,bark)
   }
   for(let k=0;k<4;k++){
     const t=a+1.571*k,r=.047+.007*Math.cos(1.1*i+3.7*k+j)
     const h=.016+.008*Math.sin(k+i*4.13),l=at(t-.64,r*.6,.006),w=at(t+.64,r*.6,.006)
     const v=at(t-.31,r,h-.004),y=at(t+.31,r,h+.003)
     tri(p,l,w,colour,.72,.96,1.05)
     tri(l,v,w,colour,.96,1.29,1.05)
     tri(v,y,w,colour,1.29,1.24,1.05)
   }
   const pollen=[.63,.375,.081],c=at(a,.008,.004),d=at(a+1.57,.008,.006)
   const f0=at(a+3.14,.008,.003),g=at(a+4.71,.008,.005)
   tri(c,d,f0,pollen);tri(c,f0,g,pollen,.93)
 }
 if(group===8){
   for(let j=0;j<9;j++){
     const base=j*86
     keep(base,8)
     for(let k=0;k<9;k++)leaf(base+8+4*k,9*j+k,false)
     const foot=pt(base+8);foot[1]=Math.max(...src.slice(9*base,9*(base+8)).filter((v,i)=>i%3===1))
     for(let k=0;k<21;k++)blossom(foot,j,k,rgb(base+44+2*k))
   }
 }else for(let k=0;k<38;k++)leaf(k*6,k,true)
 keep(src.length/9-54,54)
}
