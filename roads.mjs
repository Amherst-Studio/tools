import libraryCrossings from '../src/library-crossings.json' with {type:'json'}
import grantwood from '../src/grantwood-registration.json' with {type:'json'}
import parking from '../src/parking.json' with {type:'json'}
import {schoolPaint} from './schoolpath-paint.mjs'
import {rampPaint} from './field/ramp-paint.mjs'
import quad from '../src/quad-ground.json' with {type:'json'}
import {ways as rotary,ladders as legsPaint} from './triangle-plan.mjs'
import {yieldRows,trianglePaint} from './triangle-paint.mjs'
// Native road paint and controls. OSM and MassGIS provide locations.
// Dimensions are in meters. Unsurveyed details are gameplay approximations.
import fs from 'node:fs'
import pleasant from '../src/pleasant-registration.json' with {type:'json'}
import {railPaint} from './rail-plan.mjs'
import {accessPaint} from './access-paint.mjs'
import {parkRoad,parkCrossing,parkLanes} from './park-paint.mjs'
import {mainPaint,surveyed} from './main-paint.mjs'
import {route as mainGuide} from './main-plan.mjs'
import {marketSignal,crossings,pairs} from './market-plan.mjs'
import {junctionCrossings} from './field/junction/crossings.mjs'
import {junctionStop,isJunctionStop,junctionBlade} from './field/junction/stops.mjs'
import {southStriped} from './field/junction/street.mjs'
import {harvardWalk,streetStriped} from './field/whitney/paint.mjs'
import {isWhitneyStop,whitneyStop} from './field/whitney/stops.mjs'
import blade from './field/whitney/blade.json' with {type:'json'}
import {strongPaint,strongCut} from './field/strong/paint.mjs'
import {world as mall} from './hadley-frame.mjs'
import {bakeSpeeds} from './apply-speeds.mjs'
import {strongStop} from './field/strong/rule.mjs'
import {createCanvas,GlobalFonts} from '@napi-rs/canvas'
import {survey} from './map-native.mjs'
import map from './map-native.mjs'
import {cutMerge,mergePaint} from './hadley-merge.mjs'
import {deckCuts} from './bridge-plan.mjs'
import {roadProfiles,edgeWidth} from './widths.mjs'
import {fitBlade} from './cherry-corners.mjs'
import {bays} from './curb-parking.mjs'
import {inside,geography} from '../src/geo.js'
const dir='Unity/Assets/Resources/'
const pond=map.areas.find(([t,p])=>t==='lake'&&inside(-176,-2935,p))[1]
const roads=map.roads.filter(r=>r[1]>=0)
if(roads.length!==survey.wayIds.length)throw Error('Re-extract road survey for this map')
const attrs=roads.map((_,i)=>survey.tags[survey.wayIds[i]]||{})
const plus=([x,z],[u,v],s=1)=>[x+s*u,z+s*v],sub=(a,b)=>plus(a,b,-1)
const dot=([x,z],[u,v])=>x*u+z*v,unit=p=>p.map(q=>q/(Math.hypot(...p)||1)),right=([x,z])=>[-z,x]
const len=(a,b)=>Math.hypot(...sub(a,b))
const graph=new Map(),profile=[],tiled=new Map(),marker=[],bars=[],signs=[],count={}
const graphic=(p,c)=>{if(!p.every(a=>a.every(Number.isFinite)))throw Error('nonfinite road feature');split(p,c,0)}
// Clip triangles at the same grid boundaries and diagonals as the terrain.
// Discrete paint then has sub-texel widths without increasing ground memory.
function split(p,c,axis){
 for(;axis<3;axis++){
   let lo=Infinity,hi=-Infinity,values=[]
   for(let a of p){const s=axis===2?a[0]+a[1]:a[axis];lo=Math.min(lo,s);hi=Math.max(hi,s);values.push(s)}
   let cut=3*Math.ceil((lo+.00001)/3)
   if(cut>=hi-.00001)continue
   let A=[],B=[]
   for(let i=0;i<p.length;i++){
     let j=(i+1)%p.length,a=p[i],b=p[j],u=values[i],v=values[j]
     if(u<=cut)A.push(a)
     if(u>=cut)B.push(a)
     if((u<cut&&v>cut)||(u>cut&&v<cut)){
       let t=(cut-u)/(v-u),q=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]
       A.push(q);B.push(q)
     }
   }
   split(A,c,axis+1);split(B,c,axis);return
 }
 if(p.length<3)return
 const u=Math.floor((p[0][0]+p[1][0]+p[2][0])/432),v=Math.floor((p[0][1]+p[1][1]+p[2][1])/432),key=u+','+v
 if(!tiled.has(key))tiled.set(key,[])
 const out=tiled.get(key)
 for(let i=1;i+1<p.length;i++){
    const a=p[0],b=p[i],d=p[i+1]
    let cross=(b[0]-a[0])*(d[1]-a[1])-(d[0]-a[0])*(b[1]-a[1])
    if(Math.abs(cross)<.00007)continue
    out.push(c)
    for(const [x,z] of cross>0?[a,b,d]:[a,d,b]){
      const m=Math.round((x-u*144+4)*400),n=Math.round((z-v*144+4)*400)
      if(m<0||n<0||m>65535||n>65535)throw Error('paint tile bounds')
      out.push(m&255,m>>8,n&255,n>>8)
    }
 }
}
function stripe(a,b,w,c=0){
 const side=right(unit(sub(b,a)))
 graphic([plus(a,side,-w/2),plus(b,side,-w/2),plus(b,side,w/2),plus(a,side,w/2)],c)
}
// Mill Street has painted approach edges which disappear at the one-lane
// deck. Approximate the white returns visible in the 2025 spring ortho.
// The Julius Lester Trail crossing at node 66656257 is unmarked.
for(const run of [
  [[-408,-2893,2.58],[-404.2,-2888.5,2.55],[-400.2,-2883.4,2.52],[-395.2,-2873.5,2.46],[-391.6,-2859.7,1.74]],
  [[-388.3,-2833.5,1.74],[-387.5,-2824.3,2.39],[-386.2,-2801.6,2.49]]
]){
 for(let j=1;j<run.length;j++)for(const s of [-1,1]){
    let a=run[j-1],b=run[j],norm=right(unit(sub(b,a)))
    stripe(plus(a,norm,s*a[2]),plus(b,norm,s*b[2]),.108)
 }
}
function add(n,leg){
 if(!graph.has(n.join()))graph.set(n.join(),{p:n,legs:[]})
 graph.get(n.join()).legs.push(leg)
}
for(let [i,[name,type,p]] of roads.entries()){
 let t=attrs[i],one=t.oneway==='yes'||t.junction==='roundabout'?1:t.oneway==='-1'?-1:0
 const lanes=i===809?2:Number(t.lanes)||((one||type===0)?1:2)
 let limit=Number((t.maxspeed||'').match(/^(\d+) mph/)?.[1])||0
 profile.push([one,lanes,limit,roadProfiles.get(p)||null])
 for(let k=2;k<p.length;k+=2){
    let a=p.slice(k-2,k),b=p.slice(k,k+2)
    if(!len(a,b))continue
    for(let s of [1,-1]){
      let u=s===1?a:b,v=s===1?b:a
      add(u,{name,type,d:unit(sub(v,u)),s,half:edgeWidth(type,p,k,s===1?0:1)/2,lanes,one,i,k,coming:!one||one!==s})
    }
 }
}
const junctions=[...graph.values()].filter(n=>n.legs.length>2)
const xwalks=[],signals=[],stops=[]
for(let [id,x,z,tag] of survey.points){
 const n=graph.get([x,z].join())
 if(!n)continue
 const h=tag.highway
 if(h==='crossing'){
    if(['unmarked','informal'].includes(tag.crossing)||tag['crossing:markings']==='no')continue
    // These uncontrolled nodes carry no marking type. The spring 2025
    // ortho has continuous, unstriped paving through the event plaza.
    // Two service entrances at the library fork also show bare pavement.
    // Retain the OSM nodes for the foot network without inventing stripes.
    if([6744493021,6302552820,6302552841,4297005227,6654140940,8454278783].includes(id)&&!tag['crossing:markings'])continue
    if(n.legs.length>2||!n.legs.length)continue
    let leg=n.legs[0],v=n.p
    xwalks.push([v,leg.d,leg.half,tag['crossing:markings']||'yes',id])
 }else if(h==='traffic_signals'&&!['blinker','emergency','no','cyclist_crossing'].includes(tag.traffic_signals)){
    signals.push({n,id,tag})
 }else if(h==='stop'||h==='give_way')stops.push({n,id,tag})
}
// Additional measured paint at the Chestnut all-way stop. The mapped
// center node has no crossing children. Orthophoto, MassGIS spring 2025.
for(let [x,z] of [[351.4,777.3],[335.3,782.5]]){
 const n=graph.get('337,775.5'),p=[x,z]
 const leg=n.legs.find(l=>dot(l.d,unit(sub(p,n.p)))>.95)
 if(leg&&!xwalks.some(([a])=>len(a,p)<4))xwalks.push([p,leg.d,leg.half,'ladder','MA25'])
}
rampPaint(graphic)
harvardWalk(graphic)
junctionCrossings(graphic)
// Paired rails surveyed at the three Pine landings, spring 2025.
// The crossing on State is skewed to follow the verge across the turn.
const pineLadders=new Map([
 [11200177588,[[-505.08,-2331.43],[-504.06,-2324.46],[-502.73,-2331.76],[-501.71,-2324.79],7]],
 [11200177589,[[-524.05,-2333.14],[-514.84,-2334.39],[-524.33,-2331.03],[-514.34,-2332.25],6]],
 [11200177590,[[-719.19,-2305.56],[-709.07,-2306.33],[-719.69,-2303.51],[-708.72,-2304.20],7]],
 [8108882135,[[498.6,-2582.4],[506.6,-2575.25],[500.17,-2584.13],[508.2,-2577],7]],
 [8108882138,[[521.3,-2565.1],[520.74,-2555.07],[523.55,-2564.96],[522.99,-2554.94],7]]
])
const cross=[]
trianglePaint(stripe,graphic)
schoolPaint(stripe,graphic)
mergePaint(stripe)
for(let [p,d,half,style,id] of xwalks){
 if(legsPaint.some(row=>row[0]===id)){cross.push([p,id]);continue}
 if(cross.some(([q])=>len(q,p)<2.4))continue
 // Flush stone crossings are part of the street surface. Retain
 // their graph points for stop offsets and paint clipping.
 if(crossings.has(id)||surveyed.has(id)){cross.push([p,id]);continue}
 // The Wildwood walk across both sides of the parking island has
 // dedicated rails and bars in Places. Keep the two OSM nodes for
 // route topology, suppression of duplicates and control offsets.
 if(id===6304679661||id===6304679664){
    const expected=id===6304679661?[113,269.2]:[95.9,244.3]
    if(len(p,expected)>.001||style!=='yes'||Math.abs(half-2.85)>.001)
      throw Error('Review surveyed Wildwood crosswalk '+id)
    cross.push([p,id]);continue
 }
 if(parkCrossing(id,p,stripe)){cross.push([p,id]);continue}
 const library=libraryCrossings.find(q=>q.node===id)
 if(library){
    if(len(p,library.anchor)>.01||Math.abs(half-library.half)>.015)throw Error('Review library crossing '+id)
    const {across,width,bars,rib,rail}=library
    const at=(x,y)=>plus(plus(p,across,x),right(across),y)
    const span=half-.23
    for(const s of [-1,1])stripe(at(-span,s*width/2),at(span,s*width/2),rail)
    for(let n=0;n<bars;n++){
       const x=(2*n/(bars-1)-1)*(span-rib/2)
       stripe(at(x,-width/2),at(x,width/2),rib)
    }
    cross.push([p,id,width/2+.245]);continue
 }
 if(pineLadders.has(id)){
    const [a,b,c,e,num]=pineLadders.get(id)
    stripe(a,b,.18);stripe(c,e,.18)
    for(let k=0;k<=num;k++)stripe(plus(a,sub(b,a),k/num),plus(c,sub(e,c),k/num),.39)
    cross.push([p,id]);continue
 }
 if(id==='MA25'){
    // Match the flared landings. The southern ladder runs obliquely to
    // the drive and the eastern one spans both gutters.
    const [a,b,c,e,num]=p[0]>340?
       [[350.61,773.83],[349.83,780.34],[352.86,774.08],[352.06,780.57],6]:
       [[330.46,780.18],[339.81,781.36],[330.19,782.45],[339.54,783.63],7]
    stripe(a,b,.155);stripe(c,e,.155)
    for(let k=0;k<num;k++){
       const f=(k+.5)/num
       stripe(plus(a,sub(b,a),f),plus(c,sub(e,c),f),.423)
    }
    cross.push([p,id]);continue
 }
 // North Pleasant by the pharmacy. Town pavement markings 10658 and
 // 10659 define the two limits. Preserve the in-game zebra pattern.
 if(id===6302552462){
    if(len(p,[-403,1465.6])>.01||d[1]<.9||style!=='yes')throw Error('Review pharmacy crossing')
    const north=[[-412.25,1462.79],[-396.67,1464.13]]
    const south=[[-412.26,1464.73],[-396.67,1466.16]]
    const along=([a,b],t)=>plus(a,sub(b,a),t)
    const halfBar=.235/len(...north)
    for(let j=0;j<14;j++){
       const t=(j+.5)/14,a=t-halfBar,b=t+halfBar
       graphic([along(north,a),along(north,b),along(south,b),along(south,a)],0)
    }
    // End the lane stripes before the skewed west landing.
    cross.push([p,id,1.5,3.1]);continue
 }
 if(id===6304679630){
    strongPaint(graphic)
    cross.push([p,id]);continue
 }
 // The crossing rails meet the actual landings. The transverse rungs on
 // Strong follow the skew of the flared mouth rather than the way heading.
 if(id===6304679589||id===8284466341||id===6765025817){
    const [a,b,c,e,segments,width]=id===6304679589?
       [[-166.18,195.63],[-156.34,197.26],[-166.57,197.95],[-156.82,199.55],7,.336]:
       id===8284466341?
       [[-152.62,180.13],[-153.74,192.48],[-150.24,180.38],[-151.32,192.39],8,.331]:
       [[-58.2,-931.57],[-48.27,-932.39],[-57.92,-929.04],[-48.07,-929.89],7,.39]
    stripe(a,b,.142);stripe(c,e,.142)
    for(let j=0;j<=segments;j++){
       const t=j/segments
       stripe(plus(a,sub(b,a),t),plus(c,sub(e,c),t),width)
    }
    cross.push([p,id]);continue
 }
 const s=right(d),width=half-.28
 if(['lines','ladder','ladder:skewed'].includes(style))for(let f of [-1.35,1.35]){
    const q=plus(p,d,f);stripe(plus(q,s,-width),plus(q,s,width),.165)
 }
 if(style!=='lines'){
   const n=Math.max(2,Math.floor(width*2/1.19))
   for(let i=0;i<n;i++){
     let q=plus(p,s,((i+.5)/n*2-1)*width)
     stripe(plus(q,d,-1.25),plus(q,d,1.25),style==='surface'?.32:.47)
   }
 }
 cross.push([p,id])
}
function control(n,l,kind,id,tag,group,phase,atNode=false){
 if(!l.coming)return
 // Between the two Pleasant nodes the driver is already inside the box.
 if(marketSignal(id)&&l.i===2541)return
 const facing=tag.direction||tag['traffic_signals:direction']
 if(facing==='forward'&&l.s===1||facing==='backward'&&l.s===-1)return
 if(tag.stop==='minor'&&l.type===Math.max(...n.legs.map(q=>q.type))&&n.legs.some(q=>q.type<l.type))return
 const dir=l.d,perp=right(dir)
 let gap=atNode?0:Math.max(...n.legs.filter(t=>t.i!==l.i).map(t=>t.half),4.2)+1.75
 if(id===-5)gap=17.97
 if(id===-6)gap=7.06
 if(id===-7)gap=7.87
 if(id===66764005)gap=l.name==='East Pleasant Street'?12.2:l.name==='Eastman Lane'?11.5:8.5
 if(id===66734549)gap=dir[0]<-.8?11.65:dir[1]<-.8?9.52:8.25
 // Stop faces measured relative to the OSM junction in the spring 2025
 // aerial. Move both the visible bar and the simulation control together.
 const eastbound=id===61791367&&l.i===3482
 const leaving=id===61799950&&l.i===172
 if(eastbound)gap=22.16
 if(leaving)gap=13.28
 for(let [p] of cross){
   let q=sub(p,n.p),d=dot(q,dir)
   if(d>=-.1&&d<gap+8&&Math.abs(dot(q,perp))<2.15)gap=Math.max(gap,d+3.02)
 }
 const pos=plus(n.p,dir,gap),f=dir.map(x=>-x),s=right(f)
 if(bars.some(b=>len(b.slice(0,2),pos)<9&&dot(f,b.slice(2,4))>.85))return
 // Same-direction signal nodes on Route 9 mark the two ends of a
 // median opening. A driver should stop only on the entering side.
 if(id===61799950&&l.name==='Russell Street')return
 const edge=marketSignal(id)?({923:7.03,637:6.43,600:6.31,4879:4.28})[l.i]:eastbound?4.99:id===66734549&&dir[1]<-.8?7.4:id===-5?4.5:id===-7?3.39:l.half-.42,base=id===-6?-.69:l.one?-edge:.14
 if(kind===2){
    for(let i=base+.39;i<edge;i+=.75){
      const q=plus(pos,s,i)
      graphic([plus(q,s,-.236),plus(q,s,.236),plus(q,f,-.69)],0)
    }
 }else stripe(plus(pos,s,base),plus(pos,s,edge),.455)
 bars.push([...pos,...f,l.half,kind,group,phase,l.i,id,eastbound?45.3:Math.min(32,Math.max(15,gap+9.1)),tag.stop==="all"?1:0])
 count[kind]=(count[kind]||0)+1
}
// Each independently mapped incoming approach shares a clock with the
// other legs of that junction. Heading partitions the two traffic phases.
let clusters=[]
for(let {n,tag,id} of signals.sort((a,b)=>b.n.legs.length-a.n.legs.length)){
 let cluster=clusters.find(c=>len(c.p,n.p)<33)
 if(!cluster){
   let major=[...n.legs].sort((a,b)=>b.type-a.type)[0]
   clusters.push(cluster={p:n.p,axis:major.d,id:clusters.length+1})
 }
 for(let l of n.legs){
   const phase=Math.abs(dot(cluster.axis,l.d))>.707?0:1
   control(n,l,3,id,tag,cluster.id,phase,n.legs.length<=2)
 }
}
for(let {n,tag,id} of stops){
 const row=whitneyStop(id,roads,survey,profile,graphic)??junctionStop(id,roads,survey,profile,graphic)
 if(row){
    bars.push(row)
    count[1]=(count[1]||0)+1
    continue
 }
 for(let l of n.legs)control(n,l,tag.highway==='give_way'?2:1,id,tag,0,0,n.legs.length<=2)
}
// The 2025 aerial shows the side approaches at the entrance to Cherry.
// Keep their provenance distinct from mapped sign nodes.
const cherryTie=roads[717][2].slice(0,2)
const gate=graph.get(cherryTie.join())
if(!gate||gate.legs.length!==4||!gate.legs.some(l=>l.i===691))throw Error('Check Cherry and Van Meter tie')
for(let l of gate.legs)if(l.type===1)control(gate,l,1,-1,{},0,0)
// East Pleasant ends at Pine. The stop is documented in a local report.
// Negative IDs denote hand-placed controls. The exact setbacks are estimated.
// The skewed Sand Hill approach is an inferred minor-road stop for the game.
for(const [x,z,i,id] of [[150.3,-2546.7,4863,-3],[116.7,-2537.2,975,-4]]){
 const n=graph.get([x,z].join()),leg=n.legs.find(l=>l.i===i)
 if(!leg)throw Error('Recheck Pine approaches')
 control(n,leg,1,id,{},0,0)
}
// Inferred game stops. Use the inbound tangent *behind* the walk on
// State instead of projecting the sharp bend at the street mouth.
for(const [x,z,i,id,d] of [[-519.3,-2332.5,2662,-8,[.9,-14.4]],[-716.4,-2306.56,651,-9,[3.717,-2.819]]]){
 const a=graph.get((i===2662?[-519.3,-2332.5]:[-718.3,-2304.3]).join())
 const l=a.legs.find(l=>l.i===i&&l.s===1)
 if(!l||!l.coming)throw Error('Review Pine side approaches')
 const p=plus([x,z],unit(d),3.06)
 control({p,legs:a.legs},{...l,d:unit(d)},1,id,{},0,0,true)
}
// White bar where the measured State bend meets Bridge. The town
// junction lies farther down the widening, beyond the marked approach.
{
 const n=graph.get('572.89,-3207.91')
 const l=n.legs.find(l=>l.i===2755&&l.s===-1)
 control(n,l,1,-10,{},0,0,true)
}
const mouth=[-160.3,187.1]
const strong=graph.get(mouth.join())
if(strong&&!bars.some(b=>len(mouth,b)<15)){
 const east=strong.legs.find(l=>l.name==='Strong Street')
 if(east)control(strong,east,1,-2,{},0,0)
}
// Sheet 12. Stop on the outward lane before the diagonal school crossing.
bars.push(strongStop(roads,survey.wayIds,profile))
count[1]=(count[1]||0)+1
// Visible transverse bars on Chestnut at E Pleasant and on both
// Cottage approaches (MassGIS 2025). Stop controls inferred from paint.
// The stop posts are approximations. Chestnut remains the through street.
for(const [k,way,side,id] of [[0,857,0,-5],[5,702,1,-6],[5,702,-1,-7]]){
 const n=graph.get(roads[857][2].slice(2*k,2*k+2).join())
 const approach=n.legs.filter(l=>l.i===way&&(!side||l.d[1]*side>0))
 if(approach.length!==1)throw Error('Review Chestnut junction')
 control(n,approach[0],1,id,{},0,0)
}
const clip=new Map()
for(const n of junctions){
 const main=Math.max(...n.legs.map(l=>l.type))
 const distinct=[...new Set(n.legs.filter(l=>l.type>0&&l.name).map(l=>l.name))]
 if(distinct.length>1){
   const sorted=n.legs.map(l=>({...l,angle:Math.atan2(l.d[1],l.d[0])})).sort((a,b)=>a.angle-b.angle)
   let best=0,sign
   for(let j=0;j<sorted.length;j++){
     let a=sorted[j],b=sorted[(j+1)%sorted.length],angle=b.angle-a.angle+(j===sorted.length-1?2*Math.PI:0)
     if(a.name===b.name&&n.legs.some(l=>[723,4853,2528,975].includes(l.i)))continue
     if(angle>3.12||angle<1.04)continue
     const bdir=unit(plus(a.d,b.d)),offset=(Math.max(a.half,b.half)+1.4)/Math.sin(angle/2)
     if(angle>best){best=angle;sign=[...plus(n.p,bdir,offset),...a.d,...b.d,a.name,b.name]}
   }
   if(sign&&n.legs.some(l=>[723,4853,2528,975].includes(l.i))){
      const d=unit(sub(sign,n.p)),q=plus(sign,d,1.45)
      sign[0]=q[0];sign[1]=q[1]
   }
   // Use the municipal anchor at Rolling Ridge in name-posts.mjs.
   // A fractional change in the through bearing must not swap the post
   // for an unmeasured bisector on the inside of the corner.
   if(n.legs.some(l=>l.i===871)&&n.legs.some(l=>l.i===2007))sign=null
   fitBlade(n.p,sign)
   junctionBlade(n.p,sign)
   if(n.p[0]===blade.junction[0]&&n.p[1]===blade.junction[1]){
     if(!sign||sign[6]!==blade.name[0]||sign[7]!==blade.name[1]||len(sign,blade.former)>2.5)
       throw Error('Review the surveyed Harvard and Whitney street-name corner')
     ;[sign[0],sign[1]]=blade.position
   }
   if(sign&&sign[6]&&sign[7]&&sign[6]!==sign[7]&&!signs.some(s=>Math.hypot(s[0]-sign[0],s[1]-sign[1])<17))signs.push(sign)
 }
 for(const l of n.legs){
    const majorCross=n.legs.some(o=>o.i!==l.i&&o.type>=2&&Math.abs(dot(o.d,l.d))<.94)
    const minor=n.legs.some(o=>o.type>0&&Math.abs(dot(o.d,l.d))<.94)
    const stop=bars.find(b=>b[8]===l.i&&len(n.p,b.slice(0,2))<(l.i===3482?23:21)&&dot(l.d,b.slice(2,4))<-.75)
    const distance=stop?len(n.p,stop.slice(0,2))+.32:majorCross?6.15:0
    const sides=minor?Math.max(distance,main===1?4.6:5.9):distance
    clip.set(n.p.join()+':'+l.i+':'+l.s,[distance,sides])
 }
}
function arrow(q,d,spec){
 const s=right(d)
 const P=(x,z)=>plus(plus(q,s,x),d,z)
 if(spec.includes('through')){
   stripe(P(0,-2),P(0,1.16),.203)
   graphic([P(-.577,.69),P(0,2.2),P(.577,.69)],0)
 }
 for(let side of [-1,1])if(spec.includes(side<0?'left':'right')){
    stripe(P(0,-2),P(0,.11),.2)
    stripe(P(0,.02),P(.8*side,.02),.207)
    graphic([P(.51*side,.69),P(1.32*side,0),P(.51*side,-.64)],0)
 }
}
// The bisector falls in the west turning lane of this offset junction.
for(const p of signs)if(p[7]==='Amity Street'&&p[6]==='North Pleasant Street'&&Math.abs(p[0]+409.52)<.2){
  p[0]=-413.18;p[1]=1583.56
}
const lastLimit=new Map()
for(const [i,[name,type,p]] of roads.entries()){
 if(type<1||rotary.has(i))continue
 const t=attrs[i],[one,lanes,limit]=profile[i]
 const points=[]
 let length=0
 for(let k=0;k<p.length;k+=2){
    let q=p.slice(k,k+2)
    if(points.length)length+=len(points.at(-1).p,q)
    const section=i===2529?0:i===565?roads[2529][2].length/2-1:null
    const lateral=i===871?grantwood.halfTravel[k/2]:
        i===565&&k===p.length-2?grantwood.halfTravel[0]:
        i===4863&&k===0?grantwood.halfTravel.at(-1):i===477&&q[0]<58?3.048:section==null?null:pleasant.halfTravel[section+k/2]
    if((i===871||section!=null)&&!(lateral>3&&lateral<3.6))throw Error('Check painted road width at '+i)
    points.push({p:q,d:length,half:edgeWidth(type,p,Math.max(2,k),k?1:0)/2,lateral})
 }
 const pinePaint=[723,4853,4854,2528].includes(i)
 const laneEdge=half=>Math.min(half-(pinePaint?.22:.49),lanes*1.74)
 const hw=points[0].half,travel=laneEdge(hw)
 const forward=one>0?lanes:one<0?0:+t['lanes:forward']||(t['turn:lanes:forward']?.split('|').length)||Math.ceil(lanes/2)
 const back=lanes-forward,w=travel*2/lanes
 const mark=(type>=2||name==='Chestnut Street'||t.cycleway==='lane')&&t.lane_markings!=='no'&&t.junction!=='roundabout'
 const stripes=[]
 const isKellogg=name==='North Pleasant Street'&&p[1]>=1411&&p[1]<=1438
 // The school drive has a wide, continuous drop-off apron. Its curb and
 // painted edge are authored together with the campus instead.
 const edged=type>=2||name==='Chestnut Street'||name==='Kellogg Avenue'
 const shoulders=edged&&!(one&&t.highway==='trunk')
 const outer=hw+.07
 
 if(mark&&streetStriped(i,survey)&&southStriped(i,survey)){
   if(!one&&lanes>=2){
     const center=-travel+w*back
     stripes.push([center-.14,1],[center+.14,1])
   }
   for(let l=1;l<lanes;l++)if(one||l!==back)stripes.push([-travel+w*l,0,1])
   if(type>=2&&!isKellogg)stripes.push([-travel,one?1:0,0,1],[travel,0,0,1])
   if(name==='North Pleasant Street'&&p[1]>1411&&p[1]<1412){
     stripes.length=0
     stripes.push([-5.22,0,0,1],[5.22,0,0,1],[-1.74,1])
   }
   if(isKellogg&&p[1]>1437){
     stripes.length=0
     stripes.push([-5.22,0,0,1],[5.22,0,0,1],[-1.74,1],[1.74,1])
   }
 }
 for(let j=0;j<points.length;j++){
    let obj=points[j],q=obj.p
    let prev=points[j-1]?.p,next=points[j+1]?.p
    let v=prev?unit(sub(q,prev)):unit(sub(next,q)),u=next?unit(sub(next,q)):v
    let norm=right(unit(plus(v,u))),s=1/Math.max(.72,dot(norm,right(u)))
    obj.normal=norm.map(x=>s*x)
 }
 const gaps=[[],[],[]]
 if(i===2755&&!mark){
    stripes.push([-.14,1],[.14,1])
    const bar=points.find(v=>v.p[0]===572.89&&v.p[1]===-3207.91)
    if(!bar)throw Error('Missing northern State approach')
    gaps[0].push([0,82],[bar.d-.27,length])
 }
 // Stop the double yellow at the painted breaks opposite the Court,
 // Cottage and Eames. Other approaches keep their own bar setbacks.
 if(i===857)for(const [a,b] of [[68.2,73.3],[162,177],[391.2,402.4]])gaps[0].push([a,b])
 if(i===2541||i===637||i===4878)continue
 // Omit the rural shoulder paint along the flared stone curbs.
 if(i===923)gaps[2].push([0,39])
 if(i===600||i===4879)gaps[2].push([length-(i===600?25:30),length])
 if(i===477){
    gaps[1].push([0,16.84])
    gaps[2].push([0,23.91])
 }
 if(i===2388){
    const d=points.find(o=>o.p[0]===-160.3&&o.p[1]===187.1).d
    gaps[1].push([d-12.37,d+7.03])
    gaps[2].push([d-23.44,d+22.1])
 }
 for(const {p:q,d} of points)for(const s of [-1,1]){
   let dims=clip.get(q.join()+':'+i+':'+s)
   const legs=graph.get(q.join())?.legs||[]
   if(legs.length>=3){
      const clearance=Math.max(...legs.map(l=>l.half))+2.35
      if(q[0]===337&&q[1]===775.5&&name==='Chestnut Street')gaps[2].push([d-19.41,d+22.38])
      else gaps[2].push([d-clearance,d+clearance])
   }
   if(!dims)continue
   for(let b=0;b<2;b++)if(dims[b])gaps[b].push(s<0?[d-dims[b],d]:[d,d+dims[b]])
 }
 for(let [v,,before=1.5,after=before] of cross){
    if(v[0]<Math.min(p[0],p.at(-2))-80||v[0]>Math.max(p[0],p.at(-2))+80)continue
    let ref=points.find(q=>q.p[0]===v[0]&&q.p[1]===v[1])
    if(ref){
        for(let g of gaps)g.push([ref.d-before,ref.d+after])
    }
 }
 const onRoad=(at,offset=0)=>{
   let j=Math.max(1,points.findIndex(o=>o.d>=at))
   if(at>=length)j=points.length-1
   let a=points[j-1],b=points[j],d=unit(sub(b.p,a.p))
   return [plus(plus(a.p,d,at-a.d),right(d),offset),d]
 }
 railPaint(i,onRoad,gaps,stripe)
 const baysAtPark=i===parkRoad?parkLanes(points,gaps,stripe):null
 // Painted yellow taper west of Pine Hollow. Hatch the widening gap
 // and leave the turn pocket to the east unpainted.
 if(i===723){
    const s=points.find(q=>q.p[0]===-519.815).d
    gaps[0].push([s-13.9,s+31])
    const end=onRoad(s+10.5,-.345)[0]
    for(let side of [-1,1]){
       let prev=onRoad(s+10.5,side*.345)[0]
       for(let j=1;j<=8;j++){
          const next=onRoad(s+10.5+j*20.5/8,side*(.345-.205*j/8))[0]
          stripe(prev,next,.134,1);prev=next
       }
    }
    stripe(end,onRoad(s+10.5,.345)[0],.134,1)
    for(let t=11;t<29;t+=1.91){
       const width=.345-.01*(t-10.5)
       stripe(onRoad(s+t,-width)[0],onRoad(s+t+.81,width)[0],.122,1)
    }
 }
 if(mark&&limit>=20&&length>80&&t.highway!=='motorway'&&t.highway!=='trunk'){
   for(let s of [1,-1]){
     if(one&&s!==one)continue
     let [q,d]=onRoad(s===1?42:length-42,s*((s===1?hw:points.at(-1).half)+1.05))
     let prev=lastLimit.get([name,s,limit].join())
     if(prev&&len(q,prev)<520)continue
     if(junctions.some(n=>len(q,n.p)<17))continue
     lastLimit.set([name,s,limit].join(),q)
     marker.push([...q,d[0]*s,d[1]*s,limit])
   }
 }
 for(let s of [-1,1]){
    if(length<10||one&&s!==one)continue
    const turns=t['turn:lanes:'+(s===1?'forward':'backward')]||(one?t['turn:lanes']:null)
    if(!turns)continue
    const arr=turns.split('|')
    for(let l=0;l<arr.length;l++){
      const at=Math.min(length*.75,20)
      let [q,d]=onRoad(s===1?length-at:at,s*(travel-w*(arr.length-l-.5)))
      arrow(q,d.map(v=>v*s),arr[l])
    }
 }
 if(shoulders&&streetStriped(i,survey)&&southStriped(i,survey)){
   for(let side of [-1,1]){
     stripes.push([side*(outer-.29),2,0,2,.315])
     stripes.push([side*(outer-.016),3,0,2,.222])
   }
 }
 if(!stripes.length)continue
 if(isKellogg&&p[1]>1437)for(let d=1;d<length-2;d+=2.2)stripe(onRoad(d,-1.64)[0],onRoad(d+.88,1.64)[0],.141,1)
 
 // The through carriageway is one long OSM way here. Only the
 // custom buffer and extension marks belong between the two nodes.
 const opening=i===3482?points.find(k=>k.p[0]===-2688.3&&k.p[1]===3407.3)?.d:null
 if(i===3482&&!opening)throw Error('Review the Russell Street station')
 for(let j=1;j<points.length;j++){
   let a=points[j-1],b=points[j],span=b.d-a.d
   if(span<.005)continue
   const at=(d,x)=>plus(plus(a.p,sub(b.p,a.p),(d-a.d)/span),plus(a.normal,sub(b.normal,a.normal),(d-a.d)/span),x)
   const upper=deckCuts(a,b,i)
   for(let [offset,color,dash,edge,thickness] of stripes){
     // On the northern side of this Main Street link the surveyed
     // SWALK 5306 meets the return beneath both synthetic shoulder bands. The
     // +50 mm outer strip would stand above the 12–35 mm bitumen.
     if(i===2851&&edge===2&&offset<0&&a.p[0]===497.1&&b.p[0]===535.8)continue
     let parts=[[a.d,b.d]]
     // The west fog line opens for Rolling Ridge. The east line continues
     // across the cemetery drives. The western break is seen at stations
     // 148 to 161 m in the rectified Spring 2025 MassGIS imagery.
     // Grantwood opens on the east only. A short taper joins the
     // adjoining registered Pine segment without moving the rest of it.
     const cuts=i===871&&edge===1?(offset<0?[[147.6,161.45]]:[[0,15.55]]):opening&&color<2?[...gaps[edge||0],[opening-22.38,opening+(color===1?5.53:22.34)]]:gaps[edge||0]
     const trimmed=i===477?strongCut(a,b,offset,color,edge):baysAtPark&&color>=2?(offset>0?baysAtPark.east:baysAtPark.west):i===2585||i===2586?cutMerge(i,a,b,color,offset):[]
     for(let [start,end] of upper.length||trimmed.length?[...upper,...trimmed,...cuts]:cuts){
       parts=parts.flatMap(([u,v])=>u>=end||v<=start?[[u,v]]:[[u,Math.min(v,start)],[Math.max(u,end),v]].filter(p=>p[1]-p[0]>.005))
     }
     const line=(u,v)=>{
       if(v-u<.008)return
       let half=(thickness||.138)/2
       const sideAt=d=>{
          const r=a.half+(b.half-a.half)*(d-a.d)/span
          if(color>=2)return offset+Math.sign(offset)*(r-hw)
          if(isKellogg)return offset
          if(a.lateral&&color===0&&edge===1){
             const end=b.lateral??laneEdge(b.half)
             return Math.sign(offset)*(a.lateral+(end-a.lateral)*(d-a.d)/span)
          }
          const paint=color===1&&!one?Math.sign(offset-(-travel+w*back))*.14:0
          return (offset-paint)*laneEdge(r)/travel+paint
       }
       const lo=sideAt(u),hi=sideAt(v)
       graphic([at(u,lo-half),at(v,hi-half),at(v,hi+half),at(u,lo+half)],color)
     }
     for(let [u,v] of parts){
       if(dash)for(let start=Math.floor(u/12.192)*12.192;start<v;start+=12.192)line(Math.max(u,start),Math.min(v,start+3.048))
       else line(u,v)
     }
   }
 }
}
// The downtown right-turn pocket transitions into the hashed island.
// Field-level markings from MassGIS 2025 at links without OSM lane child nodes.
for(const [z0,z1] of [[1392.3,1411.2]]){
  stripe([-403.38,z0],[-403.06,z1],.14,1)
  for(let z=z0+.38;z<z1-1.5;z+=2.2)stripe([-406.7,z],[-403.63,z+.88],.144,1)
}
// MA 9 at the Hampshire Mall entrance. The outer stripes continue as
// short white extension dashes across the drive, with a triangular buffer.
{
 const p=[-2688.3,3407.3],east=unit([53.9,-35.7]),s=right(east)
 const P=(x,y)=>plus(plus(p,east,x),s,y)
 // Lane and shoulder extensions across the full signal opening, plus
 // the striped refuge between the eastbound lanes and the exit apron.
 for(let x=-21;x<21;x+=2.49){
   const end=x+1.02
   if(end<3.34||x>14.1)for(const y of [0,3.48,5.33])stripe(P(x,y),P(end,y),.13)
 }
 stripe(P(-21.87,-3.48),P(-4.6,-3.48),.14,1)
 stripe(P(3.4,.03),P(14,.03),.19)
 stripe(P(3.4,3.6),P(14,3.6),.19)
 const island=[[191.9,-182.27],[202.1,-182.27],[199.84,-178.73],[191.9,-178.73]]
 for(let j=0;j<4;j++)stripe(mall(...island[j]),mall(...island[(j+1)%4]),.17)
 for(let u=192.2;u<200;u+=1.2)stripe(mall(u,-178.79),mall(u+1.87,-182.21),.32)
 arrow(mall(198.72,-168.7),unit(sub(mall(200.12,-173.4),mall(198.34,-167.1))),'right')
 for(let [start,stop] of [[-56,-22.5],[23,66]]){
   stripe(P(start,4.57),P(stop,4.57),.12)
   for(let i=start+2;i<stop;i+=7.5)stripe(P(i,3.46),P(i,4.56),.124)
 }
 const q=[-2661.2,3372.3]
 const Q=(x,y)=>plus(plus(q,east,x),s,y)
 stripe(Q(-19,3.46),Q(-34,6.84),.164)
 stripe(Q(-34,6.84),Q(-39,6.84),.164)
 for(let j=0;j<5;j++){
   let base=-23.7-j*2.55,h=(1.01+.52*j)
   stripe(Q(base,3.55),Q(base-h*.58,3.55+h*.5),.31)
   stripe(Q(base-h*.58,3.55+h*.5),Q(base,3.55+h),.31)
 }
 stripe(Q(-39,4.56),Q(-39,6.89),.36)
}
// Wildwood loop and lot markings are baked with the campus.
mainPaint(stripe,graphic)
// Delimit parking separately from the travel lanes. Merge the ticks of
// adjoining stalls rather than drawing two white boundaries half a meter apart.
const stalls=bays(geography(map)),ends=[]
for(let {x,z,u,v,radius,gap} of stalls){
 const side=[-v,u],road=[u,v],p=plus([x,z],side,radius-gap-2.67)
 for(let sign of [-1,1]){
   let neighbor=stalls.find(c=>{
     let d=sub([c.x,c.z],[x,z])
     return dot(d,road)*sign>4&&dot(d,road)*sign<7.8&&Math.abs(dot(d,side))<1.1
   })
   let k=neighbor?dot(sub([neighbor.x,neighbor.z],[x,z]),road)/2:sign*2.9
   let pt=plus(p,road,k)
   if(ends.some(q=>len(q,pt)<1))continue
   ends.push(pt)
   stripe(pt,plus(pt,side,neighbor?1.12:2.4),.103)
   stripe(plus(pt,road,neighbor?-.46:0),plus(pt,road,neighbor?.46:-sign*.67),.102)
 }
}
// Boltwood parallel parking. Separate runs leave the service access,
 // event plaza and Spring Street approaches open. Dimensions estimated
 // from the 2025 aerial. No parking permissions or times are inferred.
