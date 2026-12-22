import {ShapeUtils,Vector2} from 'three'
import {plantingKit} from './bed-plants.mjs'
import {plane,raised} from './site-tools.mjs'
import {stone} from './curbstone.mjs'
import {height} from './graded-height.mjs'
import {clamp,mix,random} from '../src/geo.js'
import {at,corners,hub,coreRadius,apronRadius,point,islands,ladders,solid} from './triangle-plan.mjs'

const lerp=(a,b,f)=>a.map((n,i)=>mix(n,b[i],f))
const length=([x,z],[u,v])=>Math.hypot(u-x,v-z)
const towards=(a,b,n)=>lerp(a,b,n/length(a,b))
const up=([x,z,h])=>[x,height(x,z)+h,z]
const tau=Math.PI*2
function top(m,poly,slot){
 plane(poly,cut=>{
   for(let j=2;j<cut.length;j++){
     const a=cut[0],b=cut[j-1],c=cut[j]
     const det=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
     if(Math.abs(det)<1e-7)continue
     for(const p of det<0?[a,b,c]:[a,c,b]){
       m.pos.push(...up(p))
       m.col.push(slot,p[3]??p[0]/3.2,p[4]??p[1]/3.2)
     }
   }
 })
}
function polygon(m,run,slot,h){
 for(const ids of ShapeUtils.triangulateShape(run.map(([x,z])=>new Vector2(x,z)),[])){
   top(m,ids.map(i=>[...run[i],h]),slot)
 }
}
function divide(path,step,closed=false){
 const chain=[]
 for(let i=0;i<(closed?path.length:path.length-1);i++){
   const a=path[i],b=path[(i+1)%path.length],n=Math.ceil(length(a,b)/step)
   for(let j=0;j<n;j++)chain.push(lerp(a,b,j/n))
 }
 if(!closed)chain.push(path.at(-1))
 return chain
}
function kerb(m,a,b,c,d,j){
 const tile=(j&1)*.5,v=(j>>1&3)*.25
 top(m,[[...a,tile+.002,v+.138],[...b,tile+.498,v+.138],[...d,tile+.498,v+.21],[...c,tile+.002,v+.21]],-14)
 stone(m,up(a),up(b),up([...b.slice(0,2),-.055]),up([...a.slice(0,2),-.055]),j,.49,.247,true)
}
const ramps=ladders.flatMap(([,a,b,w])=>[[a,w],[b,w]])
function level(p){
 let h=.14
 for(const [a,w] of ramps)h=Math.min(h,.019+.121*clamp((length(p,a)-w*.56)/1.1))
 return h
}
function walk(m,run,index){
 const path=divide(run,1.16)
 const stations=path.map((p,i)=>{
   const a=path[Math.max(i-1,0)],b=path[Math.min(i+1,path.length-1)]
   const u=(b[1]-a[1])/length(a,b),v=(a[0]-b[0])/length(a,b)
   const opening=index===1&&p[1]<907&&p[1]>898
   const h=opening?.018:level(p),width=[2.16,2.84,2.47,2.85][index]
   const cross=d=>[p[0]+u*d,p[1]+v*d]
   return [[...p,h],[...cross(.205),h],[...cross(width),opening?.03:.141]]
 })
 for(let i=1;i<path.length;i++){
   const [a,c,e]=stations[i-1],[b,d,f]=stations[i]
   kerb(m,a,b,c,d,i)
   const pad=a[2]<.045&&b[2]<.045&&ramps.some(([p])=>length(a,p)<2.18)
   const l=lerp(c,e,.25),r=lerp(d,f,.25)
   if(pad)top(m,[[...c,0,0],[...d,3,0],[...r,3,1.5],[...l,0,1.5]],-7)
   top(m,[pad?l:c,pad?r:d,f,e],-6)
   stone(m,up(f),up(e),up([e[0],e[1],-.065]),up([f[0],f[1],-.065]),i,.48,.21,true)
 }
}
// Cut the pedestrian route *through* each refuge. Interpolate both
// partitions at the exact same joint so there is no floating warning pad.
function haven(m,run,index){
 const axis=[[20,19],[18,17],[14,13],[12,15],[13,16]][index]
 const path=divide(run,.68,true)
 const [a,b]=axis.map(n=>ladders[n-12].slice(1,3).sort((a,b)=>Math.min(...run.map(p=>length(a,p)))-Math.min(...run.map(p=>length(b,p))))[0])
 const span=length(a,b),u=(b[0]-a[0])/span,v=(b[1]-a[1])/span
 const h=([x,z])=>.021+.119*clamp((Math.abs((x-a[0])*v-(z-a[1])*u)-1.52)/.72)
 // A linear section can cross several edges on a sharply angled island.
 // Clip the triangles into strips before assigning the ramp elevation.
 const sections=[[-v,u,[-2.24,-1.52,1.52,2.24]],[u,v,[.66,span-.66]]]
 function slice(poly,i=0){
    if(poly.length<3)return
    if(i===2){
       const [x,z]=poly.reduce(([x,z],[p,q])=>[x+(p-a[0])/poly.length,z+(q-a[1])/poly.length],[0,0])
       const pad=Math.abs(x*v-z*u)<1.52&&(x*u+z*v<.66||x*u+z*v>span-.66)
       const scale=pad?.39:3.2
       top(m,poly.map(p=>[...p,h(p),p[0]/scale,p[1]/scale]),pad?-7:-6)
       return
    }
    const [dx,dz,cuts]=sections[i]
    for(const cut of cuts){
      const low=[],high=[],d=poly.map(([x,z])=>(x-a[0])*dx+(z-a[1])*dz-cut)
      for(let j=0;j<poly.length;j++){
        const k=(j+1)%poly.length
        if(d[j]<=0)low.push(poly[j])
        if(d[j]>=0)high.push(poly[j])
        if(d[j]*d[k]<0){
          const p=lerp(poly[j],poly[k],d[j]/(d[j]-d[k]))
          low.push(p);high.push(p)
        }
      }
      slice(low,i+1);poly=high
    }
    slice(poly,i+1)
 }
 for(const ids of ShapeUtils.triangulateShape(run.map(p=>new Vector2(...p)),[]))slice(ids.map(i=>run[i]))
 for(let j=0;j<path.length;j++){
   const p=path[j],q=path[(j+1)%path.length]
   stone(m,up([...p,h(p)]),up([...q,h(q)]),up([...q,-.04]),up([...p,-.04]),j,.49,.205)
 }
}
function apron(m){
 const n=88
 for(let j=0;j<n;j++){
   const a=(r,h)=>[...point(r,j*tau/n),h],b=(r,h)=>[...point(r,(j+1)*tau/n),h]
   const r=coreRadius,s=apronRadius
   kerb(m,b(s,.052),a(s,.052),b(s-.27,.067),a(s-.27,.067),j)
   top(m,[a(s-.27,.067),b(s-.27,.067),b(r,.143),a(r,.143)],-15)
   kerb(m,b(r,.408),a(r,.408),b(r-.32,.415),a(r-.32,.415),j)
   top(m,[a(r-.32,.415),b(r-.32,.415),[...hub,.91]],-27)
 }
}
function garden(m){
 const rnd=random(718177076)
 // Groups of sedges, seed heads and mixed perennial foliage. Keep the
 // centre taller, with low planting on the driver's sight lines.
 for(let j=0;j<190;j++){
   const t=j*2.39996,r=5.08*Math.sqrt((j+.25)/190)
   const [x,z]=point(r,t),y=height(x,z)+.884-r*.09
   const h=(.24+rnd()*.34)*(1.52-.13*r)
   const autumn=Math.cos(t*4+r*1.4)>.47
   m.frame(x,y,z,rnd()*tau)
   if(j%11===0){
      m.ball(0,.12,0,.36+rnd()*.42,.25+rnd()*.19,.49,'#837863',true,rnd)
   }
   for(let i=0;i<19;i++){
      const angle=i*2.39996,c=Math.cos(angle),s=Math.sin(angle)
      const d=.18+rnd()*.48,H=h*(.55+rnd()*.7),w=(autumn?.029:.071)*(.65+rnd())
      const pt=(r,f,o)=>[c*r-s*o,H*f,s*r+c*o]
      const tone=(autumn?['#bb8532','#97632c','#e2bd67','#b79c45']:['#66713f','#55652d','#abb74f','#857729'])[i%4]
      const a=pt(.12,-.23,0),b=pt(.52*d,.77,-w),e=pt(.52*d,.77,w)
      m.tri(a,b,e,tone);m.tri(b,pt(d,.94-d*.41,0),e,tone)
      if(i%8===0){
        const tip=pt(.35*d,1.42,0)
        m.rod(a,tip,.012,.006,'#757333',3)
        m.rod(tip,pt(.46*d,1.76,0),.041,.012,autumn?'#eac389':'#862e39',4)
      }
   }
 }
 m.frame()
}
function chevron(m,t){
 const [x,z]=point(4.94,t)
 m.frame(x,height(x,z)+.43,z,t-Math.PI/2)
 m.box(0,1.01,0,.074,2.33,.057,'#737877')
 m.box(0,1.94,0,1.182,.767,.042,'#777879')
 m.box(0,1.94,.025,1.174,.759,.012,'#f1efe3')
 for(const u of [-.26,.26]){
    const q=(x,y)=>[u+x,1.94+y,.04]
    for(const s of [1,-1])m.quad(q(-.23,s*.345),q(.032,s*.345),q(.265,0),q(.003,0),'#171719')
 }
 m.frame()
}
function plaza(m){
 // Connect the two front doors and public sidewalks. The short wedge
 // at Kendrick is the grass pocket between the corner and the slip lane.
 // A continuous lawn under the walk polygons prevents the old lot
 // mask showing through the grass between paths and storefront bays.
 for(const lot of [
    [[612,1318],[624,973],[648,933],[699,888],[739,884],[951,1047],[1068,1166],[1065,1282],[737,1315]],
    [[754,287],[899,329],[935,356],[903,424],[847,421],[793,567],[767,507]],
    [[795,591],[887,611],[838,664],[848,714],[807,677]]
 ])polygon(m,lot.map(at),-12,.062)
 const walks=[
   [[776,478],[851,496],[846,519],[780,501]],
   [[799,576],[845,439],[884,451],[830,584]],
   [[825,557],[938,599],[924,626],[814,586]],
   [[849,416],[1062,491],[1050,522],[841,442]],
   [[666,1316],[709,1006],[731,959],[758,920],[781,939],[755,976],[742,1014],[701,1318]],
   [[756,916],[830,917],[951,1005],[1098,1134],[1081,1208],[803,951],[756,965]],
   [[615,1133],[666,1072],[699,1052],[701,1085],[666,1114],[629,1161]],
   [[608,1244],[700,1262],[696,1292],[608,1271]],
   [[681,953],[711,958],[687,1069],[657,1060],[675,1004]]
 ]
 for(const [i,run] of walks.entries())polygon(m,run.map(at),-6,.119+i*.0024)
 const kit=plantingKit(random(4949),19,8)
 const rnd=random(1248)
 for(const [x,y,n,step] of [[874,394,7,4],[796,406,9,6],[790,506,9,8],[788,582,6,5],[688,935,6,4],[650,1045,5,4],[794,903,6,3]]){
    for(let j=0;j<n;j++){
      const p=at([x+j*step+(rnd()-.5)*4,y+(y>900?.72:.37)*j*step+rnd()*5])
      kit.hosta(m,...p,.39+rnd()*.36,true)
    }
 }
 m.frame()
 // Low granite parking stops along the southern face of the bank.
 for(let i=0;i<4;i++){
    const [x,z]=at([880+31*i,463+11.7*i])
    m.frame(x,height(x,z)+.055,z,.362)
    m.box(0,.035,0,1.62,.153,.214,'#aaa99f')
 }
 m.frame()
}
function fixtures(m){
 // Crossed green street blades on the island next to the bypass.
 const [px,pz]=at([656,799]),py=height(px,pz)
 m.rod([px,py-.08,pz],[px,py+3.58,pz],.052,.044,'#626c68',8)
 for(const [legend,length,h,a] of [['TRIANGLE ST',1.54,3.022,.766],['E PLEASANT ST',1.748,3.36,1.702]]){
    for(const side of [0,Math.PI]){
       m.frame(px,py+h,pz,a+side)
       m.box(0,0,.018,length,.301,.034,'#e4e6d7')
       m.box(0,0,.037,length-.032,.264,.012,'#24644d')
       raised(m,legend,0,-.084,.044,length-.143,.169,'#fcf9ea',95)
    }
 }
 m.frame()
 // Directional sign in the flower bed seen from the southern approach.
 const [bx,bz]=point(4.42,.966)
 m.frame(bx,height(bx,bz)+.526,bz,-.38)
 for(const u of [-.909,.909])m.box(u,.729,0,.124,1.58,.112,'#584634')
 m.box(0,1.142,0,2.086,.865,.117,'#574139')
 m.box(0,.79,.071,2.06,.162,.033,'#c6b99d')
 raised(m,'AMHERST',0,1.061,.074,1.617,.281,'#efe2c5')
 m.frame()
 // Curved arms, bell shades and stepped feet along the park edge.
 for(const [px,pz,a] of [[360,245,2.52],[539,208,0],[725,245,3.13],[782,605,3.1],[858,800,2.54],[437,974,0],[433,724,.15],[350,514,.14],[632,808,3.16],[628,1171,3.16]]){
    const [x,z]=at([px,pz]),black='#292e30'
    m.frame(x,height(x,z)+.06,z,a)
    const section=(a,b,r,t)=>m.rod([0,a,0],[0,b,0],r,t,black,10)
    section(-.1,.22,.21,.18);section(.22,.78,.149,.114);section(.78,.87,.176,.098)
    section(.87,5.7,.091,.057);section(5.67,5.79,.138,.102)
    m.ball(0,5.825,0,.078,.123,.078,black)
    const arm=t=>[2.161*t,5.065+.603*t+.235*Math.sin(Math.PI*t),0]
    for(let j=1;j<=8;j++)m.rod(arm((j-1)/8),arm(j/8),.052,.052,black,7)
    m.rod([0,4.786,0],[.97,5.567,0],.024,.024,black)
    const shade=(p,q,r,s,c=black)=>m.rod([2.16,p,0],[2.16,q,0],r,s,c,12)
    shade(5.29,5.68,.037,.043);shade(5.2,5.31,.182,.122)
    shade(4.962,5.21,.299,.12);shade(4.908,4.972,.371,.308)
    shade(4.867,4.914,.251,.338,'#d9d9bb')
 }
 // Keep-right board at the tapered end of the south refuge.
 const [sx,sz]=at([533,1002])
 m.frame(sx,height(sx,sz)+.126,sz,.01)
 m.box(0,1.39,0,.073,2.912,.066,'#626867')
 m.box(0,2.51,.04,.669,.906,.043,'#313333')
 m.box(0,2.51,.069,.638,.873,.021,'#f1f1e5')
 m.box(-.159,2.63,.091,.127,.435,.028,'#292728')
 m.quad([-.122,2.125,.104],[.009,2.125,.104],[.219,2.623,.104],[.102,2.674,.104],'#262926')
 m.tri([-.019,2.661,.113],[.29,2.534,.113],[.25,2.891,.113],'#262926')
 m.frame()
}
export function buildTriangle(block){
 const m=block.mesh
 m.frame()
 corners.forEach((run,i)=>walk(m,run,i))
 islands.forEach((run,i)=>haven(m,run,i))
 polygon(m,[[648,-17],[659,37],[662,97],[650,200],[602,273],[601,195],[615,93]].map(at),-18,.032)
 apron(m);garden(m)
 for(const t of [-1.69,-2.55,1.34,.54])chevron(m,t)
 fixtures(m);plaza(m)
 const rnd=random(49221)
 for(const [px,pz,h] of [[675,1086,.625],[663,1223,.56],[903,965,.52],[810,376,.499],[877,253,.61],[403,878,.83],[346,696,.99],[432,214,.86],[811,285,.55],[369,1023,.95],[411,1120,.786]]){
   const [x,z]=at([px,pz])
   block.instances.push([15+Math.floor(6*rnd()),x,height(x,z)-.07,z,rnd()*tau,h*.552,h,h*.552])
 }
 ;(block.solids??=[]).push(solid)
}
