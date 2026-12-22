// Conventional school bus, original exterior and cabin. One shared model,
// local +Z forward. The bright paint and curved roof read from the path.
import {createCanvas,GlobalFonts} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
const trim='#29272a',black='#191b21',amber='#eca02a',body='#f3ab2d',cap='#f3b544',ivory='#dadad2'
const rim='#a7a39a',steel='#666660',glass='#4e575a',red='#9c271d',tire='#262526',pi=Math.PI
function lettering(){
 GlobalFonts.registerFromPath('node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff','Field')
 const sign=createCanvas(1024,256),g=sign.getContext('2d')
 g.fillStyle=cap;g.fillRect(0,0,1024,256)
 g.fillStyle='#211f20';g.font='bold 141px Field';g.textAlign='center'
 g.fillText('S C H O O L   B U S',512,111,933)
 g.fillStyle=body;g.fillRect(0,134,1024,122)
 g.fillStyle='#211f20';g.font='bold 87px Field';g.fillText('AMHERST   •   PELHAM',512,223,950)
 writeFileSync('Unity/Assets/Resources/SchoolLettering.png',sign.toBuffer('image/png'))
}
function label(m,q,side=false){
 const low=side?.018:.487,high=side?.473:.996,uv=[[0,low],[1,low],[1,high],[0,high]]
 for(let i of [0,1,2,0,2,3]){m.pos.push(...q[i]);m.col.push(0,...uv[i])}
}
export function bus(layer,site,positions){
 const m=layer('District coachwork',9,642),pane=layer('District windows',6,642),sign=layer('District paint',7,642),shade=layer('Bus shade',8,345)
 lettering()
 for(let j of [0,1,2,4,5,6,8]){
  let x=256.12+3.59*j-(j===8?1.06:0),z=577.2-1.66*j+.14*Math.cos(j*3),a=.056+.021*Math.sin(j*7)
  const t=site(x,z,a)
  const back=t.y(0,-2.38),front=t.y(0,4.24)
  positions.push([x,back+(front-back)*2.38/6.62-.015,z,a,(front-back)/6.62,1-.013*(j%3)])
  t.block(0,0,2.52,11.36)
 }
 function box(...p){m.box(...p)}
 const bar=(p,q,r=.021,c=trim)=>m.rod(p,q,r,r,c,6)
 function window(...quad){
  for(let k of [0,1,2,0,2,3]){pane.pos.push(...quad[k]);pane.col.push(0,k===1||k===2?1:0,k>1?1:0)}
 }
 // Backing frame, running boards, cabin floor and dark inner liner.
 box(0,.591,.03,1.54,.39,10.86,black)
 box(0,1.152,-.79,2.42,.641,9.42,body)
 box(0,1.518,-.76,2.355,.106,9.24,trim)
 box(0,2.537,-.75,2.37,.124,9.36,trim)
 box(0,2.69,-.78,2.44,.336,9.45,cap)
 box(0,1.05,-5.492,2.436,.954,.079,amber)
 box(0,1.955,-5.435,2.37,.998,.057,trim)
 box(0,1.754,3.6,2.29,.194,.576,black)
 const ring=[[1.224,2.795],[1.198,2.933],[1.132,3.031],[1.024,3.112],[.836,3.163],[.47,3.201],[0,3.218]]
 for(let s of [-1,1]){
   const q=(i,d,off=0)=>[s*(ring[i][0]+off),ring[i][1]+off,d]
   for(let i=0;i<ring.length-1;i++){
     m.quad(q(i,-5.48),q(i,3.908),q(i+1,3.908),q(i+1,-5.48),cap)
     for(let z of [-5.48,3.908])m.tri(q(i,z),q(i+1,z),[0,2.792,z],body)
     for(let j=0;j<=10;j++){
       let z=-5.415+j*.918
       m.quad(q(i,z,.014),q(i,z+.042,.014),q(i+1,z+.042,.014),q(i+1,z,.014),amber)
     }
   }
   for(let y of [1.011,1.437,1.606,2.5])box(1.228*s,y,-.797,.051,.073,9.395,trim)
   for(let [mid,d] of [[-4.25,2.5],[.835,5.125]])box(1.149*s,.655,mid,.125,.438,d,amber)
   box(1.15*s,.772,-2.354,.13,.302,1.48,trim)
   box(s*1.189,1.988,-5.323,.128,1.066,.374,body)
   for(let i=0;i<11;i++){
     let z=-5.153+i*.722,z2=z+.722
     box(s*1.188,2.018,z,.114,.899,.081,body)
     box(s*1.192,2.021,z+.359,.107,.032,.674,steel)
     let vs=[[1.201*s,1.626,z2],[1.201*s,1.626,z],[1.201*s,2.493,z],[1.201*s,2.493,z2]]
     window(...(s>0?vs:vs.reverse()))
     box(s*.662,1.823,z+.19,.857,.656,.138,'#393e3b')
     box(s*.662,2.145,z+.19,.852,.103,.162,'#444a47')
     if(i%2===0)box(s*1.234,2.834,z+.121,.041,.072,.142,'#c46722')
   }
   box(s*1.201,2.026,2.801,.11,.976,.086,body)
   const step=s===-1?.455:1.613
   box(s*1.236,(2.532+step)/2,3.346,.042,2.532-step,1.045,trim)
   for(let z of [2.872,3.357]){
     window(...[[s*1.263,step+.047,z+.432],[s*1.263,step+.047,z],[s*1.263,2.469,z],[s*1.263,2.469,z+.432]].map((p,i,a)=>s>0?p:a[3-i]))
   }
   box(s*1.191,2.069,3.862,.118,.905,.135,amber)
   // Steel wheel with inset hub, lug circle and a separate wheel arch.
   for(let z of [-2.38,4.24]){
     const wheel=(a,b,r1,r2,c,n=24)=>m.rod([s*a,.508,z],[s*b,.508,z],r1,r2,c,n)
     wheel(.79,1.124,.512,.512,tire);wheel(1.124,1.204,.512,.451,black)
     wheel(1.204,1.216,.354,.341,steel);wheel(1.216,1.226,.316,.291,rim)
     wheel(1.226,1.238,.247,.232,trim);wheel(1.238,1.239,.232,.166,black);wheel(1.239,1.287,.166,.111,steel,12);wheel(1.287,1.298,.111,0,steel,12)
     for(let i=0;i<8;i++){
       const a=i*pi/4
       bar([s*1.231,.508+.19*Math.cos(a),z+.19*Math.sin(a)],[s*1.254,.508+.19*Math.cos(a),z+.19*Math.sin(a)],.023,rim)
     }
     for(let i=0;i<16;i++){
       const arch=(k,r,x)=>[s*x,.509+Math.sin(k*pi/16)*r,z+r*Math.cos(k*pi/16)]
       m.quad(arch(i,.55,1.237),arch(i+1,.55,1.237),arch(i+1,.646,1.24),arch(i,.646,1.24),trim)
       m.quad(arch(i,.65,1.243),arch(i+1,.65,1.243),arch(i+1,.65,.807),arch(i,.65,.807),amber)
     }
     box(s*1.06,.422,z-.656,.416,.49,.063,trim)
   }
   let sides=[[s*1.222,1.092,1.76],[s*1.222,1.092,-2.48],[s*1.222,1.374,-2.48],[s*1.222,1.374,1.76]]
   label(sign,s>0?sides:[sides[1],sides[0],sides[3],sides[2]],true)
   box(1.20*s,.576,.358,.052,.062,3.57,trim)
   // Tapered hood, inset front lights and curved mirror brackets.
   const hood=[[0,1.63],[.587,1.603],[.718,1.53],[.785,1.43],[.861,.734],[0,.734]]
   for(let i=0;i<hood.length-1;i++){
     const at=(k,z)=>[s*hood[k][0]*(1-.112*z),hood[k][1]-.173*z,3.837+1.653*z]
     m.quad(at(i,0),at(i+1,0),at(i+1,1),at(i,1),body)
     m.tri(at(i,1),at(i+1,1),[0,.586,5.49],amber)
   }
   box(s*.925,.948,5.155,.639,.473,.704,amber)
   box(s*.93,.946,5.51,.496,.246,.054,trim)
   box(s*.896,.945,5.545,.334,.172,.041,ivory)
   box(s*1.113,.947,5.552,.086,.176,.043,'#bf6324')
   bar([s*1.126,1.735,3.91],[s*1.494,1.904,4.126],.028)
   bar([s*1.151,2.46,3.875],[s*1.494,2.253,4.126],.031)
   box(s*1.506,2.075,4.128,.218,.547,.142,trim)
   box(s*1.506,2.078,4.046,.184,.492,.026,rim)
   bar([s*.999,1.172,5.254],[s*1.22,1.64,5.49],.024)
   m.ball(s*1.22,1.68,5.49,.121,.113,.083,trim,true)
   const wind=[[0,1.658,4.047],[1.111*s,1.658,4.047],[1.111*s,2.553,3.919],[0,2.553,3.919]]
   window(...(s>0?wind:wind.reverse()))
   bar([s*.177,1.675,4.07],[s*.867,1.776,4.06])
   bar([s*.337,1.636,4.06],[s*.637,1.742,4.071],.019)
   for(let z of [-5.517,3.934]){
    const b=z<0?-1:1
    box(s*.925,2.819,z,.547,.316,.083,trim)
    for(let u of [.797,1.041]){
      const lamp=[s*u,2.819,z+.045*b]
      const end=[s*u,2.819,z+.075*b]
      m.rod(lamp,end,.098,.088,u>1?red:'#df7128',14)
      m.rod(end,[s*u,2.819,z+.089*b],.088,0,u>1?'#b33825':'#ea8d2a',14)
    }
   }
   for(let v of [.891,1.168,1.374]){
     m.rod([s*.97,v,-5.535],[s*.97,v,-5.593],.087,.081,v<1?ivory:red,12)
     m.rod([s*.97,v,-5.593],[s*.97,v,-5.605],.081,0,v<1?ivory:'#a42b23',12)
   }
   box(s*.805,2.026,-5.485,.603,.669,.141,black)
   box(s*.445,1.555,-5.556,.051,1.965,.038,amber)
 }
 box(0,2.099,3.973,.077,.974,.146,trim)
 box(0,1.592,3.95,2.384,.146,.249,trim)
 box(0,2.014,-5.51,.76,.711,.129,black)
 box(0,1.275,-5.526,.833,.691,.101,amber)
 box(0,1.24,-5.586,.562,.376,.025,black)
 box(.266,1.553,-5.59,.173,.052,.051,black)
 for(let x of [-.94,.94])for(let i=0;i<2;i++)box(x,.765+i*.517,-5.553,.39,.029,.046,'#c97420')
 for(let x of [-.44,.44])box(x,.693,-5.686,.146,.072,.042,'#bb321f')
 box(0,.514,-5.583,2.506,.313,.175,trim)
 box(0,.501,5.572,2.492,.336,.204,trim)
 box(0,.502,5.692,.366,.171,.044,ivory)
 box(0,1.008,5.506,1.236,.661,.093,steel)
 box(0,1.008,5.563,1.158,.611,.032,black)
 for(let k=0;k<8;k++)box(0,.751+k*.074,5.597,1.139,.023,.031,rim)
 for(let s of [-1,1])box(s*.577,1.01,5.588,.034,.611,.049,ivory)
 for(let z of [-3.3,1.114])box(0,3.245,z,.662,.089,.716,ivory)
 for(let z of [3.958,-5.558]){
  const s=z>0?1:-1
  label(sign,[[-.654*s,2.678,z],[.654*s,2.678,z],[.654*s,2.979,z],[-.654*s,2.979,z]])
 }
 for(let p of [[-2.05,-6.96],[-2.05,6.96],[2.05,6.96],[2.05,6.96],[2.05,-6.96],[-2.05,-6.96]]){
  shade.pos.push(p[0],.069,p[1]);shade.col.push(0,p[0]/1.64,p[1]/6.47)
 }
}
