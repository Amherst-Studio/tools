// Rear landings in the wall frames of the measured Cherry Lane houses.
// Depth follows the town polygon. Reconcile the shared edge with the newer
// roof survey, including the two rear additions on the westernmost lot.
import {deck6009,deckBeam6009} from './field/east/deck.mjs'
import records from '../src/orchard-records.json' with {type:'json'}
import {height} from './graded-height.mjs'
import {random,clamp} from '../src/geo.js'
import {pane} from './loop-detail.mjs'

const walnut=['#87573d','#75472d','#8d6044','#835337','#a37452']
const ash=['#ad9578','#ac8b69','#91735a','#af9272','#937f6b']
const cedar=['#a47552','#a87046','#ad7851','#ab7650','#99633c']
const extent=(p,k)=>[Math.min(...p.map(q=>q[k])),Math.max(...p.map(q=>q[k]))]
export function landing(h){
 const link=Object.entries(records.links).find(([,row])=>row[1]===h.x)
 if(h.x===662)return // The gallery and rear terrace belong to return-home.
 const id=link?Number(link[0]):7741
 if(id===6009)return deck6009(h)
 const poly=records.STRUCTURES[id][1].map(p=>h.local(...p))
 let [l,r]=extent(poly,0),[a,b]=extent(poly,1)
 let i=0,t=h.parts[0][1]
 // Leave the projection at 586.6 intact. This side deck uses the
 // remaining open bay and returns down the back of the projection.
 if(id===6016){i=3;t=h.parts[i][1];l=-5.27;r=-1.084}
 if(id===6015)l=-2.58
 if(id===6023){l=1.51;r=7.17}
 if(id===6022)r=1.988
 const depth=id===7741?1.53:id===6014?4.61:id===6015?3.61:id===6023?3.34:b-a
 const door=id===6022?.48:(l+r)/2
 const stair=link?.[1][2][0],side=id===6022?1:[6014,6015,6021,6023].includes(id)?-1:0
 const center=stair?records.STRUCTURES[stair][1].map(p=>h.local(...p)):poly
 const mid=k=>extent(center,k).reduce((v,w)=>v+w)/2
 // Step past the lower garage wing before descending along the side.
 const offset=id===6015?t-2.72:side?clamp(mid(1)-(a+b)/2,-depth/2+.82,depth/2-.82)+t-depth/2:
      clamp(mid(0),l+.94,r-.94)
 const anchor=side?[side===1?r:l,offset]:[offset,t-depth]
 const ground=(u,v)=>height(...h.world(u,v))
 let deck=h.base+.216
 for(const u of [l,(l+r)/2,r])for(const v of [t,t-depth*.5,t-depth])
   deck=Math.max(deck,ground(u,v)+.23)
 return {id,l,r,back:t-depth,t,depth,door,i,anchor,deck,side}
}

