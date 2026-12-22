// Original late-model American streetscape. Wheelbase, overhang, track,
// glass rake and pillar positions differ across the six silhouettes.
// Half-width, half-length, roof, belt, tire radius, axle centers,
// windshield base, front/back of roof, rear glass base, cabin narrowing.
import {Surface,add,mix,side,end,up,arc,circle} from './car-mesh.mjs'
export const styles=[
 ['sedan', .913,2.333,1.472,.949,.329,-1.427,1.348,-1.247,-.448,.593,1.517,.238],
 ['estate',.921,2.322,1.522,.967,.341,-1.423,1.379,-1.262,-.468,1.47,1.987,.21],
 ['hatch', .875,2.015,1.458,.928,.319,-1.279,1.217,-1.198,-.487,1.021,1.721,.231],
 ['truck', .981,2.515,1.814,1.132,.398,-1.572,1.555,-1.229,-.647,.628,.849,.177],
 ['tourer',.943,2.39,1.404,.928,.347,-1.477,1.377,-1.299,-.451,.485,1.686,.263],
 ['suv',   .961,2.338,1.721,1.067,.382,-1.473,1.401,-1.214,-.572,1.314,1.963,.191]
]
// RGB, metallic response, ambient occlusion, smoothness. Entry zero is
// replaced per livery. The last two swatches are lit by traffic only.
export const swatches=[
 ['bcbcbc',.42,1,.865],['17191b',.01,.64,.39],['242729',.06,.81,.41],
 ['b9b6aa',.85,.97,.78],['71767a',.68,.96,.65],['0d0f12',.05,.58,.31],
 ['363638',.17,.8,.47],['414040',0,.73,.26],['252627',0,.78,.29],
 ['aaa9a5',.82,.96,.72],['474a50',.54,.94,.68],['252a2c',.5,.78,.7],
 ['630916',.31,.91,.79],['ce1721',.37,.96,.83],['fe972f',.46,.99,.76],
 ['e6e9de',.54,1,.79],['dae2e2',.01,.97,.54],['883638',.11,.98,.53],
 ['a17946',.66,.99,.66],['e4d7b3',.19,.94,.58],['394350',.62,.84,.88],
 ['090b0d',0,.48,.19],['dae7e9',.41,1,.87],['f52816',.14,1,.78]
]
export const paints=['ede9de','1d3c3d','365a80','98968f','171c22','76272a','b1b3b2','2a3446','51565c','eee9de','773636','353c44']
const body=0,seal=1,plastic=2,chrome=3,steel=4,black=5,liner=6,seat=7,tire=8,rim=9,rotor=10,
 blackChrome=11,tail=12,ruby=13,amber=14,lens=15,plate=16,ink=17,brass=18,ivory=19,mirror=20,cavity=21,lowbeam=22,brake=23
