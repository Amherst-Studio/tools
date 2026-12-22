// Same centerlines and station widths as the foreground. Densify the existing
// valley texture near town, leaving the background at its original 12 m.
import {readFileSync as read,writeFileSync as write,mkdirSync,existsSync} from 'node:fs'
import {createCanvas,ImageData} from '@napi-rs/canvas'
import map from './map-native.mjs'
import {width} from './widths.mjs'
import assert from 'node:assert/strict'

const root='Unity/Assets/Resources/',cover=read(root+'Horizon.bytes')
// A fresh installation first builds the playable base valley. After an
// offline survey, require the current source digests before updating it.
const useSurvey=!process.argv.includes('--base-only')&&
 (process.argv.includes('--survey')||existsSync((process.env.AMHERST_GROUND||'.cache/verges/survey')+'/base.rgba'))
const detail=useSurvey?await import('./verges.mjs'):null
detail?.verifyPages()
const n=8192,W=2616,H=1800
assert.equal(cover.length,W*H*4)
const clamp=(v,l,u)=>Math.min(Math.max(l,v),u)
const east=x=>(x+10368+clamp(x+7200,0,13248)+(26/3)*clamp(x+3024,0,6048))/12
const south=z=>(z+8496+clamp(z+7056,0,15120)+(26/3)*clamp(z+3744,0,6912))/12
function axis(start,low,high,innerLow,innerHigh,max,project){
 const out=new Float64Array(n)
 const a=project(low),b=project(high),c=project(innerLow),d=project(innerHigh)
 for(let i=0;i<n;i++){
   const t=i+.5
   const coord=t-clamp(t-a,0,b-a)/2-clamp(t-c,0,d-c)*13/32
   assert(Math.abs(project(start+coord*12)-t)<1e-5)
   out[i]=clamp(coord-.5,0,max-1.00001)
 }
 return out
}
const cols=axis(-10368,-7200,6048,-3024,3024,W,east)
const rows=axis(-8496,-7056,8064,-3744,3168,H,south)
const bytes=new Uint8ClampedArray(n*n*4),mask=new Uint8Array(n*n)
for(let y=0;y<n;y++){
  const z=rows[y],v=Math.floor(z),b=z-v
  for(let x=0,p=4*n*(n-y-1);x<n;x++,p+=4){
    const u=cols[x],i=u|0,a=u-i,k=(v*W+i)*4
    for(let t=0;t<3;t++){
      const j=k+t,l=j+4*W
      bytes[p+t]=(1-b)*((1-a)*cover[j]+a*cover[j+4])+b*((1-a)*cover[l]+a*cover[l+4])
    }
    bytes[p+3]=255
  }
}
let segments=0,roads=0
// Work in map metres, including where the horizon atlas changes density.
// Area coverage softens the edges. Accumulate max at intersections so
// repeated centerline samples never build up a dark joint.
for(const [name,t,p] of map.roads){
 if(t<0)continue
 roads++
 const w=width(t,name,p),half=k=>(Array.isArray(w)?w[k]:w)*.5
 for(let k=2;k<p.length;k+=2){
   const ax=p[k-2],az=p[k-1],bx=p[k],bz=p[k+1],dx=bx-ax,dz=bz-az
   const len2=dx*dx+dz*dz,r=half(k/2-1),q=half(k/2)
   assert(Number.isFinite(len2+r+q)&&r>0&&q>0)
   if(len2<.0001)continue
   segments++
   const span=Math.max(r,q)+8
   const l=Math.max(0,Math.floor(east(Math.min(ax,bx)-span)))
   const u=Math.max(0,Math.floor(south(Math.min(az,bz)-span)))
   const h=Math.min(n,Math.ceil(south(Math.max(az,bz)+span)))
   const e=Math.min(n,Math.ceil(east(Math.max(ax,bx)+span)))
   for(let y=u;y<h;y++){
     const z=(rows[y]+.5)*12-8496
     for(let x=l;x<e;x++){
       const a=(cols[x]+.5)*12-10368
       const t=clamp(((a-ax)*dx+(z-az)*dz)/len2,0,1)
       const offX=a-ax-t*dx,offZ=z-az-t*dz
       const center=Math.sqrt(offX*offX+offZ*offZ),rad=r+(q-r)*t
       const smooth=a>=-3024&&a<=3024&&z>=-3744&&z<=3168?.54:
         (a< -7200||a>6048||z< -7056||z>8064)?6:3
       const coverage=clamp((rad-center+smooth)/(2*smooth),0,1)*Math.min(rad/smooth,1)
       const m=y*n+x
       mask[m]=Math.max(mask[m],Math.round(coverage*255))
     }
   }
 }
}
let pixels=0
for(let y=0;y<n;y++)for(let x=0;x<n;x++){
 const alpha=mask[y*n+x]/255
 if(!alpha)continue
 pixels++
 const offset=((n-1-y)*n+x)*4
 // The base asphalt picks up a cool sky tint, even in the sun.
 for(let i=0;i<3;i++)bytes[offset+i]=bytes[offset+i]*(1-alpha)+(i===0?72:i===1?73:81)*alpha
}
// Splat the actual marked triangles into the inner atlas. They are clipped
// at 3 m terrain nodes, so four stratified samples cover the long slivers
// much better than the centroid alone. Preserve gaps at crossings.
const {index}=JSON.parse(read(root+'RoadRules.json'))
const paint=read('Unity/Assets/StreamingAssets/Amherst/paint.bin')
const stripe=new Map()
// The live middle distance now draws real marking triangles. Only the
// legacy bake needs a second, flattened copy in the background.
const flatPaint=process.argv.includes('--flat-paint')
let triangles=0
for(const [u,v,offset,size] of flatPaint?index:[]){
 if(u< -21||u>=21||v< -26||v>=22)continue
 const a=east(u*144),b=south(v*144)
 for(let i=offset;i<offset+size;i+=13){
   const type=paint[i]
   if(type>1)continue
   const x0=(paint.readUInt16LE(i+1)/400-4)/1.125+a
   const y0=(paint.readUInt16LE(i+3)/400-4)/1.125+b
   const x1=(paint.readUInt16LE(i+5)/400-4)/1.125+a
   const y1=(paint.readUInt16LE(i+7)/400-4)/1.125+b
   const x2=(paint.readUInt16LE(i+9)/400-4)/1.125+a
   const y2=(paint.readUInt16LE(i+11)/400-4)/1.125+b
   const area=Math.abs((x1-x0)*(y2-y0)-(x2-x0)*(y1-y0))*.125
   triangles++
   for(let k=0;k<4;k++){
     const x=((x0+x1+x2)/3+(k===0?x0:k===1?x1:k===2?x2:(x0+x1+x2)/3))*.5
     const y=((y0+y1+y2)/3+(k===0?y0:k===1?y1:k===2?y2:(y0+y1+y2)/3))*.5
     const key=(n-1-Math.floor(y))*n+Math.floor(x)
     const pair=stripe.get(key)??[0,0]
     pair[type]+=area;stripe.set(key,pair)
   }
 }
}
for(const [key,[white,gold]] of stripe){
 const amount=white+gold
 if(amount<.001)continue
 const x=key%n,y=n-1-Math.floor(key/n)
 // Reject parking and building paint outside the represented pavement.
 if(mask[y*n+x]<100)continue
 const alpha=Math.min(amount,1)
 for(let c=0;c<3;c++){
   const src=bytes[4*key+c],color=(white*[216,211,197][c]+gold*[237,176,45][c])/amount
   bytes[4*key+c]=Math.sqrt(src*src*(1-alpha)+color*color*alpha)
 }
}
detail?.surveyStreets(bytes,east,south)
const canvas=createCanvas(n,n),ctx=canvas.getContext('2d')
ctx.putImageData(new ImageData(bytes,n,n),0,0)
const jpg=canvas.toBuffer('image/jpeg',98)
write(root+'DistantStreets.jpg',jpg)
const summary={roads,segments,pixels,triangles,width:n,height:n,bytes:jpg.length}
mkdirSync(flatPaint?'output/houseline-study':'output/belfry-study',{recursive:true})
write(flatPaint?'output/houseline-study/streets.json':'output/belfry-study/streets.json',JSON.stringify(summary,null,2)+'\n')
console.log(summary)
