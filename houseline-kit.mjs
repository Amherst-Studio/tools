// Project our native kit's paint, shutters and glass onto a shared texture.
// World scale stays in the original transforms. The eaves, gables, chimney,
// dormers and porch remain geometry, so they turn correctly with the camera.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'

const dir='Unity/Assets/Resources/'
const sources=read('Unity/Assets/StreamingAssets/Amherst/kit.bin')
const detail=[]
for(let i=0;i<sources.length;){
 const n=sources.readUInt32LE(i)
 detail.push(new Float32Array(sources.buffer,sources.byteOffset+i+4,n/4))
 i+=4+n
}
const glass=await loadImage(dir+'Sashes.png'),planks=await loadImage(dir+'facades.png')
assert.equal(planks.width,2048);assert.equal(glass.width,1024)
const sheet=createCanvas(2048,2048),out=sheet.getContext('2d')
const gamma=c=>c<.0031308?c*12.92:1.055*c**(1/2.4)-.055
const channel=c=>Math.floor(Math.min(31,Math.max(0,Math.round(gamma(c)*31)))*255/31)
const color=rgb=>'rgb('+Array.from(rgb,channel).join()+')'
const ink=['#77766c','#e3dfcd','#885349','#744338','#ada398','#726d66','#b4b1a6','#f4f0e3','#827b70','#726a62']
const anchors=ink.map((_,i)=>[16+(i%5)*38,16+Math.floor(i/5)*38])
const elevations=[[12,12,232,92],[268,12,232,92],[12,136,168,151],[208,136,168,151]]
const shingles=[12,320,232,130],dormer=[404,136,92,106]
// Extend the edges into the mip gutter. Texture coordinates always point
// at interior texels, including along the rakes of the gable ends.
function put(c,[x,y,w,h]){
 const {width:a,height:b}=c
 out.drawImage(c,x,y,w,h)
 for(const i of [0,1]){
   const u=i?x+w:x-10,v=i?y+h:y-10
   out.drawImage(c,i*(a-1),0,1,b,u,y,10,h)
   out.drawImage(c,0,i*(b-1),a,1,x,v,w,10)
   for(const j of [0,1])out.drawImage(c,i*(a-1),j*(b-1),1,1,u,j?y+h:y-10,10,10)
 }
}
const mesh=[],summary=[]
function build(j,compact){
 const raw=detail[(compact?50:24)+j],n=raw.length/6
 const col=i=>raw.subarray((n+i)*3,(n+i+1)*3)
 const h=j<7?3.25:5.97,peak=h+3.85
 const ox=(j%4)*512,oy=Math.floor(j/4)*512
 const uv=(x,y)=>[(ox+x)/2048,1-(oy+y)/2048]
 const chip=i=>uv(272+anchors[i][0],333+anchors[i][1])
 const rect=([x,y,w,d],u,v)=>uv(x+u*w,y+v*d)
 if(!compact){
   out.save();out.translate(ox,oy)
   out.fillStyle=color(col(36));out.fillRect(0,0,512,512)
   const material=(r,left,bottom,w,height)=>{
     const c=createCanvas(r[2]*3,r[3]*3)
     c.getContext('2d').drawImage(planks,ox+left*512,oy+(1-bottom-height)*512,w*512,height*512,0,0,c.width,c.height)
     return c
   }
   for(let side=0;side<4;side++){
     const sign=side%2===0?1:-1,end=side>=2
     const width=end?11:16,top=end?peak:h,edge=width/2,plane=end?8:5.5
     const box=elevations[side],c=material(box,.5-edge/18,.52,width/18,top*.045)
     const g=c.getContext('2d')
     const pieces=[]
     for(let i=0;i<n;i+=3){
       const corners=[]
       for(let k=i;k<i+3;k++){
         const x=raw[3*k],y=raw[3*k+1],z=raw[3*k+2]
         corners.push([(0.5+sign*(end?-z:x)/width)*c.width,(1-y/top)*c.height,sign*(end?x:z),...col(k)])
       }
       const [a,b,d]=corners
       // Only the first 23 cm of wall detail. Deeper porch features and
       // the roof are modeled independently.
       if(a[2]<=plane+.0001||a[2]>plane+.23||corners.some(v=>Math.abs(v[2]-a[2])>.0001))continue
       const cross=(b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0])
       if(cross>=-.01)continue
       pieces.push({corners,paint:color(col(i)),depth:a[2]})
     }
     let panes=0
     for(const {corners,paint} of pieces.sort((a,b)=>a.depth-b.depth)){
       const [a,b,d]=corners
       if(a[3]===-1){
         // The two triangles in one sash share the same UV rectangle.
         if(a[0]!==b[0]&&Math.abs(a[1]-b[1])<.01&&a[0]<b[0]){
           const u=a[4]*1024,v=(1-d[5])*1024
           g.drawImage(glass,u,v,(b[4]-a[4])*1024,(d[5]-a[5])*1024,a[0],d[1],b[0]-a[0],a[1]-d[1])
           panes++
         }
       }else{
         g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.lineTo(d[0],d[1]);g.closePath()
         g.fillStyle=paint;g.fill();g.strokeStyle=paint;g.lineWidth=.42;g.stroke()
       }
     }
     assert.equal(panes,(end?2:4)+(j>=7?(end?2:5):0),'window count for '+j+' wall '+side)
     put(c,box)
   }
   put(material(shingles,.034,.03,.932,.45),shingles)
   const dorm=material(dormer,.10,.52,.15,.18),dg=dorm.getContext('2d')
   dg.fillStyle=ink[1];dg.fillRect(57,61,162,186)
   dg.drawImage(glass,7,7,241,241,67,72,142,161);put(dorm,dormer)
   for(let i=0;i<ink.length;i++){
     out.fillStyle=ink[i];out.fillRect(272+anchors[i][0]-18,333+anchors[i][1]-18,36,36)
   }
   out.restore()
 }

 // Coordinates here use the same +south axis and winding as the source kit.
 const verts=[]
 let c=1,s=0
 function point([x,y,z]){return [x*c-z*s,y,x*s+z*c]}
 function face(pts,m){
    for(let k=1;k<pts.length-1;k++){
      for(const i of [0,k,k+1])verts.push(...point(pts[i]),...(Array.isArray(m)?m[i]:chip(m)))
    }
 }
 function solid(x,y,z,w,b,d,tint,cap=false){
   const l=x-w/2,r=x+w/2,v=y-b/2,t=y+b/2,u=z-d/2,f=z+d/2
   face([[l,v,f],[r,v,f],[r,t,f],[l,t,f]],tint)
   face([[r,v,u],[l,v,u],[l,t,u],[r,t,u]],tint)
   face([[l,v,u],[l,v,f],[l,t,f],[l,t,u]],tint)
   face([[r,v,f],[r,v,u],[r,t,u],[r,t,f]],tint)
   if(cap)face([[l,t,u],[l,t,f],[r,t,f],[r,t,u]],tint)
 }
 function panel(points,box,tex=[[0,1],[1,1],[1,0],[0,0]]){
    face(points,tex.map(([x,y])=>rect(box,x,y)))
 }
 solid(0,-1.28,0,16.063,3.07,11.07,0,true)
 for(let i=0;i<2;i++){
   c=1-2*i
   panel([[-8,0,5.5],[8,0,5.5],[8,h,5.5],[-8,h,5.5]],elevations[i])
   const dy=1-h/peak
   panel([[8,0,5.5],[8,0,-5.5],[8,h,-5.5],[8,h,5.5]],elevations[i+2],[[0,1],[1,1],[1,dy],[0,dy]])
   panel([[8,h,5.5],[8,h,-5.5],[8,peak,0]],elevations[i+2],[[0,dy],[1,dy],[.5,0]])
   panel([[-8.36,h-.13,5.92],[8.36,h-.13,5.92],[8.36,peak+.14,0],[-8.36,peak+.14,0]],shingles)
   face([[-8.36,h-.24,5.97],[8.36,h-.24,5.97],[8.36,h-.04,5.97],[-8.36,h-.04,5.97]],1)
   face([[-8.36,h-.24,5.97],[-8.36,h-.24,5.45],[8.36,h-.24,5.45],[8.36,h-.24,5.97]],6)
   for(const k of [-1,1]){
     const a=k*5.92
     const edge=[[8.36,h-.175,a],[8.36,peak-.016,0],[8.36,peak+.145,0],[8.36,h-.022,a]]
     face(k===1?edge:edge.reverse(),1)
   }
   if(i)continue
   if(compact){
     solid(0,.015,5.68,2.06,.586,.57,8,true)
     solid(0,2.92,5.68,2.51,.20,.68,1,true)
   }else{
     solid(0,-.42,6.45,4.61,1.48,2.24,5,true)
     solid(0,2.905,6.37,4.56,.284,2.266,1,true)
     for(const k of [-1,1]){
       solid(k*1.898,1.51,7.31,.188,2.665,.188,1)
       if(j%3!==1){
         face([[k*1.326-.56,.434,7.36],[k*1.326+.56,.434,7.36],[k*1.326+.56,1.148,7.36],[k*1.326-.56,1.148,7.36]],6)
       }
     }
     if(j%3===0||j===8||j===10){
        face([[-2.28,2.994,7.484],[2.28,2.994,7.484],[0,3.931,7.484]],7)
        for(const k of [-1,1]){
          const a=2.3*k
          const pts=[[0,3.96,5.29],[0,3.96,7.56],[a,3.012,7.56],[a,3.012,5.29]]
          panel(k>0?pts:pts.reverse(),shingles)
        }
     }
   }
 }
 c=1
 const chimney=j%2===0?-6.1:5.61
 solid(chimney,peak-.905,-1.325,.92,3.54,.928,2)
 solid(chimney,peak+.858,-1.325,1.12,.272,1.151,4,true)
 if([0,1,3,6,11].includes(j))for(const x of (j%2?[-4.66,4.66]:[-4.75,0,4.75])){
    const y=h+1.64
    panel([[x-1.074,y-1.05,4.431],[x+1.074,y-1.05,4.431],[x+1.074,y+1.027,4.431],[x-1.074,y+1.027,4.431]],dormer)
    face([[x-1.074,y+1.027,4.431],[x+1.074,y+1.027,4.431],[x,y+1.761,4.431]],1)
    for(const k of [-1,1]){
      const side=x+k*1.072,u=x+k*1.212
      const edge=[[side,y-1.05,4.43],[side,y+1.027,1.91],[side,y+1.027,4.43]]
      face(k>0?edge:edge.reverse(),6)
      const cover=[[x,y+1.78,.633],[x,y+1.78,4.64],[u,y+1.029,4.64],[u,y+1.029,.633]]
      panel(k>0?cover:cover.reverse(),shingles)
    }
 }
 assert(verts.length%15===0&&verts.every(Number.isFinite))
 const triangles=verts.length/15
 summary.push({id:(compact?50:24)+j,near:n/3,street:triangles})
 const hdr=Buffer.alloc(4);hdr.writeInt32LE(triangles)
 mesh.push(hdr,Buffer.from(Float32Array.from(verts).buffer))
}
for(const b of [false,true])for(let j=0;j<14;j++)build(j,b)
const head=Buffer.alloc(8);head.write('HLO1');head.writeInt32LE(summary.length,4)
write(dir+'HomeElevations.bytes',Buffer.concat([head,...mesh]))
write(dir+'HomePaint.png',sheet.toBuffer('image/png'))
mkdirSync('output/houseline-study',{recursive:true})
write('output/houseline-study/kit.json',JSON.stringify(summary,null,2)+'\n')
console.log('house models',summary.length,'triangles',summary.reduce((s,r)=>s+r.near,0),'to',summary.reduce((s,r)=>s+r.street,0))
