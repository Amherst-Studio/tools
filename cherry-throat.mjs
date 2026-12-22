// Town of Amherst, MA 2009 Landbase TOA09_ROAD FID 5 RD-PAV, outer boundary,
// from vertex 350. Coordinates in metres east/south of (-72.515,42.39).
// https://www.arcgis.com/sharing/rest/content/items/8ac63f8b93674729b2c7c0a3bb53ac39/data
// Source SHA-256 dbdfffcfd5fcc1ce58caefc97fc2507ff32768a7c45d53a5861395543f1a68ff
// Ties to registered road 717 (© OpenStreetMap contributors, ODbL).
// The source is historical. The end blends are inferred, not surveyed curbs.
export const surveyedSouth=[
 [626.0138,-1093.7054],[631.1232,-1091.3349],[631.3923,-1091.2048],[633.0597,-1090.399],
 [636.1945,-1088.8839],[636.9444,-1088.4032],[637.6518,-1087.862],[638.3122,-1087.2639],
 [638.9207,-1086.6132],[639.4733,-1085.9142],[639.9663,-1085.1718],[640.396,-1084.391],
 [640.7745,-1083.4677],[641.0913,-1082.5215],[641.3453,-1081.5562],[641.5354,-1080.5762],
 [641.6606,-1079.5856],[641.7205,-1078.5887],[641.6354,-1076.7782],[641.616,-1074.9652],
 [641.6621,-1073.1523],[641.7739,-1071.342]
]
const add=([x,z],[a,b],s=1)=>[x+a*s,z+b*s]
const delta=(a,b)=>add(a,b,-1)
const len=([x,z])=>Math.hypot(x,z)
const unit=([x,z],r=Math.hypot(x,z))=>[x/r,z/r]
const normal=([x,z])=>[-z,x]
const dot=([x,z],[a,b])=>x*a+z*b
const sat=t=>Math.max(0,Math.min(1,t))
const smooth=t=>sat(t)**2*(3-2*sat(t))
function chain(points){
 let at=0
 const lines=points.slice(1).map((b,i)=>{
   const a=points[i],d=delta(b,a),l=len(d),s=at
   at+=l
   return {a,d,l,s}
 })
 const nearest=p=>{
   let best=Infinity,station
   for(const {a,d,l,s} of lines){
     const u=sat(dot(delta(p,a),d)/(l*l)),r=len(delta(p,add(a,d,u)))
     if(r<best){best=r;station=s+l*u}
   }
   return station
 }
 const position=u=>{
   const {a,d,l,s}=lines.find(q=>q.s+q.l>=u)??lines.at(-1)
   return add(a,d,sat((u-s)/l))
 }
 return {nearest,position}
}
export function southReturn(loop,half=24*.3048/2){
 const idx=loop.findIndex((x,i)=>i%2===0&&x===649.7&&loop[i+1]===-1088.3)
 if(idx<2||loop[idx-2]!==631.4||loop[idx-1]!==-1095.9||loop.at(-2)!==649.7||loop.at(-1)!==-1088.3||Math.abs(half-3.6576)>.00001)
    throw Error('Review Cherry Lane south return ties')
 const p=i=>loop.slice(idx+i*2,idx+i*2+2)
 const a=p(-1),ab=delta(p(0),a),steps=Math.ceil(len(ab)/1.56),u=unit(ab)
 const start=add(add(a,normal(u),half),ab,4/steps)
 const edge=i=>add(p(i),normal(unit(delta(p(i+1),p(i-1)))),half+.01)
 const c=edge(2),cd=delta(edge(3),c),v=unit(cd),end=add(c,cd,.502)
 if(steps!==13||len(delta(start,[635.6279,-1090.1837]))>.0001||len(delta(end,[642.7978,-1075.4943]))>.0001)
   throw Error('Review south tie stationing')
 const path=chain(surveyedSouth),s=path.nearest(start),e=path.nearest(end)
 const sample=[start]
 for(let i=1;i<84;i++){
   const t=(e-s)*i/84,P=path.position(s+t)
   const from=add(start,u,dot(delta(P,start),u))
   const to=add(end,v,dot(delta(P,end),v))
   sample.push(add(add(P,delta(from,P),smooth(1-t/4.8)),delta(to,P),smooth(1-(e-s-t)/5.4)))
 }
 sample.push(end)
 // Close only inside the existing swept road. Never change loop routing or width.
 const polygon=[...sample,add(end,normal(v),-.90),p(2),p(1),p(0),add(start,normal(u),-.90)]
 return {start,end,sample,polygon,u,v}
}

// Run after sweepCorners in architecture.mjs. The sampler used by wheels,
// wet surfaces and grass shares these 0.5 m texels. Keep NOAA in alpha and
// existing lane wear on solid pavement. 86,86,101 matches sweepCorners.
export function paveSouthReturn(key,pixels,loop){
 if(key!=='4,-8')return 0
 if(pixels.length!==288*288*4)throw Error('Unexpected ground resolution')
 const {polygon,sample}=southReturn(loop)
 const left=4*144,top=-8*144
 const X=polygon.map(q=>2*(q[0]-left)),Z=polygon.map(q=>2*(q[1]-top))
 let count=0
 for(let j=Math.floor(Math.min(...Z));j<=Math.max(...Z);j++)
 for(let i=Math.floor(Math.min(...X));i<=Math.max(...X);i++){
   const x=i+.5,z=j+.5,k=4*(i+288*j)
   if(pixels[k+1]===86&&pixels[k+2]===101&&pixels[k]>=79&&pixels[k]<=89)continue
   let inside=false
   for(let a=0,b=X.length-1;a<X.length;b=a++){
     if((Z[a]>z)!==(Z[b]>z)&&x<X[a]+(X[b]-X[a])*(z-Z[a])/(Z[b]-Z[a]))inside=!inside
   }
   // Extend the material 10 cm under the 21–32 cm curb. Otherwise the
   // bilinear tap and 6.7 cm ground jitter can paint lawn in the gutter.
   // Restrict this padding to the exposed return, never the closing legs.
   for(let a=1;!inside&&a<sample.length;a++){
     const dx=X[a]-X[a-1],dz=Z[a]-Z[a-1],u=x-X[a-1],v=z-Z[a-1]
     const t=sat((u*dx+v*dz)/(dx*dx+dz*dz))
     inside=(u-t*dx)**2+(v-t*dz)**2<.2**2
   }
   if(inside){pixels.set([86,86,101],k);count++}
 }
 return count
}
