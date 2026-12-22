// East Pleasant overhead distribution. Vertical columns from the woodland and
// orchard 3DEP tiles, checked against shadows in the 2025 ortho. Interpolate
// obscured intervals. Wire heights, equipment and slack are artistic estimates.
import survey from '../src/cushman-infra.json' with {type:'json'}
import fronts from '../src/pleasant-fronts.json' with {type:'json'}
import {Model} from '../src/models.js'
import {random,project} from '../src/geo.js'
import map from './map-native.mjs'
import {height} from './graded-height.mjs'
import {edgeWidth,lineWidth} from './widths.mjs'
const roads=map.roads.filter(([,t])=>t>=0)
const ways=[565,871,4863]
const line=ways.flatMap(id=>roads[id][2])
const seed=random(197672)
export const poles=[]
// Anchor the existing overhead line to the two surveyed columns. At the
// new edge positions they would otherwise spawn a second pair of poles.
export const grantwoodPosts=new Map([[1852,5291],[1880,5297]])
for(const [j,offset] of [[1408,5.95],[1457,6.58],[1509,7.7],[1544,7.48],[1579,7],[1620,7.2],[1656,7.25],[1691,6],[1733,5.89],[1781,7.4],[1816,5.76],[1852,7.25],[1880,7.3],[1919,6.53],[1949,7],[1981,7],[2017,6.87],[2049,6.3],[2080,6.68],[2118,6.53],[2157,7.7],[2190,7.41],[2215,7.2],[2252,7.14],[2295,7.1],[2336,6.4],[2375,7.39],[2415,7.46],[2450,7.02],[2491,7.01],[2529,7.17]]){
 for(let k=2;k<line.length;k+=2){
    const x=line[k-2],z=line[k-1],dx=line[k]-x,dz=line[k+1]-z
    if(z< -j||z+dz> -j||dz>=0)continue
    const angle=Math.atan2(dx,-dz)
    if(grantwoodPosts.has(j)){
       const [,,east,south]=survey.find(([id])=>id===grantwoodPosts.get(j))
       poles.push([east,south,angle])
    }else poles.push([+(x+dx*(-j-z)/dz+offset).toFixed(3),-j,angle])
    break
 }
}
// Southward extension, ordered from the first tap toward Eastman.
export const extension=fronts.poles.map(([,kind,x,z],i,rows)=>{
 const [,,a,b]=rows[Math.max(i-1,0)],[,,c,d]=rows[Math.min(i+1,rows.length-1)]
 return [x,z,Math.atan2(a-c,d-b),kind==='POLE-LT']
})
export function linesAndShoulders(blocks,geo){
 function plot(x,z){
    const key=[Math.floor(x/144),Math.floor(z/144)].join()
    if(!blocks.has(key))blocks.set(key,{mesh:new Model(),instances:[]})
    return blocks.get(key).mesh
 }
 const iron='#403c36',copper='#2b2a28',metal='#818782',china='#5b726b',wood='#72563e'
 let previous,junction,hardware=0
 for(let [i,[x,z,angle,light]] of [...poles,...extension].entries()){
    if(i===poles.length)previous=junction
    const y=height(x,z),m=plot(x,z).frame(x,y,z,angle)
    const h=10.37+.36*seed()
    m.rod([0,-.26,0],[0,h,0],.174,.116,wood,11)
    m.box(0,h-.56,0,2.225,.141,.145,'#796043')
    for(const s of [-1,1]){
      m.rod([.06*s,h-1.49,0],[.83*s,h-.542,0],.035,.03,iron)
      m.box(0,h-.53,0,.308,.174,.194,metal)
    }
    for(let Y of [1.71,1.9,6.9,7.34,h-1.47,h-.54]){
       m.rod([0,Y,0],[0,Y+.046,0],.18-Y*.0055,.18-Y*.0055,iron,9)
    }
    m.box(-.165,1.81,0,.024,.108,.165,'#d0b872')
    const taps=[]
    for(const u of [-.96,0,.96]){
      const base=h-(u?.498:.02)
      m.rod([u,base,0],[u,base+.18,0],.027,.027,metal)
      for(let d of [.12,.18,.24])m.rod([u,base+d,0],[u,base+d+.06,0],.086,.048,china,8)
      taps.push(m.point(u,base+.295,0))
    }
    for(const d of [6.99,7.49])taps.push(m.point(.133,d,.056))
    if(i%4===2){
      hardware++
      m.rod([.387,7.81,0],[.387,8.76,0],.237,.247,'#92978d',14)
      for(const Y of [7.81,8.71]){
         m.box(.19,Y,0,.38,.093,.121,iron)
         m.rod([.387,Y,0],[.387,Y+.068,0],.26,.251,metal,14)
      }
      m.rod([.387,8.75,0],[.387,8.78,0],.254,0,metal,14)
      m.rod([.41,8.761,0],[.41,8.98,0],.089,.04,china,10)
      m.rod([.41,8.946,0],[.96,h-.244,0],.016,.016,copper,5)
      m.rod([.07,7.34,.03],[.38,8,.04],.019,.019,copper)
    }
    if(i<poles.length?i%3===0:light){
      m.rod([-.02,8.2,0],[-1.45,8.84,0],.054,.042,metal,8)
      m.rod([-.07,8.66,0],[-1.14,8.71,0],.032,.037,metal,6)
      m.ball(-1.59,8.81,0,.42,.135,.206,metal,true)
      m.ball(-1.64,8.742,0,.312,.084,.156,'#dfdbc9',true)
    }
    if(previous)for(let j=0;j<taps.length;j++){
       const A=previous[j],B=taps[j],sag=j<3?.446:.728
       let p=A
       for(let n=1;n<=11;n++){
          const t=n/11,q=A.map((v,k)=>v+(B[k]-v)*t-(k===1?sag*4*t*(1-t):0))
          let rr=j===3?.031:.0165
          plot(q[0],q[2]).frame().rod(p,q,rr,rr,copper,4)
          p=q
       }
    }
    if(i===0)junction=taps
    previous=taps
 }
 // Remove the hard asphalt cutout. Eroded lip, shoulder aggregate,
 // scattered stones and windrows of fallen leaves. Keep the lip flush.
 let pieces=0
 const edgeRng=random(810612),grit=['#57564f','#47433e','#655c50','#665e53','#705e48']
 const dry=['#795431','#926132','#804c26','#c28f50','#826f38','#864a2d','#a86c31']
 for(let id of [...ways,975,2342,2797,2341,2529]){
   const [name,t,p]=roads[id]
   for(let i=2;i<p.length;i+=2){
      const dx=p[i]-p[i-2],dz=p[i+1]-p[i-1],len=Math.hypot(dx,dz)
      const u=dx/len,v=dz/len,n=Math.ceil(len/1.94),step=len/n
      for(let j=0;j<n;j++)for(let sign of [-1,1]){
        const t0=(j+.5)/n,x=p[i-2]+t0*dx,z=p[i-1]+t0*dz,w=edgeWidth(t,p,i,t0)/2
        if(id===2529&&z> -998)continue
        const pt=(k,b,y)=>{
           const X=x+u*k-sign*v*(w+b),Z=z+v*k+sign*u*(w+b)
           return [X,height(X,Z)+y,Z]
        }
        const [a,,b]=pt(0,.12,0),cell=geo.local(a,b)
        if(cell.lines.some(l=>{
           if(l.name===name)return false
           const q=project(a,b,l.a,l.b)
           return q.d<lineWidth(l,q)*.5+1.97
        }))continue
        const m=plot(a,b).frame()
        const state=name==='State Street'
        if(state&&x> -198&&x< -157&&b<z)continue // Keep the gate and pull-in clear.
        // Shoulder colour is baked from shoulder-field.mjs. Keep only
        // isolated leaf litter and exposed stones above that surface.
        pieces++
        const q0=(edgeRng()-.5)*step,clusters=edgeRng()>.59
        for(let l=0;l<(clusters?24:12);l++){
           const leaf=l%3!==1
           const k=clusters&&leaf?q0+(edgeRng()-.5)*.74:(edgeRng()-.5)*step
           const off=leaf?-.24+edgeRng()*.99:.051+edgeRng()*.39
           const B=pt(k,off,.028+edgeRng()*.009)
           m.frame(...B,edgeRng()*6.28)
           const size=.022+edgeRng()*(leaf?.046:.028)
           if(leaf){
             const tint=dry[Math.floor(edgeRng()*dry.length)]
             m.quad([-size*.72,0,0],[0,.007,size],[size*.68,.002,0],[0,.004,-size*.86],tint)
           }else{
             const tint=grit[Math.floor(edgeRng()*grit.length)]
             m.tri([-size,0,0],[0,.011,size*.67],[size,0,0],tint)
           }
        }
      }
   }
 }
 console.log({poles:poles.length+extension.length,transformers:hardware,shoulders:pieces})
}