for(const [side,begin,end,n]of [[-1,1623.76,1636.6,2],[1,1623.79,1636.5,2],
    [-1,1637.04,1675.42,6],[1,1642.18,1674.7,5]]){
  const P=(z,k)=>[-328.3+Math.max(0,z-1639.6)*2.2/42.5+side*k,z]
  for(let j=0;j<=n;j++){
    const z=begin+(end-begin)*j/n
    stripe(P(z,1.986),P(z,j===0||j===n?4.22:3.16),.107)
    stripe(P(z-(j===0?0:.58),1.986),P(z+(j===n?0:.58),1.986),.102)
  }
}
// Find space for each mast off all intersecting paved corridors, using
// projected distances to nearby road segments. Retain a record for QA.
const segs=new Map()
for(let [name,type,path] of roads)for(let k=2;k<path.length;k+=2){
 let a=path.slice(k-2,k),b=path.slice(k,k+2)
 const delta=sub(b,a),q=dot(delta,delta)
 if(q<.01)continue
 const radius=Math.max(edgeWidth(type,path,k,0),edgeWidth(type,path,k,1))*.5
 for(let u=Math.floor((Math.min(a[0],b[0])-14)/64);u<=Math.floor((Math.max(a[0],b[0])+14)/64);u++)
 for(let v=Math.floor((Math.min(a[1],b[1])-14)/64);v<=Math.floor((Math.max(a[1],b[1])+14)/64);v++){
  let key=u+','+v
  if(!segs.has(key))segs.set(key,[])
  segs.get(key).push([a,delta,q,radius])
 }
}
const clearance=p=>{
 let d=Infinity
 for(let [a,v,q,r] of segs.get(Math.floor(p[0]/64)+','+Math.floor(p[1]/64))||[]){
    let t=Math.min(1,Math.max(0,dot(sub(p,a),v)/q))
    d=Math.min(d,len(plus(a,v,t),p)-r)
 }
 return d
}
for(let b of bars){
 if(b[9]===-16||isWhitneyStop(b[9])||isJunctionStop(b[9]))continue // explicit post offsets in the approach frame
 let [x,z,u,v,r,k]=b,dir=[u,v],s=right(dir)
 let best=-Infinity,result
 for(let j=0;j<=8;j++)for(let h=0;h<=12;h++){
   let span=r+1.26+j*.54
   const dist=(k===3?b[10]:0)+(h%2?-1:1)*Math.ceil(h/2)*1.08
   const pt=plus(plus([x,z],dir,dist),s,span)
   let score=Math.min(1.26,clearance(pt))-.063*j-.023*h
   if(score>best){best=score;result=[dist,span]}
 }
 b[10]=result[0];b[12]=result[1]
 if(marketSignal(b[9])){
   const [mast,second]=pairs[b[8]],delta=sub(mast,b)
   b[10]=dot(delta,dir);b[12]=dot(delta,s)
   b.push(...second)
 }
 // Move the school-side sign clear of the wide driveway mouth, on the
 // west verge of the southbound approach.
 if(b[9]===66734549&&v>.8)b[12]=8.23
 if(b[9]===66734549&&u>.8){b[10]=-1.14;b[12]=3.97}
 // Keep the Strong Street stop sign outside the wider curved return.
 if(b[9]===-2){b[10]=-1.1;b[12]=7.89}
 // Pole bases inferred from shadows and road edges in the 2025 ortho.
 // Encode longitudinal and transverse offsets in the usual approach frame.
 if(b[9]===66764005){
   const anchor=({2508:[-46.79,-959.06],2529:[-64.04,-932.17],
                   932:[-66.71,-949.05],4830:[-45.43,-933.08]})[b[8]]
   const delta=sub(anchor,b)
   b[10]=dot(delta,dir);b[12]=dot(delta,s)
   if(clearance(anchor)<.5||b[12]<r)throw Error('Eastman mast in street '+anchor)
 }
}
bars.push(...yieldRows)
count[2]=(count[2]||0)+yieldRows.length
for(const sign of signs){
 if(sign[6]==='Strong Street'&&sign[7]==='East Pleasant Street'){
   sign[0]=-149.04;sign[1]=195.85
 }
 if(sign[6]==='Tillson Farm Road'&&sign[7]==='East Pleasant Street'){
   sign[0]=-43.91;sign[1]=-935.91
 }
 // Keep the existing blades on the verge south of the 497 landing.
 if(sign[6]==='497 East Pleasant Street'&&sign[7]==='East Pleasant Street'){
   sign[0]=-50.0286;sign[1]=-518.2839
 }
 let [x,z]=sign
 if(clearance([x,z])<.53){
   let chosen=[x,z],best=-Infinity
   for(let dx=-4;dx<=4;dx+=.5)for(let dz=-4;dz<=4;dz+=.5){
      let score=Math.min(1.45,clearance([x+dx,z+dz]))-.115*Math.hypot(dx,dz)
      if(score>best){best=score;chosen=[x+dx,z+dz]}
   }
   sign[0]=chosen[0];sign[1]=chosen[1]
 }
}
for(let i=marker.length-1;i>=0;i--)if(clearance(marker[i])<.51)marker.splice(i,1)
// Named one-way streets. A side-street driver sees the travel arrow
// across the junction. At the exit of a one-way block, orient an R5-1
// toward someone trying to enter against traffic. Do not guess on ramps.
const oneWay=[]
const freePost=(p,f,r,start,id,road)=>{
 let best,rank=-Infinity
 for(let k=0;k<=12;k++)for(let j=0;j<=5;j++){
   let q=plus(plus(p,f,start+k*.5),right(f),r+.97+j*.45)
   let space=clearance(q)
   if(space<.65||signs.some(s=>len(s,q)<.95)||oneWay.some(s=>len(s,q)<1.75))continue
   if(bars.some(([x,z,u,v,,,,,,,span,,side])=>len(q,[x+span*u-side*v,z+span*v+side*u])<1.3))continue
   let score=Math.min(1.3,space)-.05*k-.082*j
   if(score>rank){rank=score;best=[...q,...f,id,road]}
 }
 if(best)oneWay.push(best)
}
for(let {p,legs} of junctions){
 let flows=legs.filter(a=>a.one&&a.name&&a.type>0&&a.type<4&&attrs[a.i].junction!=='roundabout')
 if(!flows.length)continue
 for(let side of legs){
   if(!side.coming||side.type<1)continue
   const flow=flows.find(a=>a.name!==side.name&&Math.abs(dot(a.d,side.d))<.48)
   if(!flow)continue
   const f=side.d.map(v=>-v),axis=flow.d.map(v=>v*flow.s*flow.one)
   if(flows.some(a=>a.name===flow.name&&dot(a.d,axis)*a.s*a.one<0))continue
   freePost(p,f,side.half,flow.half+1.08,dot(axis,right(f))>0?3:4,flow.i)
 }
 for(let a of flows)if(a.coming&&legs.some(l=>l.type>0&&l.name!==a.name&&Math.abs(dot(l.d,a.d))<.62)
     &&!legs.some(l=>!l.coming&&l.name===a.name&&dot(l.d,a.d)<-.68))
     freePost(p,a.d,a.half,Math.max(...legs.map(l=>l.half))+.98,13,a.i)
}
// The lane centre here runs to one side of parallel parking and broad
// junction flares. Test posts against the municipal paving as well.
const onQuad=new Map()
for(const [z,l,r,b] of quad.runs){
 if(!onQuad.has(z))onQuad.set(z,new Set())
 if(!b)for(let x=l;x<r;x++)onQuad.get(z).add(x)
}
const posts=[...oneWay,...signs].filter(([x,z])=>x> -380&&x< -65&&z>2016&&z<2258)
for(const post of posts){
 let chosen,score=Infinity
 for(let i=-18;i<=18;i++)for(let j=-18;j<=18;j++){
   const x=post[0]+i*.5,z=post[1]+j*.5
   if(i*i+j*j>=score||clearance([x,z])<.58)continue
   let free=true
   for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)
     free&&=onQuad.get(Math.floor(z*2)+v)?.has(Math.floor(x*2)+u)
   if(!free||posts.some(r=>r!==post&&len(r,[x,z])<1.46)||quad.crowns.some(([,a,b])=>Math.hypot(x-a,z-b)<1.48))continue
   chosen=[x,z];score=i*i+j*j
 }
 if(!chosen)throw Error('No clear corner at '+post)
 ;[post[0],post[1]]=chosen
}
for(const [,type,points] of quad.marks)for(let i=1;i<points.length;i++)
   stripe(points[i-1],points[i],type==='CROSSWALK'?.19:.099)
