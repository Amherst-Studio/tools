// Only site 63. A low stratum within the existing mulch and the surviving
// PWALK 2047 verge. The leaf varieties and fall colours are interpretations.
// Higher canopy would contradict the low 2015 laser returns in both strips.
import {world,record} from './house.mjs'
import {height} from '../../graded-height.mjs'
import {random} from '../../../src/geo.js'
export function ridgeBorder(m){
 if(record.townStructure!==4623)throw Error('Unexpected bed footprint')
 const rnd=random(46232047),tau=Math.PI*2
 const low=['#45492c','#4a5025','#45532c','#535932','#636735']
 const fern=['#536233','#6d7b39','#5a7343','#818249','#a38547']
 const russet=['#70522e','#8f6535','#856336','#a6652e','#b1914f']
 const dry=['#907047','#9d7a4d','#87612f','#ac692a','#675534']
 const pick=a=>a[Math.floor(rnd()*a.length)]
 function rosette(u,v,r,h,species){
  const [x,z]=world(u,v),Y=height(x,z)
  m.frame(x,Y,z)
  const turn=rnd()*tau
  for(let i=0;i<14;i++){
   const a=turn+i*2.4+.27*rnd(),c=Math.cos(a),s=Math.sin(a),t=i/14
   const reach=r*(.98-.68*t)*(.8+.25*rnd())
   const w=(.16+.1*rnd())*r,peak=h*(.43+.61*t)*(.8+.29*rnd())
   const end=peak*(.55+.35*t+.26*rnd()),lean=(rnd()-.5)*w
   const P=(run,rise,q=0)=>[reach*c*run-s*w*q,rise+lean*q,reach*s*run+c*w*q]
   const foot=P(0,-.029),spine=P(.49,peak),tip=P(1,end)
   const lit=pick(i<5?low:species),vein=pick(species)
   for(let side of [-1,1]){
    const outer=P(.38,peak*.76,side*.74),point=P(.72,.46*end+.45*peak,side*.58)
    let tri=(a,b,d,col)=>side<0?m.tri(a,b,d,col):m.tri(a,d,b,col)
    tri(foot,spine,outer,pick(low));tri(outer,spine,point,lit);tri(spine,tip,point,side>0?lit:vein)
   }
  }
 }
 // Survey returns at (-4.33,5.60) and (-4.14,4.97) are low and
 // ambiguous. Keep this short clump well back from the path and window.
 for(const p of [[-4.33,5.60,.308,.257,fern],[-4.75,5.48,.201,.207,fern],
   [-4.06,5.24,.215,.158,russet],[-3.68,5.39,.19,.129,fern]])rosette(...p)
 // Stagger a back row between the five existing front-edge hostas. Keep
 // the entry flare, the bay sill and the existing taller stems visible.
 for(const p of [[6.59,11.53,.279,.325,fern],[7.10,11.68,.267,.405,fern],
   [7.54,11.41,.25,.232,russet],[8.09,11.55,.321,.336,fern],
   [8.53,11.74,.242,.248,fern],[8.94,11.38,.203,.179,russet],
   [9.41,11.55,.312,.403,fern],[9.86,11.72,.293,.341,fern],
   [10.21,11.38,.20,.193,russet],[10.82,11.49,.282,.314,fern],
   [11.32,11.72,.311,.408,fern],[11.77,11.48,.229,.228,russet]])rosette(...p)
 // A little windfall on the bark. Bend the halves from a low central vein
 // and sample every vertex on the same piecewise-linear ground as the mulch.
 for(let i=0;i<73;i++){
  const u=6.4+5.42*rnd(),v=11.31+.55*rnd()
  const [x,z]=world(u,v),a=tau*rnd(),c=Math.cos(a),s=Math.sin(a),size=.05+.055*rnd()
  m.frame()
  const p=(t,j,d=0)=>{
    const X=x+size*(c*t-s*j),Z=z+size*(s*t+c*j)
    return [X,height(X,Z)+.027+d,Z]
  }
  const L=p(-.48,0,.006),H=p(.68,0,.003)
  m.tri(L,p(-.08,.35),H,pick(dry));m.tri(L,H,p(.05,-.28),pick(russet))
 }
 m.frame()
 return m
}