const pi=Math.PI,sin=Math.sin,cos=Math.cos,lerp=(a,b,t)=>a+(b-a)*t
const sat=x=>Math.max(0,Math.min(1,x))
const smooth=x=>sat(x)**2*(3-2*sat(x))
const rings=[-1,1]
function ribbon(m,line,n,size,mat,sides=6){m.tube(arc(n,line),size,mat,sides)}
export function makeCar(id,level){
 const [style,W,L,H,B,R,F,A,wind,roofA,roofB,rear,narrow]=styles[id]
 const truck=id===3,high=truck||id===5,sport=id===4||id===2,long=id===1||id===5
 const near=level===0,far=level===2
 const m=new Surface(),glass=new Surface(),wheel=new Surface()
 const finish=high||id===2?blackChrome:chrome
 const arch=R+.059,deck=high?.251:sport?.158:.187,axles=[F,A]
 const fw=high?.214:.205
 const round=high?.28:.384
 const zCap=L-round,tw=W-narrow,short=high?.123:.181
 const sill=z=>B-.056+.053*(z/L)+.022*(z/L)**2
 const belt=z=>sill(z)-short*smooth((wind-z)/(wind+L))-.045*smooth((z-rear)/(L-rear))
 const fender=z=>.038*Math.max(...axles.map(q=>Math.exp(-((z-q)**2)/.255)))
 const flank=z=>W-.042*(1-smooth(Math.abs(z)/1.39))-.024*(z/L)**4
 const taper=z=>.063*smooth(Math.max(wind-z,z-rear)/.89)
 const edge=z=>flank(z)-.091-taper(z)
 const panel=(s,z,t,y,dx=0)=>[s*(flank(z)+dx-.006+.008*sin(pi*t)),y,z]
 const outer=(s,z,low)=>{
   const y=belt(z),b=flank(z),f=fender(z),d=taper(z)
   const profile=[[b-.064,low],[b-.012,low+.048],[b-.018,lerp(low+.048,y-.068,.36)],
       [b-.004,lerp(low+.048,y-.068,.81)],[b,y-.071],[b-.012,y-.017+f*.64],
       [b-.046-d*.38,y+f],[edge(z),y]]
   return profile.map(([x,Y])=>[s*x,Y,z])
 }
 // Sweep the body around four true arch cutouts. Outer lips and inner
 // wheel wells are separate returns, so the tread stays visible at an angle.
 const segments=[]
 const flat=(start,stop,n)=>arc(n,t=>lerp(start,stop,t)).forEach(z=>segments.push([z,deck,false]))
 flat(-zCap,F-arch-.013,far?1:3)
 for(const axle of axles){
   const N=near?22:far?7:12
   for(let i=0;i<=N;i++){
     const q=pi*i/N
     segments.push([axle-arch*cos(q),R+arch*sin(q),true])
   }
   if(axle===F)flat(F+arch+.013,A-arch-.013,far?3:10)
 }
 flat(A+arch+.013,zCap,far?1:3)
 for(const s of rings){
    let prev
    for(const [z,y] of segments){
       const Q=outer(s,z,y)
       if(prev)for(let j=0;j<7;j++){
          m.patch(prev[j],Q[j],Q[j+1],prev[j+1],j===0&&high?plastic:body,[s,j>4?.72:0,0])
       }
       prev=Q
    }
    for(const axle of axles){
      const archAt=t=>[s*flank(axle-arch*cos(t)),R+arch*sin(t),axle-arch*cos(t)]
      const rail=[[s*flank(axle-arch),deck,axle-arch],...arc(near?22:far?7:12,t=>archAt(pi*t)),[s*flank(axle+arch),deck,axle+arch]]
      for(let i=1;i<rail.length;i++){
         let p=rail[i-1],q=rail[i]
         m.patch(p,q,add(q,side,-s*.315),add(p,side,-s*.315),cavity)
         m.patch(add(p,side,-s*.312),add(q,side,-s*.312),[s*(W-.35),deck,q[2]],[s*(W-.35),deck,p[2]],black,[s,0,0])
      }
      if(!far){
         m.tube(rail,high?.035:.016,high?plastic:body,6)
         m.tube(rail.map(p=>add(p,side,-s*.038)),.019,seal,5)
      }
    }
    const run=A-F-2*arch-.023
    m.box(s*(W-.062),deck+.049,(F+A)*.5,.116,.103,run,high?plastic:body)
    if(!far){
       m.box(s*(W-.011),deck+.058,(F+A)*.5,.025,.012,run-.015,high?steel:plastic)
       if(truck)m.box(s*(W+.02),deck-.019,(F+A)*.5,.156,.064,run-.14,plastic)
       // Pressed character line and recessed panel seams.
       ribbon(m,t=>{
         const z=lerp(F+.1,A+.21,t)
         return [s*(flank(z)-.003),belt(z)-.067,z]
       },16,.006,body)
       for(const [at,base] of [[wind+.12,F+arch+.141],[truck?.337:.112,truck?.363:.036],[truck?rear+.033:A-.096,truck?rear+.034:A-arch-.043]]){
         ribbon(m,t=>{
           const z=lerp(base,at,t**1.9),y=lerp(deck+.118,belt(z)-.023,t)
           return panel(s,z,t,y,.004-.011*(1-t)**2)
         },12,.0058,seal,4)
       }
       for(const z of [truck?.136:-.119,...truck?[]:[Math.min(1.03,A-.467)]]){
         m.oval(s*(flank(z)-.004),belt(z)-.113,z,.013,.044,.108,liner,10,4)
         m.oval(s*(flank(z)+.014),belt(z)-.107,z,.023,.025,.106,finish===chrome?chrome:body,10,4)
         m.box(s*(flank(z)+.021),belt(z)-.109,z+.066,.032,.028,.016,seal)
       }
    }
 }
 m.box(0,deck+.022,0,W*1.42,.087,L*1.817,cavity)
 // Arc the bumper in plan, then match its vertical section to the
 // fender at the seam. The plate and lamps use this same surface.
 const cap=(s,t)=>{
   const k=Math.abs(t),q=sat((k-.66)/.34)*pi*.5
   const ends=s<0?.177:.158
   return [Math.sign(t)*(k<=.66?k:(.66+.34*sin(q)))*(flank(s*zCap)-.014),s*(L-round*(1-cos(q))-ends*k*k*(1-smooth((k-.56)/.44)))]
 }
 const nose=(s,t,y,d=0)=>{
   const [x,z]=cap(s,t)
   return [x+d*t,y,z+s*d*(1-Math.abs(t)**5)]
 }
 for(const s of rings){
    const q=outer(1,s*zCap,deck)
    const profile=(t,j)=>{
      const [x,z]=cap(s,t),k=Math.abs(t),h=q[j][1],w=q[j][0]
      const off=[-.041,.003,.014,.006,.001,-.014,-.028,-.04][j]
      const face=1-smooth((k-.62)/.38)
      return [x*w/(flank(s*zCap)-.014),h+(j>3?-.036+.03*k*k:0)*face,z+s*off*face]
    }
    const n=near?32:far?10:20
    for(let j=0;j<7;j++)m.mesh(n,1,(t,v)=>mix(profile(2*t-1,j),profile(2*t-1,j+1),v),
      t=>[Math.sign(t-.5)*smooth((Math.abs(t-.5)-.32)/.18),0,s],j===0?plastic:body)
    const cowl=s<0?wind:rear
    const endpoint=t=>[t*edge(cowl),sill(cowl)+.02*(1-t*t),cowl+s*.086*(1-t*t)]
    // Segmented hood and trunk, leaving a pickup bed open.
    if(!(truck&&s===1)){
      m.mesh(n,near?10:3,(u,v)=>{
         const t=u*2-1,k=Math.abs(t),p=mix(endpoint(t),profile(t,7),v)
         p[1]+=(.054+.026*Math.exp(-((k-.67)**2)*100))*sin(pi*v)*(1-k**4)
         p[0]+=t*lerp(0,.027,sin(pi*v))
         return p
      },up,body)
      if(!far)for(const side of rings){
         ribbon(m,t=>{const p=mix(endpoint(side),profile(side,7),t);p[0]+=side*.028*sin(pi*t);return p},14,.006,plastic)
      }
    }else{
      m.box(0,.678,1.591,1.68,.049,1.6,liner)
      for(let i=-9;i<=9;i++)m.box(i*.086,.71,1.6,.032,.022,1.448,plastic)
      for(const k of rings){
        m.box(k*.814,.866,1.522,.115,.398,1.361,plastic)
        m.box(k*.798,1.098,1.516,.213,.081,1.384,body)
        m.box(k*.806,1.143,1.516,.183,.015,1.359,liner)
        m.box(k*.705,.797,A,.323,.215,.846,liner)
      }
      m.box(0,.87,2.255,1.684,.385,.196,plastic);m.box(0,1.09,2.232,1.746,.12,.212,body)
      m.box(0,.873,.841,1.687,.422,.171,body)
    }
    // Connect the inner skin across the curved sill at each end.
    m.mesh(n,1,(t,v)=>mix(profile(2*t-1,0),[(2*t-1)*.694,deck-.024,s*(zCap-.02)],v),[0,-1,0],plastic)
    function band(left,right,y0,y1,d,c,j=10){
       m.mesh(j,1,(t,h)=>{
         const u=lerp(left,right,t)
         return nose(s,u,lerp(y0,y1,h)+.028*u*u,d)
       },t=>[lerp(left,right,t),0,s],c)
    }
    const h=q[7][1]-.043
    if(s<0){
      const ww=truck?.539:id===2?.447:id===5?.572:.5
      const top=h-.084,bot=top-(high?.316:.213)
      band(-ww,ww,bot-.023,top+.022,.021,finish)
      band(-ww+.019,ww-.019,bot,top,.033,black)
      const slats=truck?4:6
      if(!far)for(let i=1;i<slats;i++){
         let y=lerp(bot,top,i/slats)
         band(-ww+.024,ww-.024,y-.008,y+.008,.045,truck?chrome:steel)
      }
      band(-.491,.491,deck+.058,deck+.176,.024,cavity)
      if(!far)for(let j=0;j<3;j++)band(-.469,.469,deck+.067+j*.038,deck+.074+j*.038,.032,liner)
      m.oval(0,(top+bot)/2,-L-.058,.082,.046,.026,chrome,12,6)
      m.oval(0,(top+bot)/2,-L-.067,.072,.036,.022,blackChrome,12,5)
      if(!far)m.box(0,(top+bot)/2,-L-.091,.079,.014,.009,chrome)
    }else{
      band(-.728,.728,deck+.034,deck+.116,.018,plastic)
      band(-.461,.461,h-.21,h-.187,.032,chrome)
      if(!far){
        band(-.57,.57,h-.417,h-.409,.029,black)
        m.oval(0,h-.123,L+.038,.078,.041,.018,chrome)
        for(const t of rings){
           m.oval(t*.538,deck+.069,L-.022,.084,.054,.046,chrome)
           m.oval(t*.538,deck+.069,L+.001,.071,.044,.039,cavity)
        }
      }
    }
    for(const k of rings){
       const y=h-(s<0?.187:.148),w=s<0&&high?.565:s<0?.496:.449
       const lamp=(l,r,lo,hi,o,c)=>band(k*l,k*r,y+lo,y+hi,o,c,near?13:6)
       lamp(w-.023,.963,-.086,.081,.03,seal)
       lamp(w,.951,-.069,.065,.041,s<0?steel:tail)
       if(s<0){
          if(!far)for(let start of [w+.091,w+.237]){
             const [x,Y,z]=nose(s,start*k,y+.022,.061)
             m.oval(x,Y,z,.056,.054,.025,chrome,12,6)
             m.oval(x,Y,z-.012,.041,.043,.024,mirror,10,5)
             m.oval(x,Y,z-.029,.027,.028,.014,lowbeam,9,4)
          }
          lamp(w,.901,-.059,-.038,.049,lowbeam)
          lamp(.878,.948,-.019,.049,.051,amber)
          band(k*.606,k*.838,deck+.086,deck+.168,.033,black)
          if(!far)band(k*.644,k*.779,deck+.114,deck+.135,.053,lens)
       }else{
          lamp(w+.019,.94,.008,.052,.054,brake)
          lamp(w+.037,.81,-.056,-.027,.052,ruby)
          lamp(w+.02,w+.193,-.019,-.003,.052,lens)
          if(!far)lamp(.858,.93,-.047,-.008,.055,ruby)
          band(k*.58,k*.72,deck+.138,deck+.167,.032,ruby)
       }
    }
    if(!far){
       const y=s===1?h-.312:deck+.127
       m.box(0,y,s*(L+.036),.353,.188,.051,seal)
       m.box(0,y,s*(L+.066),.313,.156,.016,plate)
       m.box(0,y+.051,s*(L+.078),.212,.014,.008,ink)
       const glyphs=['101101111101101','101111111101101','111010010010010','111100110100111','110101110101101','111100111001111']
       for(let j=0;j<glyphs.length;j++)for(let i=0;i<15;i++)if(glyphs[j][i]==='1')
          m.box(s*((j-2.5)*.043+(i%3-1)*.011),y-.007-(Math.floor(i/3)-2)*.013,s*(L+.079),.01,.013,.006,ink)
       m.box(0,y-.056,s*(L+.078),.134,.008,.006,steel)
    }
 }
 // Bowed glass, shoulder reveals, curved roof rails and compound roof.
 const roof=(u,v)=>{
   const q=u*2-1,w=sin(pi*v)
   return [q*(tw+.034*w),H-.064*q*q-.075*(2*v-1)**2,lerp(roofA,roofB,v)+.089*(2*v-1)*(1-q*q)]
 }
 const base=(s,u)=>{
   const q=u*2-1,z=s===-1?wind:rear
   return [q*edge(z),sill(z)+.02*(1-q*q),z+s*.086*(1-q*q)]
 }
 const sideGlass=(s,t,v)=>{
    const z=lerp(wind,rear,t),a=[s*edge(z),sill(z),z],b=roof((s+1)/2,t)
    const p=mix(a,b,v);p[0]+=s*.029*sin(pi*v)
    p[2]+=(2*t-1)*sin(pi*v)*(truck?.018:.061)
    return p
 }
 const endGlass=(s,t,v)=>{
    const k=2*t-1,q=sideGlass(1,(s+1)/2,v)
    const p=mix(base(s,t),roof(t,(s+1)/2),v)
    p[0]=q[0]*k
    p[2]+=s*sin(pi*v)*((truck?.018:.061)+.096*(1-k*k))
    p[1]+=.028*(1-k*k)*sin(pi*v)
    return p
 }
 const n=near?16:far?5:9,vCount=near?8:far?3:5
 m.mesh(n,vCount,roof,up,body)
 for(const s of rings){
    const sideAt=(t,v)=>sideGlass(s,t,v),glassAt=(t,v)=>endGlass(s,t,v)
    glass.mesh(n,vCount,sideAt,[s,0,0],0)
    glass.mesh(n,vCount,glassAt,[0,.36,s],0)
    ribbon(m,t=>glassAt(t,0),n,.032,seal)
    ribbon(m,t=>glassAt(t,1),n,.029,body)
    ribbon(m,t=>sideAt(t,.02),n,.034,finish)
    ribbon(m,t=>sideAt(t,.94),n,.052,seal)
    ribbon(m,t=>sideAt(t,1),n,.055,body)
    ribbon(m,t=>sideAt(0,t),vCount,.048,body)
    ribbon(m,t=>sideAt(1,t),vCount,truck?.054:long?.099:.079,body)
    const pillar=truck?.647:sport?.516:.485
    ribbon(m,t=>sideAt(pillar,t),vCount,.047,seal)
    if(long||id===2)ribbon(m,t=>sideAt(.781,t),vCount,.037,seal)
    if(!far){
       const start=long?.932:truck?.933:.883
       m.mesh(6,5,(u,v)=>{
          const t=lerp(lerp(start+.076,start,v),1,u)
          const p=sideAt(t,v)
          p[0]+=.013*s
          return p
       },[s,0,0],body)
       ribbon(m,t=>add(sideAt(t,.074),side,s*.009),n,.008,chrome)
       ribbon(m,t=>add(sideAt(pillar-.026,t),side,s*.047),vCount,.005,steel)
       ribbon(m,t=>add(sideAt(pillar+.029,t),side,s*.047),vCount,.005,steel)
       if(s<0)for(const u of [.08,.491])ribbon(m,t=>add(glassAt(u+t*.372,.071+.018*sin(pi*t)),up,.012),12,.008,liner)
       if(s===1)ribbon(m,t=>add(glassAt(.423+t*.154,.91),end,.021),5,.015,brake)
       if(long){
         for(const v of [.167,.86])m.box(...add(roof(.5+s*.406,v),up,.049),.062,.103,.158,plastic)
         ribbon(m,t=>add(roof(.5+s*.406,.122+.802*t),up,.075),12,.032,steel)
       }
       const z=wind+.361
       m.tube([[s*(W-.122),B+.038,z],[s*.984*W,B+.082,z],[s*(W+.075),B+.109,z]],.035,seal)
       m.oval(s*(W+.051),B+.144,z,.122,.076,.099,body,14,6)
       m.oval(s*(W+.053),B+.144,z+.064,.115,.073,.046,seal,14,6)
       m.oval(s*(W+.053),B+.146,z+.078,.103,.063,.042,mirror,14,6)
       m.box(s*(W+.076),B+.132,z-.081,.137,.014,.019,lens)
    }
    if(!truck||s<0){
       // Fill the shoulder between the longitudinal hood seam and upper rail.
       m.mesh(n,1,(t,v)=>{
         const z=lerp(s<0?wind:rear,s*zCap,t)
         const p=mix(base(s,1),outer(1,s*zCap,deck)[7],t)
         p[0]+=.027*sin(pi*t)
         return mix([edge(z),belt(z),z],p,v)
       },up,body)
       m.mesh(n,1,(t,v)=>{
         const z=lerp(s<0?wind:rear,s*zCap,t)
         const p=mix(base(s,0),outer(-1,s*zCap,deck)[7],t)
         p[0]-=.027*sin(pi*t)
         return mix([-edge(z),belt(z),z],p,v)
       },up,body)
    }
 }
 // Lower cabin, parcel shelf and dashboard, upholstered backrests and
 // head restraints. These remain visible through the actual glass mesh.
 m.box(0,.632,(rear+wind)/2,(W-.177)*2,.34,rear-wind,liner)
 m.box(0,B-.156,wind+.188,W*1.62,.223,.494,plastic)
 m.box(0,B-.123,rear-.184,W*1.56,.172,.448,seat)
 if(!far){
   for(const s of rings){
     for(const z of [truck?-.031:.034,truck?.432:.832]){
        m.oval(s*.392,B+.004,z,.281,.284,.129,seat,near?12:7,6)
        m.oval(s*.392,B+.296,z+.022,.162,.124,.083,liner,near?10:7,6)
        for(let a of [-1,1])m.tube([[s*.392+.084*a,B+.148,z],[s*.392+.084*a,B+.29,z+.026]],.012,steel,5)
     }
     const w=wind+.55
     m.oval(s*.361,B-.042,wind+.269,.226,.094,.206,plastic,12,5)
     if(s<0){
       m.tube(circle(18,t=>[-.369+.165*cos(t),B+.01+.136*sin(t),w-.068*sin(t)]),.021,seal,5)
       m.box(-.369,B+.01,w,.231,.071,.064,liner)
     }
     if(long||id===2)m.box(0,H-.134,roofB+.052,tw*2.013,.058,.194,body)
   }
   m.box(0,H-.217,roofA-.121,.23,.076,.04,seal)
 }
 // Wheel in its own frame. The outside face is +X. The left wheel uses
 // a half turn so both sides see the outward tread and machined lip.
 const N=near?32:far?12:18
 const ring=(x,r,a)=>[x,cos(a)*r,sin(a)*r]
 const edgeOuter=fw*.5
 const lathe=(xa,ra,xb,rb,c)=>{
   const tip=Math.abs(xb-xa)<.0001
   wheel.mesh(N,1,(u,v)=>ring(lerp(xa,xb,v),lerp(ra,rb,v),u*2*pi),
     u=>tip?[ra>rb?1:-1,0,0]:[Math.sign(ra-rb)*.37,cos(u*2*pi),sin(u*2*pi)],c)
 }
 const lip=R*(high?.653:.709)
 lathe(-edgeOuter,.002,-edgeOuter,R*.896,black)
 lathe(-edgeOuter,R*.896,-edgeOuter+.033,R,tire)
 lathe(-edgeOuter+.033,R,edgeOuter-.025,R,tire)
 lathe(edgeOuter-.025,R,edgeOuter+.002,R*.941,tire)
 lathe(edgeOuter+.002,R*.941,edgeOuter+.009,R*.853,tire)
 lathe(edgeOuter+.009,R*.853,edgeOuter+.003,lip+.009,tire)
 lathe(edgeOuter+.003,lip+.009,edgeOuter+.003,lip,seal)
 lathe(edgeOuter+.004,lip,edgeOuter+.004,lip-.018,rim)
 lathe(edgeOuter+.003,lip-.018,edgeOuter-.046,lip-.045,black)
 lathe(edgeOuter-.047,lip-.043,edgeOuter-.047,.006,rotor)
 if(near){
    for(let j=-1;j<=1;j++)lathe(j*.042-.004,R+.0005,j*.042+.004,R+.0005,seal)
    lathe(edgeOuter+.009,R*.903,edgeOuter+.009,R*.893,plastic)
    lathe(edgeOuter-.034,lip-.057,edgeOuter-.034,.041,steel)
    wheel.box(edgeOuter-.031,.015,.113,.039,.132,.048,brass)
 }
 if(!far){
    const spokes=[5,8,6,6,5,5][id],split=id===4||id===0||id===5
    for(let j=0;j<spokes;j++){
      const a=j*2*pi/spokes
      for(const sign of (split?[-1,1]:[1])){
        const mx=split?sign*.14:.027
        const P=(r,b)=>ring(edgeOuter+.014-r*.046,r,a+b)
        const p=[P(.038,-.416),P(lip-.013,mx-.071),P(lip-.013,mx+.071),P(.038,.416)]
        wheel.patch(...p,id===4?steel:rim,side)
        if(near)for(const k of [0,2])wheel.patch(p[k],p[k+1],add(p[k+1],side,-.033),add(p[k],side,-.033),rotor)
      }
      if(near)wheel.oval(...ring(edgeOuter+.012,.043,a),.011,.009,.009,chrome,6,3)
    }
 }
 lathe(edgeOuter+.01,.062,edgeOuter+.011,.002,rotor)
 lathe(edgeOuter+.014,.031,edgeOuter+.014,.002,chrome)
 return {m,glass,wheel,spec:[W,L,R,W-.5*fw-.023,F,A]}
}
