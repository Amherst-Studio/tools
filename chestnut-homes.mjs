// Detailed entry, sash and rain fittings for the native 16 x 11 m house kit.
// Fit in local facade coordinates, but keep the steps at actual human scale.
// These additions interpret the homes, they do not describe individual owners.
import {height} from './graded-height.mjs'
import {plane} from './site-tools.mjs'
import {random} from '../src/geo.js'
import {protectWalk} from './curb-margins.mjs'
const shade='#aca99c',iron='#353637',brass='#b3985a'
export function dressChestnut(m,instances,geo,north=false){
 for(const [id,x,y,z,a,sx,,sz]of instances){
    if(id<24||id>=38)continue
    if(!north&&(x< -276||x>515||z<630||z>912))continue
    if(north&&(x< -1177||x>601||z< -3224||z> -2190))continue
    const road=geo.nearest(x,z,0)
    if(north?!['Pine Street','Sand Hill Road','State Street','Puffer Circle'].includes(road?.name):road?.name!=='Chestnut Street')continue
    if(road.d>36||sx<.49||sx>1.85||sz<.51||sz>1.77)continue
    const toward=((road.x-x)*-Math.sin(a)+(road.z-z)*Math.cos(a))/road.d
    const rng=random(Math.round(x*31+z*511))
    const paint=['#dad6c1','#eeebe0','#d8d8cc','#e3dace'][id%4],shutter=['#424840','#314655','#504039','#663837'][id%4]
    const depth=5.5*sz,stories=id<31?1:2,eave=stories*2.72+.53
    m.frame(x,y,z,a)
    const box=(u,h,v,w,t,d,c)=>m.box(u,h,v+depth,w,t,d,c)
    const panel=(u,h,v,w,t,c)=>{
      const left=u-w/2,right=u+w/2,b=h-t/2,top=h+t/2
      m.quad([left,b,depth+v],[right,b,depth+v],[right,top,depth+v],[left,top,depth+v],c)
    }
    const tube=(u,v,Y,H,V,r,c)=>m.rod([u,Y,depth+v],[u,H,depth+V],r,r,c,8)
    // A narrow shadow below each sill and a pair of recessed double-hung
    // lights. The lower sash is darker than the sky reflected in the upper one.
    for(let story=0;story<stories;story++)for(let i=-2;i<=2;i++){
       if(!i&&!story)continue
       const u=3.2*i*sx,h=1.95+story*2.72
       const w=1.31*sx,c=.164*sz
       panel(u,h,c,w,1.42,'#343f42')
       panel(u,h+.358,c+.005,w-.047,.63,rng()<.5?'#627780':'#566b75')
       panel(u,h-.363,c+.005,w-.047,.64,rng()<.5?'#374345':'#404e4d')
       if(rng()>.24){
          const t=.15+rng()*.47
          panel(u,h+.69-t/2,c+.01,w-.04,t,rng()>.6?'#948b77':'#8b897d')
          panel(u,h+.685-t,c+.013,w,.025,'#555449')
       }
       panel(u,h,c+.022,w,.067,paint)
       panel(u,h,c+.021,.046,1.414,paint)
       if(id%3!==1){
          for(const k of [-1,1])panel(u,h+.36*k,c+.021,w,.026,paint)
       }
       box(u,h-.847,.088*sz,1.67*sx,.093,.259*sz,paint)
       panel(u,h-.92,.024,1.64*sx,.051,'#545045')
       for(const k of [-1,1]){
          const v=u+k*.947*sx
          panel(v,h,.092*sz,.347*sx,1.571,shutter)
          for(const level of [-.341,.341]){
             panel(v,h+level,.104*sz,.242*sx,.599,'#2e3535')
             for(let j=0;j<6;j++)panel(v,h+level-.24+j*.095,.112*sz,.24*sx,.054,shutter)
          }
       }
    }
    for(const k of [-1,1]){
       const u=k*(8*sx-.216)
       tube(u,.395*sz,eave-.15,eave-.48,.081,.057,shade)
       tube(u,.081,eave-.48,.19,.081,.054,paint)
       m.rod([u,.2,depth+.081],[u,.105,depth+.407],.051,.059,shade,8)
       for(const h of [.55,2.15])box(u,h,.09,.127,.046,.12,'#a39f91')
    }
    box(0,eave-.153,.421*sz,16.64*sx,.115,.14,shade)
    box(0,eave-.095,.443*sz,16.69*sx,.058,.145,paint)
    // Panelled door and a shaded lantern hanging below the portico.
    const w=1.16*sx
    panel(0,1.3,.193*sz,w,2.42,shutter)
    panel(0,1.959,.209*sz,.85*sx,.756,shade)
    panel(0,1.959,.215*sz,.75*sx,.661,'#5b6868')
    panel(0,1.959,.22*sz,.036,.67,paint)
    panel(0,1.959,.22*sz,.78*sx,.038,paint)
    for(const k of [-1,1]){
       panel(k*w*.214,.974,.203*sz,w*.344,.932,iron)
       panel(k*w*.214,.974,.213*sz,w*.287,.874,shutter)
    }
    m.ball(w*.4,1.18,depth+.244*sz,.055,.055,.062,brass,true)
    box(0,2.667,.85*sz,.046,.29,.046,iron)
    box(0,2.446,.85*sz,.159,.211,.159,'#d1bb8e')
    for(let k of [-1,1])box(0,2.446+k*.12,.85*sz,.211,.048,.211,iron)
    // Keep the front garden open for walking.
    if(toward<.86||road.d-depth-2.1*sz<7.4)continue
    const front=2.07*sz,at=(u,d)=>{let [X,,Z]=m.point(u,0,depth+d);return [X,Z]}
    const h=y+.321-height(...at(0,front+.67))
    if(h<.035||h>1.5)continue
    const steps=Math.ceil(h/.19),run=.31,down=h/steps
    const color=id%2?'#928c80':'#8c8578',rail=id%2?paint:'#444745'
    for(let i=0;i<steps;i++){
       const v=front+(i+.5)*run,top=.321-i*down
       box(0,top-.441,v,1.746,.82,.329,color)
       box(0,top-.035,v+.018,1.819,.073,.353,'#bbb5aa')
       for(let k of [-1,1])if(i===0||i===steps-1)box(k*.78,top+.391,v,.073,.806,.079,rail)
    }
    const end=front+steps*run
    for(const k of [-1,1]){
       m.rod([k*.78,1.13,depth+front-.101],[k*.78,1.13-(steps-1)*down,depth+end-.045],.043,.043,rail,8)
       const post=k*1.92*sx
       box(post,.515,1.81*sz,.32*sx,.417,.31*sz,shade)
       box(post,.73,1.81*sz,.36*sx,.081,.36*sz,paint)
       box(post,2.74,1.81*sz,.35*sx,.172,.35*sz,paint)
    }
    if(toward<.94)continue
    let len=0
    while(len<19){
       const q=at(0,end+len),r=geo.nearest(...q,0)
       if(r?.name!=='Chestnut Street'||r.d<6.18)break
       len+=.12
    }
    if(len<.45)continue
    // Brick and concrete garden paths, clipped at each terrain triangle.
    const width=1.13+rng()*.32,n=Math.ceil(len/1.38)
    for(let i=0;i<n;i++){
       const l=end+len*i/n,b=l+len/n
       const poly=[[-1,l],[-1,b],[1,b],[1,l]].map(([k,t])=>[...at(k*width*.5,t),.5*(k+1),.5*(i%2+(t-l)/(b-l))])
       plane(poly,pts=>{
          for(let k=2;k<pts.length;k++){
             const j=m.pos.length
             for(const [X,Z,u,v]of [pts[0],pts[k-1],pts[k]]){
               m.pos.push(X,height(X,Z)+.032,Z)
               m.col.push(id%5===2?-17:-6,u*.48,v)
             }
             protectWalk(m.pos,j)
          }
       })
    }
 }
 m.frame()
}
