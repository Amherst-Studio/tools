// A spring aerial resolves a kidney-shaped cover and paving in a clearing.
// The outline is fitted by eye. The wood, cover straps, lights, rail and
// gate are original details. The survey does not measure vertical finishes.
import {ShapeUtils,Vector2,CatmullRomCurve3,Vector3} from 'three'
import {height} from './graded-height.mjs'
import records from '../src/orchard-records.json' with {type:'json'}
import {pane} from './loop-detail.mjs'
const curve=(points,n)=>new CatmullRomCurve3(points.map(([x,z])=>new Vector3(x,0,z)),true)
 .getSpacedPoints(n).slice(0,-1).map(p=>[p.x,p.z])
const cover=curve([[650.12,-1152.96],[651.28,-1155.12],[654.99,-1155.79],[656.53,-1157.13],
 [658.05,-1155.82],[660.75,-1155.39],[663.13,-1152.86],[662.86,-1150.06],[662.64,-1147.1],
 [660.46,-1145.87],[658.72,-1146.38],[657.11,-1148.63],[652.25,-1149.28],[650.3,-1151.33]],72)
const outer=curve([[646.94,-1153.72],[648.85,-1157.48],[652.39,-1158.82],[659.98,-1159.03],
 [663.8,-1157.55],[665.98,-1155.24],[666.4,-1144.74],[665.66,-1140.97],[663.94,-1140.13],
 [660.9,-1141.65],[658.7,-1142.41],[651.72,-1144.81],[648.23,-1147.03]],62)
