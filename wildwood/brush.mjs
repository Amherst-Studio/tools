// Numerical replica of the three existing Native Understory.Brush card
// envelopes. System.Random seeded with the same per-kind additive seed.
// Keep all alpha-transparent corners in the clearance test.
function random(seed){
 const m=2147483647,A=Array(56).fill(0)
 let a=161803398-Math.abs(seed),b=1,i=0,j=21
 A[55]=a
 for(let n=1;n<55;n++){let k=n*21%55;A[k]=b;b=a-b;if(b<0)b+=m;a=A[k]}
 for(let r=0;r<4;r++)for(let k=1;k<=55;k++){
  A[k]-=A[1+(k+30)%55];if(A[k]<0)A[k]+=m
 }
 return ()=>{
  i=i%55+1;j=j%55+1
  let d=A[i]-A[j]
  if(d===m)d--;if(d<0)d+=m
  return Math.fround((A[i]=d)/m)
 }
}
export function brush(id){
 const kind=(id-6)%3,R=random(kind*439+2639),vertices=[]
 for(let i=0;i<29;i++){
   const a=i*2.4+.38*R(),t=(i+.5)/29,angle=R()*2.8,s=Math.sin(a),c=Math.cos(a)
   const reach=(3.28+R()*.94)*Math.sqrt(t),rise=(8.4+2.75*R())*Math.sqrt(1-t)+1.62
   const len=Math.hypot(reach,rise),ca=Math.cos(angle),sa=Math.sin(angle)
   const col=(kind===0?(i%3===0?0:2):kind===1?(i%5===0?5:0):(i%4===0?1:2))+(i%2)*8
   for(let j=0;j<=2;j++){
     const f=j*.5,w=reach*(.056+.944*f*f),h=rise*(.14+f*.86)+Math.sin(f*Math.PI)*.72
     for(const side of [-1,1]){
       const b=(1.67+.42*f)*side
       vertices.push([s*w+b*(c*ca+s*rise/len*sa),h-b*reach/len*sa,c*w+b*(-s*ca+c*rise/len*sa),col,(1+side)/2,f])
     }
   }
 }
 return vertices
}
export function local(row){
 const [id,u,v,a,w,h,d,s]=row,c=Math.cos(a),b=Math.sin(a)
 return brush(id).map(([x,y,z,...rest])=>[u+c*x*w+b*z*d,v+b*x*w-c*z*d,s+h*y,...rest])
}
