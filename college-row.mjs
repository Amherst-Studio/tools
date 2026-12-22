// Amherst College. Horizontal axes point east and south. Roof datums in
// metres above 95 m NAVD88 from the USGS 2015 survey. Trim is interpreted.
import {height} from './graded-height.mjs'
import {random} from '../src/geo.js'
const pi=Math.PI,s=Math.sin,c=Math.cos
export const names=['Johnson Chapel','South College','North College','Williston Hall','Appleton Hall','Robert Frost Library','Octagon','James Hall','Stearns Hall','Charles Pratt Dormitory','Chapin Hall']
export function collegeRow(m,b,far=false){
 const first=m.pos.length
 const [X,Z,,,,,name]=b
 const rand=random(Math.round(X*8191+Z*931))
 const brick=far?'#904f40':'#ff00ff',slate=far?'#585660':'#00ffff',stone=far?'#897969':'#00ff00'
 const glass=far?'#3a4147':'#ffff00',trim='#eee6d3',white='#fff8ea',lintel='#cfbe9f',metal='#414040',dark='#252524',shadow='#43322d',chalk='#e0d8ca',granite='#968d80'
 let x=X,z=Z,a=0
 const box=(...args)=>m.box(...args)
 const bar=(p,q,r,col,n=6)=>m.rod(p,q,r,r,col,n)
 const coords=(u,v)=>[x+c(a)*u-s(a)*v,z+s(a)*u+c(a)*v]
 function face(u=0,v=0,r=0){const [xx,zz]=coords(u,v);m.frame(xx,0,zz,a+r)}
 function panel(x,y,z,w,h,color){
   const u=x-w/2,v=x+w/2,i=y-h/2,j=y+h/2
   m.quad([u,i,z],[v,i,z],[v,j,z],[u,j,z],color)
 }
 function ring(u,y,v,inner,r,col,begin=0,end=2*pi,N=28){
   const pt=(j,l)=>[u+l*c(j),y+l*s(j),v]
   for(let i=0;i<N;i++){
     const t=begin+(end-begin)*i/N,k=t+(end-begin)/N
     if(inner===0)m.tri([u,y,v],pt(t,r),pt(k,r),col)
     else m.quad(pt(t,inner),pt(t,r),pt(k,r),pt(k,inner),col)
   }
 }
 function sash(u,y,w,h,v=0,arch=false,col=trim,grids=2){
   if(far){panel(u,y,v+.06,w,h,glass);return}
   panel(u,y,v+.008,w+.25,h+.24,shadow)
   panel(u,y,v+.027,w+.12,h+.12,col)
   panel(u,y,v+.045,w,h,glass)
   const top=y+h/2,low=y-h/2
   if(rand()<.36)panel(u,top-h*.08,v+.052,w*.97,h*.16,rand()<.55?'#a19077':'#665e51')
   panel(u,y,v+.067,w,.065,col)
   for(let i=1;i<=grids;i++)panel(u+w*(i/(grids+1)-.5),y,v+.068,.035,h,col)
   if(grids>1)for(let i of [-1,1])panel(u,y+i*h*.25,v+.068,w,.032,col)
   box(u,low-.095,v+.072,w+.34,.13,.26,lintel)
   if(!arch){box(u,top+.115,v+.035,w+.28,.146,.14,lintel);return}
   ring(u,top,v+.027,0,w/2+.08,col,0,pi,14)
   ring(u,top,v+.045,0,w/2,glass,0,pi,14)
   ring(u,top,v+.073,w/2+.05,w/2+.24,lintel,0,pi,14)
   for(let i=1;i<6;i++)bar([u,top,v+.067],[u+c(i*pi/6)*w/2,top+s(i*pi/6)*w/2,v+.067],.019,col,4)
 }
 function portal(u,base,v,w,h,col='#233e38'){
   panel(u,base+h/2,v+.066,w+.52,h+.4,trim)
   panel(u,base+h/2,v+.081,w,h,col)
   if(far)return
   box(u,base+h+.21,v+.18,w+.8,.18,.48,white)
   for(const j of [-1,1]){
     box(u+j*(w*.5+.135),base+h*.5,v+.17,.195,h+.24,.22,trim)
     for(const k of [.16,.42,.72])box(u+w*j*.24,base+h*k,v+.103,w*.38,h*.2,.037,'#304741')
     box(u+j*.12,base+1,v+.16,.05,.31,.103,'#b59952')
   }
   panel(u,base+h*.5,v+.135,.027,h,dark)
 }
 function steps(u,v,w,level,run,n=9){
   if(far)return
   const end=m.point(u,level,v+run),bottom=height(end[0],end[2])-.045
   if(!(level>bottom&&(level-bottom)/n<=.19&&run/n>=.28))throw Error('Check entrance grade '+name)
   for(let i=0;i<n;i++){
     const top=level-(level-bottom)*i/n
     const first=m.pos.length
     box(u,top-1.3,v+run*(i+.5)/n,w,2.6,run/n+.003,i%2===0?'#b3aaa0':'#aea69a')
     // Subdivide wide treads below the seven-metre walking query cutoff.
     // Use the terrain team's walkable concrete surface for these tops.
     const pieces=Math.ceil(w/5.8)
     m.pos.splice(first,18);m.col.splice(first,18)
     for(let part=0;part<pieces;part++){
        let a=u+w*(part/pieces-.5),b=a+w/pieces,f=v+run*i/n,g=f+run/n
        m.quad([a,top,f],[a,top,g],[b,top,g],[b,top,f],chalk)
        for(let j=m.pos.length-18;j<m.pos.length;j+=3){
           m.col[j]=-6;m.col[j+1]=m.pos[j]/2.11;m.col[j+2]=m.pos[j+2]/2.11
        }
     }
     box(u,top-.06,v+run*(i+1)/n,w+.028,.059,.051,'#d1c8b8')
   }
   for(const j of [-1,1]){
     const xx=u+j*w*.336
     for(let f of [.025,.5,.97])bar([xx,level+f*(bottom-level)-.23,v+f*run],[xx,level+f*(bottom-level)+1,v+f*run],.044,metal)
     bar([xx,level+1,v],[xx,bottom+1,v+run],.057,metal)
   }
 }
 function bulk(w,d,ground,eave,color=brick){
   face()
   box(0,(ground+eave)*.5,0,w,eave-ground,d,color)
   box(0,ground-4.5,0,w+.15,9.02,d+.15,stone)
   box(0,ground+.03,0,w+.22,.17,d+.22,lintel)
   box(0,eave-.18,0,w+.31,.27,d+.31,shadow)
   box(0,eave+.001,0,w+.56,.2,d+.56,trim)
 }
 function roof(w,d,eave,ridge,hip=0,col=slate){
   // Local ridge runs north to south. Hip length zero gives a gable.
   face()
   const e=w*.5+.38,f=d*.5+.38,r=f-hip,L=[0,ridge,-r],R=[0,ridge,r]
   const P=[-e,eave,-f],Q=[e,eave,-f],S=[-e,eave,f],T=[e,eave,f]
   m.quad(P,S,R,L,col);m.quad(T,Q,L,R,col)
   m.tri(P,L,Q,hip?col:trim);m.tri(S,T,R,hip?col:trim)
   box(0,ridge,0,.19,.139,r*2+.12,metal)
   if(far)return
   for(let j of [-1,1]){
      bar([j*e,eave,f],R,.113,hip?metal:trim)
      bar([j*e,eave,-f],L,.113,hip?metal:trim)
      box(j*e,eave-.055,0,.136,.18,2*f,metal)
   }
 }
 function chimney(u,v,bottom,top,w=1.15,d=.67){
    box(u,(bottom+top)/2,v,w,top-bottom,d,brick)
    box(u,top-.19,v,w+.12,.19,d+.12,'#874937')
    box(u,top,v,w+.14,.105,d+.16,granite)
 }
 function colonnade(span,start,stop,v,r){
   for(const k of [-1,-1/3,1/3,1]){
     const U=k*span/2
     m.rod([U,start+.19,v],[U,stop-.3,v],r,r*.83,trim,far?8:16)
     box(U,start+.116,v,r*2.45,.23,r*2.45,trim)
     box(U,stop-.108,v,r*2.52,.25,r*2.52,trim)
     if(far)continue
     for(let [y,l,d]of [[start+.21,1.13,.143],[start+.36,1.06,.1],[stop-.54,.94,.098],[stop-.39,.98,.15],[stop-.26,1.14,.16]])
       m.rod([U,y-d/2,v],[U,y+d/2,v],l*r,l*r,white,16)
   }
 }
 function clock(v){
    const y=37.595
    ring(0,y,v,0,2.27,white);ring(0,y,v+.024,0,2.15,'#242825',0,pi*2,48)
    if(far)return
    const hand='#edda99'
    ring(0,y,v+.046,1.984,2.013,hand,0,pi*2,48)
    for(let j=0;j<60;j++){
      const a=pi*j/30
      const p=r=>[s(a)*r,y+c(a)*r,v+.058]
      bar(p(j%5===0?1.52:1.824),p(1.932),j%5===0?.048:.016,hand,4)
    }
    for(const [i,r,l]of [[-.96,1.16,.09],[.47,1.77,.055]]){
       m.rod([-.27*s(i),y-.27*c(i),v+.12],[r*s(i),y+r*c(i),v+.12],l,.032,hand,7)
    }
    ring(0,y,v+.21,0,.125,hand,0,pi*2,12)
 }
 function johnson(){
   // Local +Z is east. The clock sits at the old, western end.
   a=-pi/2-.018
   const base=12.77
   bulk(18.95,31.1,base-.29,24.97)
   roof(18.95,39.8,25.02,29.36)
   for(let k of [-1,1]){
     face(0,k*15.55,k<0?pi:0)
     box(0,base-.28,2.25,19.32,.54,4.73,granite)
     box(0,base-2.68,2.25,19.18,4.29,4.62,stone)
     colonnade(16.83,base,23.54,3.29,.669)
     box(0,24.23,2.01,19.56,1.41,4.97,trim)
     box(0,23.53,2.17,19.72,.23,5.02,white)
     box(0,24.98,2.1,19.94,.23,5.23,white)
     if(!far){
       for(const n of [-1,1]){
          bar([9.95*n,25.066,4.76],[0,29.49,4.76],.179,white,8)
          bar([9.42*n,25.05,4.705],[0,29.21,4.705],.062,lintel,5)
          for(let j=0;j<16;j++)box(n*(j+.5)*.59,24.721,4.61,.19,.19,.23,chalk)
       }
       panel(0,24.32,4.535,19.48,.088,'#d6cebd')
     }
     portal(0,base,0,2.49,4.04)
     for(let q of [-1,1]){
       box(q*8.65,18.86,.16,1.37,12.21,.51,trim)
       for(let j=0;j<3;j++)sash(q*5.48,base+1.77+3.79*j,1.16,2.13)
     }
     ring(0,base+5.66,.12,0,.71,trim)
     ring(0,base+5.66,.14,0,.554,glass)
     if(!far)for(let t=0;t<pi;t+=pi/4)bar([-.52*c(t),base+5.66-.52*s(t),.16],[.52*c(t),base+5.66+.52*s(t),.16],.027,white)
     steps(0,4.51,16.53,base, k>0?6.12:2.11,k>0?16:5)
     face(9.475*k,0,-k*pi/2)
     for(let i=-4;i<=4;i++){
       sash(i*3.43,14.57,1.32,2.29)
       sash(i*3.43,19.24,1.48,4.21,0,true)
     }
     face()
     for(let j of [-1,1])chimney(k*6.82,j*10.25,25.14,29.57,1.21,.92)
   }
   const towerZ=-10.44,towerX=-1.06
   face(towerX,towerZ)
   box(0,29.71,0,7.17,8.89,7.17,trim)
   box(0,37.285,0,6.2,6.87,6.2,white)
   for(const [y,w,h]of [[29.54,7.78,.26],[33.61,7.34,.33],[33.9,7.85,.38],[34.14,8.08,.17],[40.45,6.51,.4],[40.87,6.99,.31],[41.09,7.25,.23],[41.34,6.85,.22]]){
      box(0,y,0,w,h,w,trim)
   }
   for(let j=0;j<4;j++){
      face(towerX,towerZ,j*pi*.5)
      clock(3.118)
      panel(0,31.39,3.61,2.33,3.01,dark)
      if(far)continue
      for(let i=0;i<16;i++)box(0,30.02+.184*i,3.63,2.19,.059,.132,'#4c5050')
      for(let k of [-1,1]){
         box(k*1.19,31.42,3.65,.139,3.22,.18,white)
         box(k*2.826,37.14,3.13,.456,6.29,.172,trim)
         box(k*3.26,31.51,3.6,.473,4.1,.2,white)
      }
      box(0,41.64,3.22,6.5,.062,.09,white)
      box(0,42.06,3.22,6.57,.105,.105,trim)
      for(let i=-14;i<=14;i++)box(i*.226,41.72,3.22,.058,.67,.06,white)
   }
   face(towerX,towerZ)
   m.rod([0,41.3,0],[0,50.51,0],.115,.056,metal,8)
   // A shallow fold across the hoist gives the flag depth from both sides.
   for(let j=0;j<13;j++)for(let i=0;i<9;i++){
      const pt=(f,k)=>[f*.38,50.26-.159*k-.43*f/9+.1*s(f),.327*s(f*.93+k*.02)]
      const p=pt(i,j),q=pt(i+1,j),r=pt(i+1,j+1),t=pt(i,j+1)
      const color=j<7&&i<4?'#26395c':j%2?'#fff5de':'#ad343d'
      m.quad(p,q,r,t,color);m.quad(t,r,q,p,color)
   }
 }
 function dorm(){
    const north=name==='North College'
    a=north?-.01:-.006
    const base=north?12.57:12.46
    bulk(13.32,31.7,base-.26,25.37)
    roof(13.32,31.7,25.4,27.75,6.93)
    for(const q of [-1,1]){
      face()
      for(let v of [-12.8,0,12.8])chimney(q*4.67,v,25.65,north?30.04:29.58,1.04,1.45)
      face(q*6.66,0,-q*pi/2)
      for(let j=0;j<10;j++){
        const u=(j-4.5)*3.055
        for(let k=0;k<4;k++){
          if(j===8&&k===0&&q===1){portal(u,base,0,1.23,2.61);steps(u,0,2.39,base,1.59,4);continue}
          sash(u,base+1.47+k*3.196,1.031,k===3?1.48:1.89,0,false,trim,1)
        }
      }
      face(0,q*15.85,q>0?0:pi)
      for(let u of [-4.63,-1.35,1.35,4.63])for(let j=0;j<4;j++)sash(u,base+1.45+3.195*j,1.021,j===3?1.44:1.92,0,false,trim,1)
      if(!far)for(let j of [-1,1])bar([j*6.45,base,0.14],[j*6.45,25.3,.14],.072,'#544944')
    }
 }
 function bookends(){
    const will=name==='Williston Hall'
    a=-pi*.5-(will?.016:.019)
    const base=will?10.28:9.75,eave=will?22.08:20.62,ridge=will?25.14:24.14
    const w=will?14:15.1,d=will?25.51:33.96
    bulk(w,d,base-.38,eave)
    roof(w,d,eave,ridge)
    for(const k of [-1,1]){
      face(w*.5*k,0,-k*pi*.5)
      const count=will?7:9
      for(let i=0;i<count;i++){
         const u=(i-(count-1)*.5)*(d-1.1)/count
         for(let j=0;j<3;j++)sash(u,base+1.59+(eave-base-.3)/3*j,1.32,1.92)
      }
      face(0,d*.5*k,k===1?0:pi)
      for(let j of [-1,1]){
        for(let i=0;i<3;i++)sash(4.74*j,base+1.6+i*(eave-base-.2)/3,1.3,1.83)
        box((w*.5-.38)*j,(eave+base-.14)*.5,.11,.7,eave-base+.37,.32,trim)
      }
      portal(0,base,.05,1.8,2.92)
      if(k===1){
        steps(0,.08,5.38,base,will?3.22:3.88,9)
        box(0,base+3.47,.62,4.09,.23,1.36,white)
        for(let j of [-1,1])m.rod([j*1.67,base,1.01],[j*1.67,base+3.39,1.01],.137,.117,white,10)
        for(let i of [1,2])sash(0,base+1.8+i*(eave-base-.41)/3,1.5,1.92)
        ring(0,eave+1.08,.427,0,.63,lintel);ring(0,eave+1.08,.438,0,.51,dark)
        if(!far)for(let i=-3;i<=3;i++)panel(0,eave+1.08+i*.107,.448,2*Math.sqrt(.24-(.107*i)**2),.051,trim)
      }
      face()
      if(!will)chimney(.12,8.3*k,23,25.97,1.37,.96)
    }
 }
 function frost(){
   // Offset service volumes, deep stone podium, two brick stacks and
   // the public glazed reading level above Memorial Hill.
   x=-163.45;z=2017.87;a=-.004
   bulk(57.1,32.16,7.03,17.82)
   box(.6,19.68,.62,27.1,3.72,11.37,'#9e9d99')
   box(15.48,20.44,.65,6.34,5.12,8.26,'#aeaa99')
   if(!far)for(let k=0;k<12;k++)box(-10+k*1.64,21.83,.04,1.24,.54,1.34,'#7f8383')
   for(let sign of [-1,1]){
     face(0,16.08*sign,sign>0?0:pi)
     box(0,9.02,.118,57.18,4.44,.28,metal)
     for(let u of [-25,-12.1,2,15.43,25.4]){
       box(u,12.47,.45,.76,11.82,.9,lintel)
       box(u,4.1,.38,.97,5.75,.8,stone)
     }
     for(let j=0;j<34;j++){
       let u=-27.32+j*1.657
       panel(u,9.08,.28,1.54,3.4,glass)
       if(!far){
         panel(u,10.24,.31,1.55,.081,chalk)
         for(let k=0;k<2;k++){
           let y=13.94+2.998*k
           panel(u,y,.073,1.54,.77,glass)
           if(j%2===1){panel(u,y-.89,.09,.85,1.7,lintel);panel(u,y-.89,.109,.58,1.7,glass)}
         }
       }
     }
     for(let v of [6.99,11.04,14.41,17.42])box(0,v,.265,57.39,.18,.66,chalk)
     for(let u of [-19.8,6.04,23.32]){
        box(u,9.01,1.56,3.79,18,3.08,brick)
        box(u,17.97,1.59,4.11,.32,3.37,lintel)
     }
     if(sign===1){
        box(-6.78,5.04,3.06,18,4.14,6.21,stone)
        box(-6.78,7.03,3.06,18.3,.29,6.51,chalk)
        for(let p of [-10.1,-7.9,-5.7]){
           panel(p,8.88,.34,2.178,3.46,chalk)
           for(let k of [-1,1])panel(p+k*.499,8.67,.36,.89,2.67,glass)
        }
        box(-7.89,10.53,1.81,9.1,.34,3.76,trim)
        steps(-6.78,6.31,12.96,7.18,4.9,11)
     }
     face(28.55*sign,0,-sign*pi/2)
     box(0,8.45,1.68,26.62,4.51,3.34,metal)
     for(let j=0;j<18;j++){
       const u=(j-8.5)*1.455
       panel(u,8.52,3.36,1.33,4.11,glass)
       for(let y of [12.92,16.14])panel(u,y,.086,.88,2.25,glass)
     }
     box(0,10.91,1.74,27.1,.36,3.69,chalk)
     for(let j of [-1,1])box(13.5*j,10.5,1.55,.65,15.09,3.66,stone)
   }
 }
 function octagon(){
   // Two different, adjoining octagonal rooms and a short connector.
   const yellow='#e2c684',rim='#f5e4ba'
   function room(cx,cz,r,lo,hi,top,upper){
     x=cx;z=cz;a=-pi/8
     const R=r/c(pi/8),L=r*Math.tan(pi/8)*2
     for(let i=0;i<8;i++){
       face(0,0,pi*i/4)
       panel(0,(hi+lo)*.5,r,L,hi-lo,yellow)
       panel(0,lo-2.49,r,L,5,stone)
       box(0,hi-.07,r,L+.44,.33,.97,rim)
       box(0,lo,r,L+.11,.19,.29,rim)
       m.tri([-L*.5-.19,hi+.08,r+.47],[L*.5+.19,hi+.08,r+.47],[0,top,0],slate)
       if((upper&&i===2)||(!upper&&i===6))continue
       sash(0,lo+(upper?2.85:2),upper?1.44:1.15,upper?3.54:2.54,r,false,trim,2)
       if(upper){panel(0,hi-2.16,r+.06,2.04,.97,rim);panel(0,hi-2.16,r+.09,1.81,.77,'#5e9893')}
       if(!far)for(let j=-2;j<=2;j++)box(j*L/5,hi-.35,r+.22,.174,.37,.56,rim)
     }
     face()
     if(upper){
       m.rod([0,top-.6,0],[0,top+.24,0],1.69,1.69,rim,18)
       if(!far)for(let j=0;j<22;j++){
         face(0,0,2*pi*j/22)
         box(0,top+.62,1.61,.087,.86,.088,rim);box(0,top+1.05,1.61,.49,.095,.13,rim)
       }
     }
   }
   room(-337.91,2060.47,8.28,11.53,22.85,25.75,true)
   room(-345.55,2052.28,5.14,10.89,16.32,17.58,false)
   x=-330.8;z=2070.21;a=.031;face()
   box(1,15.44,-2.7,4.09,9.98,8.57,yellow)
   box(1,20.52,-2.7,4.48,.29,8.95,slate)
   box(6.25,13.76,-.39,8.34,5.65,4.22,yellow)
   box(6.25,16.72,-.39,8.77,.45,4.61,slate)
   portal(1,11.86,1.65,1.66,2.84)
 }
 function east(){
   // Preserve the jogs in the masonry at the two mirror-image halls.
   const pair=name==='James Hall'||name==='Stearns Hall',wings=name==='Charles Pratt Dormitory'
   const base=pair?6.24:wings?3.24:-.92,top=pair?18.82:wings?13.84:8.72
   const p=b[7],points=[]
   let area=0
   for(let j=0;j<p.length;j+=2){
      points.push([p[j],p[j+1]])
      area+=p[j]*p[(j+3)%p.length]-p[j+1]*p[(j+2)%p.length]
   }
   if(area>0)points.reverse()
   for(const [i,[u,v]]of points.entries()){
     const [xx,zz]=points[(i+1)%points.length]
     const len=Math.hypot(xx-u,zz-v)
     m.frame((xx+u)/2,0,(zz+v)/2,Math.atan2(zz-v,xx-u))
     panel(0,(top+base)/2,0,len,top-base,brick)
     panel(0,base-4,0,len,8,stone)
     box(0,base,.01,len+.118,.26,.27,lintel)
     box(0,top,0,len+.49,.28,.62,trim)
     box(0,top-.34,.01,len+.16,.16,.44,shadow)
     const count=Math.floor(len/3.18)
     const front=zz>v&&u<X&&len>(wings?27:20)
     // Pratt sits across a steep cross-slope. The entry cuts into the
     // stone base, with the upper sash grid continuing over the porch.
     const entry=wings?1.64:base
     if(wings&&!far){
       for(let k=0;k<count;k++){
          if(front&&Math.abs(k-count/2)<=1)continue
          const x=len*((k+.5)/count-.5),foot=m.point(x,0,0)
          if(height(foot[0],foot[2])<base-1.58)sash(x,base-.88,.95,.72,.03,false,lintel,1)
       }
     }
     for(let k=0;k<count;k++){
       const U=len*((k+.5)/count-.5)
       const door=front&&k===Math.floor(count/2)
       for(let j=0;j<(pair?4:3);j++){
         if(!j&&door){
            if(wings)box(U,entry+1.89,.135,3.71,3.81,.31,stone)
            portal(U,entry,wings?.29:0,1.93,2.71)
            if(wings&&!far){
               ring(U,entry+2.71,.39,0,.97,glass,0,pi,18)
               ring(U,entry+2.71,.41,.97,1.18,trim,0,pi,18)
               for(let a=1;a<8;a++)bar([U,entry+2.71,.4],[U+.97*c(a*pi/8),entry+2.71+.97*s(a*pi/8),.4],.027,trim)
            }
            steps(U,0,3.37,entry,wings?3.28:2.17,wings?7:pair?7:6)
            continue
         }
         sash(U,base+1.55+j*(pair?3.11:3.41),1.28,(wings||!j)?2.01:1.794,0,!j&&wings)
       }
       if(door){
          const canopy=entry+(wings?4.14:3.07)
          box(U,canopy,.88,3.94,.29,1.96,chalk)
          box(U,canopy+.16,.88,4.11,.089,2.08,trim)
          for(const k of [-1,1]){
             const x=U+k*1.66
             box(x,entry-.64,1.62,.43,1.57,.43,granite)
             bar([x,entry,1.62],[x,canopy,1.62],.127,white,10)
             box(x,canopy-.21,1.62,.39,.15,.39,trim)
          }
       }
     }
   }
   // Each eave rises to a low, inset plane. The dorms follow a concave
   // outline so use the interior roof polygon for the flat top.
   const ridge=pair?21.62:wings?15.83:9.37
   const high=points.map(([u,v])=>[X+.66*(u-X),ridge,Z+.66*(v-Z)])
   m.frame()
   for(let i=0;i<points.length;i++){
      const [u,v]=points[i],j=(i+1)%points.length,[xx,zz]=points[j]
      m.quad([u,top,v],[xx,top,zz],high[j],high[i],slate)
      m.tri(high[j],high[i],[X,ridge,Z],slate)
   }
   face()
   if(pair){
      for(let k of [-1,1])chimney(4,k*5,ridge-1,23.39,1.46,1.18)
      box(0,ridge+.65,0,4.41,1.31,6.47,brick)
      box(0,ridge+1.37,0,4.72,.23,6.7,slate)
   }else if(wings){
      x-=4.8;z-=5.72;face()
      box(0,16.88,0,17,2.76,10.9,slate)
      roof(16.9,10.74,18.18,19.42,4.4)
      for(let q of [-1,1])chimney(q*7.23,0,16.4,20.42,1.35,1)
   }else{
      box(0,10.5,0,6.64,7.81,9.32,brick)
      roof(6.92,9.54,14.27,16.54,3.69)
      for(let k of [-1,1]){face(k*3.32,0,-k*pi/2);for(let u of [-2,0,2])sash(u,11.53,1.11,2.66,0,true)}
   }
 }
 if(name==='Johnson Chapel')johnson()
 else if(name.endsWith(' College'))dorm()
 else if(name==='Williston Hall'||name==='Appleton Hall')bookends()
 else if(name==='Robert Frost Library')frost()
 else if(name==='Octagon')octagon()
 else if(names.includes(name))east()
 else throw Error(name)
 // Use neutral New England slate and red brick rather than the warm
 // roof tint shared with the distant town. Preserve per-building UVs.
 for(let i=first;i<m.pos.length;i+=9){
    const p=m.pos,k=m.col
    const tile=k[i]===0&&k[i+1]===1&&k[i+2]===1
    const red=k[i]===1&&k[i+1]===0&&k[i+2]===1&&!['Stearns Hall','James Hall','Chapin Hall'].includes(name)
    const dx=p[i+3]-p[i],dy=p[i+4]-p[i+1],dz=p[i+5]-p[i+2]
    const ux=p[i+6]-p[i],uy=p[i+7]-p[i+1],uz=p[i+8]-p[i+2]
    const useZ=Math.abs(dy*uz-dz*uy)>Math.abs(dx*uy-dy*ux)
    for(let j=i;j<i+9;j+=3){
       if(Math.abs(p[j]-X)>45||Math.abs(p[j+2]-Z)>45)throw Error('Outlying vertex '+name)
       if(far||!(tile||red))continue
       k[j]=tile?-10:-15
       k[j+1]=tile?(p[j]-X)/3.71:(useZ?p[j+2]-Z:p[j]-X)/1.79
       k[j+2]=tile?(p[j+2]-Z)/3.71:p[j+1]/2.24
    }
 }
 m.frame()
}
