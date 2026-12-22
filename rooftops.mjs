// Original, world-scale detailing. Locations and bounds of the raised forms
// are laser clusters. What each contains is an architectural interpretation.
import survey from '../src/market-roofs.json' with {type:'json'}
import * as T from 'three'
const surfaces=new Map(survey.sites.map(r=>[[r.x,r.z].join(),r]))
const dark='#47494b',seam='#716f68',metal='#bdbbb2',grille='#363a3d'

function equipment(m,y,a,[x,z,W,D,h]){
 const w=Math.max(W,D),d=Math.min(W,D)
 m.frame(x,y,z,a+(W<D?Math.PI*.5:0))
 // Folded flashing, mounting rail and the dark line in the gap.
 m.box(0,.032,0,w+.19,.071,d+.19,seam)
 m.box(0,.098,0,w*.91,.094,d*.91,dark)
 if(w<1.03&&h>.72){
   if(h>1.17){
     m.box(0,h*.48,0,w*.83,h*.92,d*.86,'#925446')
     m.box(0,h-.151,0,w,.124,d,metal)
     m.rod([0,h-.09,0],[0,h,0],d*.26,d*.26,'#845542',8)
   }else{
     m.rod([0,.124,0],[0,h-.211,0],d*.339,d*.39,metal,10)
     m.rod([0,h-.235,0],[0,h-.105,0],d*.472,d*.49,grille,10)
     m.rod([0,h-.122,0],[0,h,0],d*.52,d*.386,'#c5c7bf',10)
   }
   return
 }
 m.box(0,(h+.113)/2,0,w,h-.158,d,'#979b97')
 m.box(0,h-.043,0,w+.036,.086,d+.036,metal)
 if(h<.665&&w>2*d){
   for(let i=0;i<Math.floor(w/.75);i++)m.box((i+.5)*.75-w/2,h*.705,0,.039,h*.62,d+.028,seam)
   return
 }
 for(const sign of [-1,1]){
   m.box(w*.107,h*.529,sign*d*.5,w*.696,h*.517,.017,grille)
   for(let k=0;k<4;k++)m.box(w*.107,h*(.326+k*.121),sign*(d*.5+.013),w*.696,h*.029,.022,'#757a75')
 }
 const n=Math.min(3,Math.max(1,Math.floor(w/d))),r=.349*Math.min(d,w/n)
 for(let k=0;k<n;k++){
   const X=w*((k+.5)/n-.5)
   m.rod([X,h-.02,0],[X,h+.022,0],r,r,grille,12)
   m.rod([X,h+.022,0],[X,h+.046,0],r*.27,r*.27,seam,7)
   for(let j=-1;j<2;j++)m.box(X+j*r*.47,h+.044,0,.027,.034,r*(j?1.76:2),metal)
 }
}
function solar(m,t){
 // Counted banks on the cinema block in the 2025 aerial. Row pitch
 // and rack construction are inferred. The old laser survey predates these.
 for(const [x,z,n,rows]of [[-456.04,1643.47,5,3],[-449.15,1642.46,6,4],[-452.59,1650.71,5,2],
  [-472.36,1643.38,3,1],[-468.67,1648.58,10,4],[-470.67,1655.69,6,3]]){
   for(let i=0;i<rows;i++){
     m.frame(x,t,z+(i-(rows-1)*.5)*2.03)
     m.box(0,.169,-.609,n*1.033,.316,.084,seam)
     m.box(0,.081,.6,n*1.033,.14,.098,dark)
     for(let k=0;k<n;k++){
       const X=(k-(n-1)*.5)*1.035
       const cell=(w,d,c,rise)=>{
         const pt=(s,v)=>[X+s*w/2,.265-.154*v+rise,v]
         m.quad(pt(-1,-d),pt(-1,d),pt(1,d),pt(1,-d),c)
       }
       cell(1.028,.828,metal,0);cell(.95,.783,(i+k)%3?'#25384a':'#324852',.014)
     }
   }
 }
}
// Additional pitched masses sit above the low roof. In the orthophoto
// they have distinct shadow breaks and the lidar section has a ridge.
function hip(m,x,z,angle,floor,eave,peak,w,d,ridge,cap){
 m.frame(x,floor,z,angle)
 const l=eave-floor,h=peak-floor
 m.box(0,l/2,0,w,l,d,'#8d735f')
 if(l>.6){
   for(let i=-1;i<=1;i++)for(let s of [-1,1]){
     m.box(i*w*.283,l*.5,s*d*.5,1.09,1.55,.105,'#c1b9a8')
     m.box(i*w*.283,l*.5,s*d*.5,.964,1.403,.141,'#404147')
     m.box(i*w*.283,l*.5,s*d*.5,1.033,.054,.167,'#d0c8b2')
   }
 }
 const a=w*.5+.067,b=d*.5+.067
 const A=[-a,l,-b],B=[-a,l,b],C=[a,l,b],D=[a,l,-b]
 const E=[-ridge*.5,h,0],F=[ridge*.5,h,0]
 m.tri(A,B,E,cap);m.quad(B,C,F,E,cap)
 m.tri(C,D,F,cap);m.quad(D,A,E,F,cap)
 m.rod(E,F,.095,.095,'#68675f',6)
 for(const [i,j]of [[A,E],[B,E],[C,F],[D,F]])m.rod(i,j,.049,.049,'#716d63',6)
}
export function rooftop(m,key,plan,level,y){
 const site=surfaces.get(key)
 if(!site)throw Error('missing downtown roof '+key)
 const {yaw,x,z}=site,{tone,features}=site.planes[level]
 const c=Math.cos(yaw),s=Math.sin(yaw)
 const tag={chalk:-23,zinc:-24,slate:-25}[tone]
 for(const tri of T.ShapeUtils.triangulateShape(plan,[])){
   for(const i of tri.reverse()){
     const p=plan[i],u=p.x-x,v=p.y-z
     m.pos.push(p.x,y,p.y)
     m.col.push(tag,(u*c+v*s)/9.75,(v*c-u*s)/9.75)
   }
 }
 if(x===-361.6)return // the gable projects above this attic floor
 // Parapet returns and caps sit inside the original footprint. Shared
 // terrace edges never get two coplanar end faces.
 const ccw=T.ShapeUtils.area(plan)>0
 for(let i=0;i<plan.length;i++){
   const a=plan[i],b=plan[(i+1)%plan.length],w=a.distanceTo(b)
   if(w<.079)continue
   const angle=Math.atan2(b.y-a.y,b.x-a.x)+(ccw?0:Math.PI)
   const H=(level?.168:.23)+(tone==='slate'?.086:0)
   m.frame((a.x+b.x)/2,y,(a.y+b.y)/2,angle)
   m.box(0,H/2,.135,w,H,.222,tone==='chalk'?'#9e9a90':'#635e59')
   m.box(0,H+.033,.136,w+.022,.068,.278,tone==='slate'?'#a8a79c':'#d4cec1')
 }
 for(const f of features)equipment(m,y,yaw,f)
 if(level===0&&x===-459.5){
   solar(m,y)
   hip(m,-456.84,1611.47,1.55,y,12.34,15.49,32.52,13.18,22.61,'#929495')
   m.frame(-456.31,15.32,1615.4,.024)
   m.box(0,.59,0,.794,1.67,.825,'#876355')
   m.box(0,1.417,0,.93,.156,.985,'#bfb8ad')
 }
 if(x===-436.5)hip(m,-436.21,1431.57,-.057,y,6.49,9.15,14.02,10.39,7.31,'#00ffff')
}