export function boards(m,site,p,info,stamp){
 const {id,l,r,back,t,depth,door,anchor,deck,side}=p
 const rng=random(id*100003),palette=[cedar,ash,walnut][id%3]
 const wood=()=>palette[Math.floor(rng()*5)]
 const light=id%2?'#e2ded0':'#b79976',edge=id%2?'#aaa393':'#865e43',iron='#343538'
 const {x,z,yaw,world}=site
 const ground=(u,v)=>height(...world(u,v))
 const frame=()=>m.frame(x,0,z,yaw)
 const box=(u,y,v,w,h,d,c)=>m.box(u,y,v,w,h,d,c)
 const pad=(u,v,w,d,y)=>info.floors.push([...world(u,v),w*.5,d*.5,yaw,y,id])
 const guard=(u,v,w,d)=>info.rails.push([...world(u,v),w*.5,d*.5,yaw,id])
 frame()
 const span=r-l,c=(l+r)*.5,e=(back+t)*.5
 pad(c,e,span,depth,deck)
 box(c,deck-.143,e,span,.196,depth,'#543e30')
 const n=Math.ceil(depth/.146)
 for(let j=0;j<n;j++)box(c,deck-.024,back+(j+.5)*depth/n,span+.034,.048,depth/n-.005,wood())
 box(c,deck-.102,back-.027,span+.061,.202,.058,edge)
 const wall=t-.067
 // Full-height double door, threshold, raised trim and divided lights.
 box(door,deck+1.063,wall,2.05,2.166,.137,light)
 box(door,deck+1.046,wall-.074,1.898,2.071,.037,iron)
 for(const s of [-1,1]){
    const u=door+s*.459
    box(u,deck+1.043,wall-.106,.904,2.047,.051,light)
    m.frame(x,0,z,yaw+Math.PI)
    pane(m,-u,deck+1.116,-wall+.14,.782,1.729)
    frame()
    for(const j of [-1,0,1])box(u,deck+1.112+j*.421,wall-.15,.795,.023,.028,light)
    box(u,deck+1.11,wall-.151,.028,1.756,.031,light)
    box(door+s*.094,deck+1.018,wall-.182,.041,.247,.074,iron)
 }
 for(let s of [-1,1]){
    const u=door+s*1.15
    box(u,deck+1.851,wall-.069,.13,.232,.145,iron)
    box(u,deck+1.851,wall-.178,.148,.257,.137,'#c7ac74')
    box(u,deck+2.004,wall-.178,.219,.069,.193,iron)
    box(u,deck+1.695,wall-.178,.19,.052,.186,iron)
 }
 box(door,deck+.028,t-.214,2.05,.052,.24,edge)
 box(door,deck+2.195,t-.13,2.211,.082,.259,light)
 // The upper guard is also a structural post on a falling site.
 const post=(u,v)=>{
    const foot=Math.min(ground(u,v)-(id===6009?1.35:.126),deck-.245)
    box(u,(foot+deck)/2,v,.152,deck-foot,.152,'#614533')
    box(u,deck+.462,v,.105,.954,.105,light)
    box(u,deck+.959,v,.132,.051,.132,edge)
    box(u,deck+.997,v,.154,.026,.154,light)
 }
 function rail(a,b,u,v){
    const width=Math.hypot(u-a,v-b)
    if(width<.12)return
    const X=(a+u)/2,Z=(b+v)/2,w=Math.abs(a-u),d=Math.abs(b-v)
    guard(X,Z,w+.09,d+.09)
    const steps=Math.max(1,Math.ceil(width/1.9))
    for(let j=0;j<=steps;j++)post(a+(u-a)*j/steps,b+(v-b)*j/steps)
    for(const y of [.128,.865])box(X,deck+y,Z,w+.063,.074,d+.063,light)
    box(X,deck+.928,Z,w+.123,.047,d+.123,edge)
    const count=Math.ceil(width/.137)
    for(let i=1;i<count;i++){
      if(Math.abs(i/count*steps-Math.round(i/count*steps))*width/steps<.074)continue
      box(a+(u-a)*i/count,deck+.489,b+(v-b)*i/count,.035,.697,.035,id%3===0?iron:light)
    }
 }
 // Expose diagonal bracing only on the high downhill decks.
 if([6023,6021,6022,6015,7741].includes(id)){
   const top=deck-.21
   for(const s of [-1,1]){
     const u=s<0?l+.08:r-.08
     const rise=Math.min(.88,top-ground(u,back+.08)-.07)
     if(rise>.26)m.rod([u,top-rise,back+.074],[u-s*rise*.9,top,back+.074],.079,.079,'#795440',4)
   }
 }
 const half=.743
 const run=(start,end,opening,emit)=>{
    if(opening==null)emit(start,end)
    else{emit(start,opening-half);emit(opening+half,end)}
 }
 run(l+.04,r-.04,side?null:anchor[0],(a,b)=>rail(a,back+.046,b,back+.046))
 for(const [s,u] of [[-1,l],[1,r]]){
    box(u,deck-.104,e,.037,.203,depth,edge)
    run(back+.143,t-.094,side===s?anchor[1]:null,(a,b)=>rail(u-s*.047,a,u-s*.047,b))
 }
 const [u,v]=anchor,dx=side,dz=side?0:-1
 const local=(a,b)=>[u-dz*a+dx*b,v+dx*a+dz*b]
 // Solve the number of risers at the actual grade at the end of the run.
 let steps=1,tread=.312
 while(steps<22&&deck-ground(...local(0,steps*tread))>(steps+1)*.174)steps++
 let target=ground(...local(0,steps*tread))
 const drop=(deck-target)/(steps+1)
 if(drop<.025||drop>.185)throw Error('Deck slope '+id+' '+drop)
 const probes=[]
 for(let i=0;i<steps;i++){
    const level=deck-(i+1)*drop,[a,b]=local(0,(i+.5)*tread),top=level-.022
    const w=side?tread:1.466,d=side?1.466:tread
    // 6009 sits above a coarser distant grade. Extend only the buried
    // ends without moving any contact, tread or handrail top.
    if(id===6009&&i===steps-1)box(a,level-drop*.5-.676,b,w,drop+1.348,d,edge)
    else box(a,level-drop*.5-.031,b,w,drop+.058,d,edge)
    box(a,top,b,w+.02,.044,d+.02,wood())
    pad(a,b,w,d,level)
 }
 for(let i=-1;i<=steps;i++){
    const [a,b]=local(0,(i+.5)*tread)
    probes.push([...world(a,b),i===steps?ground(a,b):deck-(i+1)*drop])
 }
 for(const s of [-1,1]){
    const A=local(s*.684,0),B=local(s*.684,steps*tread)
    const y=ground(...B)
    const point=([a,b],h)=>[a,h,b]
    if(id===6009)deckBeam6009(m,A,B,deck,target,drop)
    else m.rod(point(A,deck-.141),point(B,target-.137),.105,.104,'#75573c',4)
    if(steps<3)continue
    m.rod(point(A,deck+.91),point(B,target+.904),.066,.066,light,5)
    m.rod(point(A,deck+.149),point(B,target+.141),.044,.044,light,5)
    if(id===6009)box(B[0],(target+.98+y-1.35)/2,B[1],.114,target+.98-y+1.35,.114,light)
    else box(B[0],(target+.98+y-.128)/2,B[1],.114,target+.98-y+.128,.114,light)
    for(let j=1;j<2*steps;j++){
      const [a,b]=local(s*.684,j*tread/2)
      if(id===6009){
        // Meet both rail centrelines. The run descends to the lawn, one
        // rise farther than the final tread. Each rail has its own pitch.
        const f=j/(2*steps)
        const low=deck+.149+f*(target+.141-deck-.149)
        const high=deck+.91+f*(target+.904-deck-.91)
        box(a,(low+high)/2,b,.039,high-low,.039,iron)
      }else box(a,deck+.51-j*drop*.5,b,.039,.749,.039,id%3===0?iron:light)
    }
    guard((A[0]+B[0])/2,(A[1]+B[1])/2,Math.abs(B[0]-A[0])+.108,Math.abs(B[1]-A[1])+.108)
 }
 // Keep unoccupied space between the stair head and the doors.
 const sign=side||((anchor[0]-c)>0?1:-1)
 const corner=sign<0?r-.61:l+.61
 const pot=(x,z,H)=>{
    m.rod([x,deck,z],[x,deck+.355,z],.121,.207,'#ad623e',11)
    m.rod([x,deck+.288,z],[x,deck+.371,z],.223,.226,'#ca8053',11)
    m.rod([x,deck+.365,z],[x,deck+.39,z],.193,.194,'#473727',11)
    const flowers=['#c78236','#bb5742','#a84231','#e4bb56']
    for(let k=0;k<19;k++){
        const a=k*2.4,d=.217*Math.sqrt(k/19),u=x+Math.cos(a)*d,v=z+Math.sin(a)*d
        const h=deck+.374+H*(.96-d*2)+rng()*.057
        m.rod([x,deck+.36,z],[u,h,v],.016,.012,'#55602a',4)
        m.ball(u,h-.073,v,.078,.065,.071,k%2?'#5e6b3b':'#374c26',false,rng)
        m.ball(u,h,v,.072,.066,.072,flowers[(id+k%2)%4],false,rng)
    }
    guard(x,z,.19,.19)
 }
 if(id!==7741){
    pot(corner,back+.439,.314)
    if(span>4.4)pot(corner+sign*.556,back+.48,.42)
 }
 if(id===6022||id===6023||id===6014||id===6015){
    const U=corner,V=t-.983
    const board=id===6022||id===6015?'#415959':'#8a4537'
    for(let k=-3;k<=3;k++){
       // Slatted outdoor chair, inclined back and rounded top.
       const h=1.007-.016*k*k,x=U+k*.078
       box(x,deck+.404,V,.066,.047,.596,board)
       m.rod([x,deck+.348,V+.265],[x,deck+h,V+.46],.044,.044,board,4)
    }
    for(const q of [-1,1]){
       const x=U+.307*q
       box(x,deck+.591,V+.011,.128,.055,.737,board)
       for(const dz of [-.202,.22])box(x,deck+.283,V+dz,.08,.574,.074,board)
    }
    guard(U,V,.34,.352)
 }
 stamp([[l,back],[r,back],[r,t],[l,t],[l,back]].map(q=>world(...q)),.614,219,121,115,.971)
 info.stairs.push({id,steps,drop,probes})
}