const zones=bakeSpeeds(roads,profile,marker,clearance)
// Keep existing lane geometry first within every tile. Parking is
// clipped to the same diagonal as the driving mesh, including steep lots.
accessPaint(graphic,stripe)
const laneBytes=new Map([...tiled].map(([key,a])=>[key,a.length]))
for(const [,id,points] of parking.paint)for(let k=1;k<points.length;k++)
   stripe(points[k-1],points[k],id<0?.113:.102)
function accessible(x,z,a){
 const pos=(u,v)=>[x+u*Math.cos(a)-v*Math.sin(a),z+u*Math.sin(a)+v*Math.cos(a)]
 function stroke(p,w){
   for(let k=1;k<p.length;k++)stripe(pos(...p[k-1]),pos(...p[k]),w)
 }
 const arc=(x,z,r,p,q,n)=>Array.from({length:n+1},(_,i)=>[x+r*Math.cos(p+(q-p)*i/n),z+r*Math.sin(p+(q-p)*i/n)])
 stroke(arc(-.15,.21,.421,.17,4.16,17),.113)
 stroke([[-.26,-.47],[-.18,.081],[.26,.081],[.442,.498],[.62,.421]],.139)
 stroke([[-.201,-.20],[.17,-.20]],.107)
 graphic(arc(-.28,-.67,.147,0,2*Math.PI,12).slice(0,-1),0)
}
// Confirmed on the paired town inventory and overhead review. Keep clear
// space at the aisles. No invented restrictions, rates or hours.
for(const [x,z,a]of [[-382.73,1680.7,0],[-340.82,1697.13,Math.PI],[-338.2,1697.16,Math.PI],
  [-480.85,1597.04,Math.PI*.5],[-472.78,1597.7,2.22]])accessible(x,z,a)