function terrace(m,loop,h,c,hole=[]){
 const vectors=p=>p.map(([x,z])=>new Vector2(x,z))
 const corners=loop.concat(hole)
 for(let t of ShapeUtils.triangulateShape(vectors(loop),hole.length?[vectors(hole)]:[])){
    const tri=t.map(k=>[corners[k][0],h,corners[k][1]])
    m.tri(...tri,c)
 }
}
function cottage(m,lots){
 const [A,B,C,D]=records.STRUCTURES[7032][1]
 const x=(A[0]+C[0])/2,z=(A[1]+C[1])/2,a=Math.atan2(A[1]-B[1],A[0]-B[0])
 const y=height(x,z)+.146,W=1.845,L=1.428,ridge=y+3.316
 m.frame(x,y,z,a)
 lots.rails.push([x,z,W,L,a,7032])
 const trim='#e4dfce',sage='#758883',shade='#50675f',iron='#464441'
 m.box(0,1.02,0,W*2,2.572,L*2,sage)
 for(let i=-1;i<=1;i+=2){
    for(let j=0;j<17;j++)m.box(0,.04+j*.137,i*(L+.009),W*2,.022,.027,shade)
    for(let j of [-1,1])m.box(i*(W-.045),1.176,j*L,.128,2.45,.106,trim)
    m.tri([W*i,2.297,-L],[W*i,2.297,L],[W*i,3.316,0],shade)
    m.quad([-2.089,3.331,0],[2.089,3.331,0],[2.089,2.258,1.646*i],[-2.089,2.258,1.646*i],'#00ffff')
    m.box(0,2.26,1.643*i,4.214,.157,.082,trim)
    m.rod([W*i,2.433,.02],[W*i,2.931,.02],.125,.089,iron,7)
    m.box(i*1.177,1.247,L+.034,.857,1.103,.064,trim)
    pane(m,i*1.177,1.247,L+.08,.717,.955)
    m.box(i*1.177,1.247,L+.108,.752,.046,.057,trim)
    m.box(i*1.177,1.247,L+.112,.042,.972,.055,trim)
 }
 m.box(0,1.055,L+.044,1.26,2.137,.117,trim)
 for(let s of [-1,1]){
    m.box(s*.283,1.007,L+.106,.55,2.039,.065,shade)
    for(let i=0;i<5;i++)m.box(s*(.056+i*.113),1.01,L+.157,.092,1.904,.047,sage)
    m.box(s*.079,1,L+.2,.062,.244,.069,iron)
 }
 // The town's small L-shaped 6025 landing wraps around this corner.
 const p=records.STRUCTURES[6025][1]
 const add=(u,v,w,d)=>{
    const h=y-.041
    for(let i=0;i<Math.ceil(d/.16);i++){
      const depth=d/Math.ceil(d/.16)
      m.box(u,-.164,v-d/2+depth*(i+.5),w,.246,depth-.008,i%2?'#997050':'#8f694b')
    }
    lots.floors.push([x+u*Math.cos(a)-v*Math.sin(a),z+u*Math.sin(a)+v*Math.cos(a),w/2,d/2,a,h,6025])
 }
 const w=Math.hypot(p[5][0]-p[0][0],p[5][1]-p[0][1])
 const d=Math.hypot(p[2][0]-p[3][0],p[2][1]-p[3][1])
 add(-W-w/2,0,w,2*L);add(-W-w+1.752,L+d/2,3.504,d)
}
export function court(m,lots,stamp){
 const y=-20.049,stone='#c6b9a4',iron='#353e3e',slate='#2a404e'
 m.frame()
 lots.court={outer,cover,y}
 const rim=(p,y)=>[p[0],y,p[1]]
 terrace(m,outer,y,stone,cover)
 terrace(m,cover,y+.007,slate)
 for(let i=0;i<outer.length;i++){
    const a=outer[i],b=outer[(i+1)%outer.length]
    const slope=([x,z])=>{
      const d=Math.hypot(x-657,z+1151)
      const u=x+(x-657)*.49/d,v=z+(z+1151)*.49/d
      return [u,height(u,v)+.01,v]
    }
    m.quad(rim(a,y),rim(b,y),slope(b),slope(a),i%3?'#978875':'#a89983')
    m.quad(slope(a),slope(b),rim(b,height(...b)-.15),rim(a,height(...a)-.15),'#766754')
 }
 for(let i=0;i<cover.length;i++){
    const a=cover[i],b=cover[(i+1)%cover.length]
    const pad=(j,t)=>{
       const [x,z]=cover[(j+1)%cover.length],p=cover[(j+cover.length-1)%cover.length]
       const dx=x-p[0],dz=z-p[1],l=t/Math.hypot(dx,dz)
       return [cover[j][0]+dz*l,y+.027,cover[j][1]-dx*l]
    }
    m.quad(pad(i,0),pad(i,.327),pad(i+1===cover.length?0:i+1,.327),pad((i+1)%cover.length,0),
       ['#ddd2bd','#d9ccb8','#e1d8c4','#c7bea9'][i%4])
    m.rod(rim(a,y+.031),rim(b,y+.031),.035,.035,iron,5)
    if(!(i%3)){
       const to=pad(i,.565)
       m.rod(rim(a,y+.044),to,.028,.028,iron,4)
       m.box(to[0],y+.024,to[2],.122,.049,.107,'#997b50')
    }
 }
 for(const axis of [0,1]){
   for(let v=axis?-1157:651;v<=(axis?-1146:663);v+=1.11){
      const spans=[]
      cover.forEach((q,i)=>{
         const p=cover[(i+1)%cover.length]
         if((p[axis]>v)===(q[axis]>v))return
         const t=(v-q[axis])/(p[axis]-q[axis])
         spans.push(q[1-axis]+t*(p[1-axis]-q[1-axis]))
      })
      spans.sort((a,b)=>a-b)
      const at=z=>axis?[z,y+.017,v]:[v,y+.019,z]
      for(let j=1;j<spans.length;j+=2)m.rod(at(spans[j-1]),at(spans[j]),.018,.018,'#162c35',4)
   }
 }
 stamp([...outer,outer[0]],.25,194,87,60,.52)
 // Low iron perimeter with a garden entrance by the stair run.
 const fence=[[659.93,-1140.73],[667.36,-1138.23],[668.33,-1143.51],
    [667.68,-1155.56],[665.76,-1158.96],[661.78,-1161],[655.43,-1160.59],
    [648.34,-1160.08],[645.98,-1157.33],[646.01,-1147.56],[648.21,-1145.33],[658.21,-1141.43]]
 const point=(x,z)=>Math.max(y,height(x,z))
 for(let j=1;j<fence.length;j++){
   const [x,z]=fence[j-1],[u,v]=fence[j],d=Math.hypot(x-u,z-v),n=Math.ceil(d/2.2)
   lots.rails.push([(x+u)/2,(z+v)/2,d/2,.053,Math.atan2(v-z,u-x),6025])
   const p=(t,h)=>[x+(u-x)*t,point(x+(u-x)*t,z+(v-z)*t)+h,z+(v-z)*t]
   for(let i=0;i<=n;i++){
     if(i<n){
        for(let h of [.152,1.105])m.rod(p(i/n,h),p((i+1)/n,h),.031,.031,iron,4)
        for(let k=1;k<13;k++)m.rod(p((i+k/13)/n,-.017),p((i+k/13)/n,1.171),.013,.013,iron,4)
     }
     const [a,b,c]=p(i/n,0)
     m.box(a,b+.29,c,.085,1.81,.085,iron)
     m.box(a,b+1.21,c,.118,.065,.118,'#585b51')
   }
 }
 cottage(m,lots)
}