const data=[],index=[],parkingIndex=[]
let offset=0
for(const [key,list] of tiled){
 const b=Buffer.from(list)
 const prefix=laneBytes.get(key)??0
 if(b.length>prefix)parkingIndex.push([key,prefix,b.length-prefix])
 data.push(b);index.push([...key.split(',').map(Number),offset,b.length]);offset+=b.length
}
fs.writeFileSync('Unity/Assets/StreamingAssets/Amherst/paint.bin',Buffer.concat(data))
fs.mkdirSync('output/bays-study',{recursive:true})
fs.writeFileSync('output/bays-study/markings.json',JSON.stringify(parkingIndex))
const stats={roads:roads.length,markedCrossings:cross.length,clusters:clusters.length,stops:count[1],yield:count[2],signalApproaches:count[3],directionBoards:oneWay.length,namePosts:signs.length,limitBoards:marker.length,townFaces:marker.filter(m=>m[5]).length,tiles:index.length,triangles:offset/13}
const round=(k,v)=>typeof v==='number'?Math.round(v*10000)/10000:v
fs.writeFileSync(dir+'RoadRules.json',JSON.stringify({profile,index,bars,signs,marker,oneWay,pond,zones,stalls,stats,mainGuide},round))
console.log(stats)
// Original lettering and symbols. Plates are clipped to physical shapes
// by the game meshes. Each cell has a gutter to protect distant mipmaps.
GlobalFonts.registerFromPath(dir+'barlow800.ttf','Route')
const canvas=createCanvas(2048,2048),ctx=canvas.getContext('2d')
for(let i=0;i<16;i++){
 ctx.save();ctx.translate(256+512*(i%4),256+512*Math.floor(i/4))
 ctx.textAlign='center';ctx.textBaseline='middle'
 const poly=(s,d,a,rad)=>{ctx.beginPath();for(let j=0;j<s;j++)ctx.lineTo(Math.cos(a+2*j*Math.PI/s)*rad,Math.sin(a+2*j*Math.PI/s)*rad);ctx.closePath();ctx.fillStyle=d;ctx.fill()}
 const text=(s,f,h,w,color)=>{ctx.fillStyle=color;ctx.font='800 '+f+'px Route';ctx.fillText(s,0,h,w)}
 const red='#c71927',white='#fffef4',dark='#14171a'
 ctx.fillStyle=i<2?red:white;ctx.fillRect(-256,-256,512,512)
 if(i===0){
   poly(8,white,Math.PI/8,258);poly(8,red,Math.PI/8,244);text('STOP',178,0,406,white)
 }else if(i===1){
   ctx.save();ctx.scale(1,1.16);ctx.translate(0,-65);poly(3,white,Math.PI/2,267);poly(3,red,Math.PI/2,248);poly(3,white,Math.PI/2,174);ctx.restore()
   text('YIELD',67,-94,204,red)
 }else if(i===2){
   ctx.fillStyle=red;ctx.fillRect(-254,-254,508,508);text('ALL WAY',206,-8,449,white)
 }else if(i===3||i===4){
   ctx.fillStyle=dark;ctx.fillRect(-249,-243,498,486)
   ctx.save();ctx.scale(i===3?1:-1,1)
   ctx.fillStyle=white;ctx.beginPath()
   for(let p of [[-216,-107],[96,-107],[96,-188],[224,0],[96,188],[96,107],[-216,107]])ctx.lineTo(...p)
   ctx.closePath();ctx.fill();ctx.restore()
   ctx.save();ctx.translate(i===3?-45:45,0);text('ONE WAY',171,-5,305,dark);ctx.restore()
 }else if(i===13){
   ctx.fillStyle=red;ctx.beginPath();ctx.arc(0,0,238,0,Math.PI*2);ctx.fill()
   ctx.fillStyle=white;ctx.fillRect(-183,-32,366,64)
   text('DO NOT',89,-102,304,white);text('ENTER',89,107,286,white)
 }else{
   ctx.strokeStyle=dark;ctx.lineWidth=14;ctx.beginPath();ctx.roundRect(-225,-229,450,458,26);ctx.stroke()
   text('SPEED',85,-161,338,dark);text('LIMIT',85,-81,335,dark);text(String((i-1)*5),244,81,357,dark)
 }
 ctx.restore()
}
fs.writeFileSync(dir+'RoadPlates.png',canvas.toBuffer('image/png'))
