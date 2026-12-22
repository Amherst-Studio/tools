// North Amherst branch. Local east and south align with TOA09 structure 5306.
// The 2015 lidar predates the north addition. New roof pitches are estimates.
import {pane as windowGlass} from './loop-detail.mjs'
import {height} from './graded-height.mjs'
import {random} from '../src/geo.js'
import assert from 'node:assert/strict'

export const branchCell='-10,-17'
export const former=(x,z)=>x===-1319.1&&z===-2320.7
const pi=Math.PI,cos=Math.cos,sin=Math.sin,theta=Math.atan2(-.24,11.94)
const X=-1320.66,Z=-2314.66,Y=-41.67
export const point=(u,v)=>[X+u*cos(theta)-v*sin(theta),Z+u*sin(theta)+v*cos(theta)]
const solid=(u,v,w,d,r=0)=>[...point(u,v),w,d,theta+r,[]]
export const branchSolids=[
 solid(0,0,11.49,8.14),solid(-.25,-5.99,4.35,4.12),
 solid(1.52,-11.95,15.81,7.46),
 solid(-2.10,-16.32,2.53,.99),solid(7.11,-16.21,2.55,.92),
 ...[-1,1].flatMap(k=>[solid(-.32+k*1.26,5.56,.44,.59),solid(.77+k*1.47,-17.71,.58,.63)]),
 solid(-5.28,7.08,2.13,.6),solid(6.46,-17.55,2.31,.68),
 solid(9.5,-17.47,.29,.29),solid(-6.44,-17.29,.29,.29)]
export function changeShell(box){return former(...box)?branchSolids:[box]}
export function mountBranch(m,meta){
 const old=meta[0].filter(([,x,,z])=>former(x,z))
 assert.equal(old.length,1);assert.equal(old[0][0],37)
 assert.equal(meta[1].filter(b=>former(...b)).length,1)
 meta[0]=meta[0].filter(([,x,,z])=>!former(x,z))
 meta[1]=meta[1].flatMap(changeShell)
 buildBranch(m,false,meta)
}
const cream='#e1d6bd',shadow='#53493e',green='#415847',sage='#647967',white='#e7e2d6',oak='#6a412c'
const iron='#282f31',metal='#647075',seam='#445257',pane='#ffff00',slate='#00ffff'
const cedar='#a76942',rose='#904937',boards='#bd926b',base='#6c4533'
export function buildBranch(m,far=false,meta){
 const frame=(u=0,v=0,r=0)=>{const [x,z]=point(u,v);m.frame(x,Y,z,theta+r)}
 const box=(...a)=>m.box(...a),rod=(a,b,r,color,n=7)=>m.rod(a,b,r,r,color,n)
 function face(x,y,z,w,h,color){const l=x-w/2,b=y-h/2;m.quad([l,b,z],[l+w,b,z],[l+w,b+h,z],[l,b+h,z],color)}
 function beam(a,b,w,t,col){
    const l=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(a[1]-b[1])*w*.5/l,dy=(b[0]-a[0])*w*.5/l
    const v=(p,s,k)=>[p[0]+dx*s,p[1]+dy*s,p[2]+k*t]
    m.quad(v(a,-1,0),v(b,-1,0),v(b,1,0),v(a,1,0),col)
    m.quad(v(a,1,-1),v(b,1,-1),v(b,-1,-1),v(a,-1,-1),col)
    for(const s of [-1,1]){
      const a1=s<0?a:b,b1=s<0?b:a
      m.quad(v(a1,s,-1),v(b1,s,-1),v(b1,s,0),v(a1,s,0),col)
    }
 }
 // The historic slate is gray, unlike the terra-cotta tint of the town hall.
 function slateFace(col,pts){
   if(col!==slate){if(pts.length===3)m.tri(...pts,col);else m.quad(...pts,col);return}
   const along=pts[0][0]===pts[1][0]?2:0
   for(const i of pts.length===3?[0,1,2]:[0,1,2,2,3,0]){
     m.pos.push(...m.point(...pts[i]))
     m.col.push(-10,pts[i][along]/3.1,pts[i][1]/2.21)
   }
 }
 function hip(cx,cz,w,d,h,r,col,edge){
    const a=w*.5,b=d*.5,l=a-b
    const L=[cx-l,r,cz],R=[cx+l,r,cz]
    for(const s of [-1,1]){
      const A=[cx-s*a,h,cz+s*b],B=[cx+s*a,h,cz+s*b],C=[cx+s*a,h,cz-s*b]
      const p=s>0?R:L,q=s>0?L:R
      slateFace(col,[A,B,p,q]);slateFace(col,[B,C,p])
      if(far)continue
      box(cx,h-.10,cz+s*(b-.023),w,.204,.137,edge)
      box(cx+s*(a-.025),h-.10,cz,.14,.204,d,edge)
      rod(A,q,.075,edge);rod(B,p,.075,edge)
      if(col===metal){
        for(let n=.27;n<2*a;n+=.46){
          const step=Math.min(n,w-n,b)
          rod([cx-a+n,h+.018,cz+s*b],[cx-a+n,h+.018+(r-h)*step/b,cz+s*(b-step)],.021,seam,5)
        }
        for(let n=.31;n<2*b;n+=.47){
          let f=Math.min(n,d-n)
          rod([cx+s*a,h+.018,cz-b+n],[cx+s*(a-f),h+.018+(r-h)*f/b,cz-b+n],.019,seam,5)
        }
      }else for(const t of [.326,.61,.907]){
        const strip=f=>[a-b*f,h+(r-h)*f+.019,cz+s*b*(1-f)]
        const [j,y,z]=strip(t),[k,v,u]=strip(t+.033)
        m.quad([cx-s*j,y,z],[cx+s*j,y,z],[cx+s*k,v,u],[cx-s*k,v,u],'#998f88')
      }
    }
    if(!far)rod(L,R,.089,edge)
 }
 function gable(u,z,half,shoulder,peak,back,roof,wall,border,slats=true){
    const front=z-.14
    m.tri([u-half,shoulder,front],[u+half,shoulder,front],[u,peak,front],wall)
    for(const s of [-1,1]){
      const k=u+s*half
      let a=[k,shoulder,z],b=[k,shoulder,back],c=[u,peak,back],d=[u,peak,z]
      slateFace(roof,s>0?[a,b,c,d]:[d,c,b,a])
      if(far)continue
      beam(a,d,.156,.22,border)
      beam([k,shoulder-.144,z-.064],[u,peak-.144,z-.064],.067,.116,border)
      box(k,shoulder-.072,(z+back)*.5,.13,.155,z-back,border)
      if(roof===metal)for(let p=back+.2;p<z;p+=.45)
        rod([k,shoulder+.016,p],[u,peak+.016,p],.022,seam,5)
    }
    if(slats&&!far)for(let a=-half+.18;a<half-.15;a+=.183){
       const dy=(1-Math.abs(a)/half)*(peak-shoulder)-.24
       if(dy>.075)box(u+a,shoulder+dy*.5,front+.027,.041,dy,.053,border)
    }
 }
 frame()
 // Survey datum is 95 m below the absolute elevations in the source.
 box(0,1.95,0,11.49,5.91,8.14,boards)
 box(-.25,1.35,-6,4.35,4.91,4.05,far?metal:'#b4b6aa')
 box(1.52,1.10,-11.95,15.81,4.58,7.46,cedar)
 hip(0,0,12.59,9.06,4.78,9.46,far?'#504950':slate,far?shadow:'#776763')
 hip(1.52,-11.95,16.62,8.3,3.35,7.42,metal,seam)
 box(-.25,3.87,-6.67,4.71,.295,6.51,'#bbbcaf')
 for(const s of [-1,1]){
    frame(0,0,-s*pi/2)
    gable(0,6.17,2.69,4.81,7.53,1.61,far?'#504950':slate,cream,white)
 }
 frame()
 gable(-.32,6.21,1.88,3.98,7.06,1.67,far?'#504950':slate,cream,cream)
 frame(0,0,pi)
 for(const a of [2.1,-7.11]){
   box(a,1.02,16.14,2.53,4.15,1.11,cedar)
   gable(a,17.05,1.62,3.12,4.97,13.13,metal,green,sage)
 }
 gable(-.77,18.36,2.05,3.02,5.78,12.21,metal,green,sage)
 frame(1.52,-11.95,-pi/2)
 gable(0,8.59,2.27,3.31,6.1,4.43,metal,green,sage)
 if(far){frame();return}
 // Split timber siding and the cedar shakes on the extension are independent
 // of the parapet brick and slate. Keep the courses level around corners.
 function siding(w,b,t,col,step,clap=false){
   face(0,(b+t)/2,.007,w,t-b,shadow)
   for(let i=0;b<t-.004;i++,b+=step){
     const h=Math.min(step,t-b)
     if(clap)face(0,b+h/2,.026,w,h-.014,col)
     else{
       const u0=((i*7)%17)/17*.29,repeat=3.82
       for(let x=-w/2;x<w/2-.001;){
         const right=Math.min(w/2,x+repeat*(1-u0))
         const a=(1536+14+u0*484)/2048,d=a+(right-x)/repeat*484/2048
         const l=1-(1700+86)/2048,r=1-(1700+13)/2048
         for(const [u,y,s,v]of [[x,b,a,l],[right,b,d,l],[right,b+h,d,r],[right,b+h,d,r],[x,b+h,a,r],[x,b,a,l]]){
            m.pos.push(...m.point(u,y,.029));m.col.push(-20,s,v)
         }
         x=right
       }
     }
   }
 }
 function window(u,y,w,h,z,accent,n=1,old=false){
    const a=accent===cream?shadow:iron
    box(u,y,z+.048,w+.22,h+.252,.096,accent)
    box(u,y,z+.105,w+.056,h+.07,.039,a)
    for(let i=0;i<n;i++){
      const mid=u-w/2+(i+.5)*w/n,span=w/n-.098
      windowGlass(m,mid,y,z+.132,span,h-.09)
      box(mid,y+h*(old?.18:.207),z+.153,span+.034,.069,.057,a)
      box(mid,y-.062*h,z+.154,span+.034,.044,.059,a)
      for(const k of [-.25,0,.25])box(mid+k*span,y+h*.362,z+.155,.021,h*.211,.038,a)
      box(mid,y+h*.357,z+.154,span,.022,.039,a)
      if(i)box(mid-w/n*.5,y,z+.151,.098,h,.11,accent)
    }
    box(u,y-h/2-.078,z+.138,w+.34,.123,.285,accent)
    box(u,y+h/2+.108,z+.113,w+.268,.101,.192,accent)
 }
 function badge(u,h,z,index,w,t){
    const x=(index%4)*512,b=Math.floor(index/4)*100
    box(u,h,z-.022,w+.066,t+.052,.093,green)
    for(const [a,q,i,j]of [[-1,-1,6,94],[1,-1,506,94],[1,1,506,6],[1,1,506,6],[-1,1,6,6],[-1,-1,6,94]]){
       m.pos.push(...m.point(u+a*w/2,h+q*t/2,z+.029));m.col.push(-20,(x+i)/2048,1-(b+j)/2048)
    }
 }
 for(const [x,z,r,w]of [[0,4.07,0,11.49],[0,-4.07,pi,11.49],[5.745,0,-pi/2,8.14],[-5.745,0,pi/2,8.14]]){
    frame(x,z,r)
    box(0,-.082,0,w,1.01,.07,'#00ff00')
    siding(w,.318,1.68,'#813f38',.153,true)
    siding(w,1.68,3.59,boards,.155,true)
    siding(w,3.59,4.73,cream,.155,true)
    for(const y of [.35,1.71,3.59,4.58])box(0,y,.068,w,.087,.117,y===1.71?base:y===.35?rose:cream)
    for(let k of [-1,1])box(k*(w/2-.071),2.506,.071,.145,4.342,.128,cream)
    if(!r)for(let k of [-1,1])window(3.37*k,2.96,1.86,2.15,.01,shadow,2,true)
    else if(z===0){
      for(let k of [-1,1])window(2.34*k,2.91,1.376,2.04,.023,shadow,2,true)
      window(0,5.51,1.37,1.05,.26,cream,2,true)
    }
 }
 for(const [x,z,r,w]of [[1.52,-8.22,0,15.81],[1.52,-15.68,pi,15.81],[9.425,-11.95,-pi/2,7.46],[-6.385,-11.95,pi/2,7.46]]){
    frame(x,z,r)
    siding(w,-1,.39,green,.144,true);siding(w,.39,3.31,cedar,.575)
    for(const y of [.394,2.43,3.18])box(0,y,.049,w,.102,.098,y===2.43?sage:green)
    if(r===pi)continue
    for(const k of [-1,1])window(k*(z===-8.22?5.53:1.58),1.642,1.74,2.154,.031,green,2)
    if(z===-8.22)window(3.18,1.642,.932,2.154,.031,green)
 }
 frame(0,0,pi)
 for(const a of [2.1,-7.11]){
   frame(-a,-16.695,pi)
   siding(2.535,-1,.39,green,.144,true);siding(2.535,.39,3.12,cedar,.58)
   box(0,.396,.042,2.66,.116,.13,green)
   window(0,1.683,1.765,2.159,.013,green,2)
 }
 frame(0,0,pi)
 window(-4.999,1.643,.779,2.19,15.712,green)
 window(4.91,1.643,.94,2.19,15.712,green)
 badge(-3.19,1.91,15.796,69,1.95,.292)
 badge(-3.19,1.614,15.796,70,1.95,.292)
 function porch(u,front,wall,r,h,bottom,col,old){
   const sq=r+.225,spring=h,cap=old?cream:'#b7b5a5'
   // Extruded curved reveal. Fill the spandrel above it to the gable.
   const depth=front-wall,upper=h+r+.21
   box(u,upper+.045,front-depth*.5,2*sq,.107,depth,col)
   for(let i=0;i<32;i++){
      const at=(j,w,z)=>[u+w*cos(j*pi/32),h+w*sin(j*pi/32),z]
      const a=at(i,r,front),b=at(i+1,r,front)
      m.quad(a,b,at(i+1,r,wall),at(i,r,wall),shadow)
      m.quad(b,a,[a[0],upper,front],[b[0],upper,front],col)
      for(const [d,e,f,c]of [[0,.115,.027,old?white:green],[.115,.198,.075,old?'#ac7958':sage],[.198,.257,.111,col]]){
        m.quad(at(i,r+e,front+f),at(i+1,r+e,front+f),at(i+1,r+d,front+f),at(i,r+d,front+f),c)
      }
   }
   for(const k of [-1,1]){
      const a=u+k*(r+.207),z=front-.27,foot=bottom+(old?.865:1.1)
      box(a,(bottom+foot)/2-.117,z,.595,foot-bottom+.27,.601,old?'#00ff00':'#ff00ff')
      box(a,foot,z,.684,.129,.709,cap)
      rod([a,foot+.069,z],[a,h-.087,z],.212,col,16)
      for(const [q,size]of [[foot+.116,.24],[h-.166,.236],[h-.116,.266]])
        rod([a,q-.041,z],[a,q+.041,z],size,col,16)
      box(a,h-.021,z,.582,.146,.562,col)
      box(u+k*(sq-.09),h+.236,wall+depth*.5,.242,.474,depth,col)
   }
   const y=bottom+1.108
   box(u,y,wall+.096,old?1.424:2.147,2.391,.21,iron)
   for(let i=0;i<(old?1:2);i++){
     let p=old?u:u+i-.5
     box(p,y,wall+.235,old?1.073:.943,2.23,.107,old?oak:iron)
     face(p,y+.234,wall+.297,.772,1.426,pane)
     box(p+.274,y-.175,wall+.346,.033,.439,.072,'#bc9555')
     if(old)for(let k of [-1,1])box(p+k*.21,y-.758,wall+.31,.342,.404,.044,base)
   }
   box(u,upper-.047,wall+.639,.371,.086,.448,'#e6c989')
 }
 frame()
 porch(-.32,5.89,4.08,1.053,2.95,1.026,cream,true)
 // A small run of equal risers. The top surfaces carry the matching walk mesh.
 function level(x,z,w,d,y,id=-6){
   for(const [k,l]of [[-1,-1],[-1,1],[1,1],[1,1],[1,-1],[-1,-1]]){
     let p=m.point(x+k*w/2,y,z+l*d/2)
     m.pos.push(...p);m.col.push(id,p[0]/3.22,p[2]/3.22)
   }
 }
 box(-.32,.431,5.112,2.81,1.192,2.117,rose)
 level(-.32,5.112,2.812,2.117,1.039)
 for(let j=0;j<6;j++){
   const h=1.039-(j+1)*.126,z=6.323+j*.306
   box(-.32,(h-.31)/2,z,2.128,h+.31,.307,base)
   box(-.32,h-.034,z+.022,2.13,.059,.345,'#986550')
   level(-.32,z,2.129,.307,h,-18)
 }
 for(const k of [-1,1]){
   const x=-.32+k*1.11
   box(x,.173,7.653,.275,.579,.296,'#00ff00')
   box(x,.489,7.653,.302,.123,.329,cream)
   const A=[x,1.956,5.942],B=[x,1.192,7.81]
   rod(A,B,.041,iron)
   for(let j=0;j<7;j++)rod([x,.924-.126*j,6.04+.296*j],[x,1.91-.122*j,6.04+.296*j],.023,iron)
 }
 frame(0,0,pi)
 porch(-.77,18.011,15.685,1.263,1.777,-.26,green,false)
 box(-.77,-.563,16.951,3.737,.579,2.555,'#c4bcab')
 level(-.77,16.951,3.745,2.555,-.26)
 for(const s of [-1,1]){
    // Downspouts stop above the swale.
    for(const [x,z,t,v]of [[s*5.61,4.189,4.67,-.09],[s*7.82-1.52,15.808,3.39,-.34]]){
      rod([x,v,z],[x,t,z],.049,sage);rod([x,v,z],[x,v-.087,z+.237],.051,green)
    }
 }
 frame()
 const floor=(u,v)=>height(...point(u,v))-Y
 // Road surface stays in the terrain layer. Thin conforming triangles carry
 // the walk surface, concrete forecourt, parking bays and gravel shoulders.
 function patch(x,z,w,d,dy,mat,r=0){
   const I=Math.ceil(w/1.18),J=Math.ceil(d/1.18)
   function vertex(i,j){
     let u=w*(i/I-.5),v=d*(j/J-.5),a=x+u*cos(r)-v*sin(r),b=z+v*cos(r)+u*sin(r)
     const y=floor(a,b)+dy
     m.pos.push(...m.point(a,y,b))
     m.col.push(mat,a/3.44,b/3.44)
   }
   for(let i=0;i<I;i++)for(let j=0;j<J;j++){
     vertex(i,j);vertex(i,j+1);vertex(i+1,j+1)
     vertex(i+1,j+1);vertex(i+1,j);vertex(i,j)
   }
 }
 patch(.23,8.486,16.61,1.669,.066,-6,-.021)
 patch(-8.608,8.889,5.388,1.81,.078,-6,-.18)
 patch(8.97,8.111,1.444,1.677,.077,-6)
 patch(11.13,6.598,5.411,1.778,.088,-6,-.442)
 patch(-4.8,6.861,3.728,1.67,.06,-6)
 patch(9.023,-.22,1.439,15.01,.069,-6)
 patch(10.817,-9.808,1.77,16.293,.072,-6)
 patch(9.81,-4.45,1.964,3.106,.063,-6)
 patch(-2.93,5.701,1.95,3.25,.047,-27)
 patch(4.419,5.961,4.838,3.17,.043,-27)
 patch(-4.736,-16.95,3.69,2.476,.058,-27)
 patch(6.847,-17.16,5.12,2.467,.049,-27)
 patch(2.65,-19.125,19.903,1.777,.083,-6)
 patch(2.45,-26.23,31.761,12.34,.039,-30)
 patch(2.45,-35.21,31.761,5.81,.045,-30)
 patch(.77,-18.63,3.71,.931,.097,-6)
 // Reconnect both ends of the aisle to the existing paved road.
 patch(16.93,-25,4.95,5.991,.061,-30,.389)
 patch(-14.21,-27.17,5.237,5.545,.057,-30)
 const paint=(x,z,w,d,r=0)=>{
    let p=(a,b)=>{
      let i=x+a*w*.5*cos(r)-b*d*.5*sin(r),j=z+b*d*.5*cos(r)+a*w*.5*sin(r)
      return [i,floor(i,j)+.081,j]
    }
    m.quad(p(-1,-1),p(-1,1),p(1,1),p(1,-1),'#ede7d6')
 }
 for(let j=0;j<=11;j++)paint(-12.01+2.711*j,-35.02,.107,5.197)
 for(let j=0;j<=11;j++)paint(-12.01+2.711*j,-32.448,2.06,.096)
 for(let j=0;j<=10;j++){
   paint(-10.826+2.739*j,-22.887,.105,5.085)
   if(j!==6)box(-9.445+2.739*j,floor(-9.445+2.739*j,-20.97)+.121,-20.97,1.673,.16,.203,'#b2aca0')
 }
 for(let j=0;j<5;j++)paint(6.954,-21.692-.699*j,1.905,.107,.484)
 function bench(x,z,angle){
    let h=floor(x,z)+.078;frame(x,z,angle)
    for(let k=0;k<5;k++){
       box(0,h+.448,k*.095-.186,2.084,.051,.079,'#9c7250')
       box(0,h+.526+k*.098,-.198-k*.027,2.084,.084,.06,'#ae8259')
    }
    for(let s of [-.82,.82]){
       for(let q of [-.162,.162])rod([s,h-.087,q],[s,h+.429,q],.036,iron)
       rod([s,h+.421,-.23],[s,h+.939,-.35],.033,iron)
       rod([s,h+.415,-.233],[s,h+.415,.237],.04,iron)
       rod([s,h+.409,.181],[s,h+.683,.163],.031,iron)
       rod([s,h+.683,.163],[s,h+.71,-.279],.03,iron)
    }
 }
 bench(-5.28,7.08,0);bench(6.46,-17.55,pi);frame()
 for(const x of [-6.44,9.5]){
   const z=x<0?-17.29:-17.47,y=floor(x,z)
   for(const [lo,hi,r,t,col]of [[-.1,.312,.208,.19,iron],[.31,.85,.163,.071,iron],[.85,3.78,.071,.051,iron],[3.78,3.953,.083,.196,iron],[3.951,4.444,.167,.253,'#dacfb9'],[4.443,4.49,.31,.3,iron],[4.49,4.69,.29,.041,iron],[4.69,4.824,.051,.02,iron]])
      m.rod([x,y+lo,z],[x,y+hi,z],r,t,col,9)
   for(let j=0;j<6;j++){
      let a=j*pi/3;rod([x+.16*cos(a),y+3.92,z+.16*sin(a)],[x+.246*cos(a),y+4.48,z+.246*sin(a)],.014,iron)
   }
 }
 for(const x of [8.255,8.77]){
    let y=floor(x,-18),z=-17.67
    for(const d of [-.352,.352])rod([x,y-.1,z+d],[x,y+.582,z+d],.035,iron)
    const v=a=>[x,y+.582+.352*sin(a),z+.352*cos(a)]
    for(let j=0;j<10;j++)rod(v(j*.1*pi),v((j+1)*.1*pi),.034,iron)
 }
 const rng=random(5306)
 // Low garden shrubs and two taller bushes either side of the approach.
 for(const [u,v,r]of [[-6.39,5.17,1.11],[-7,4.68,1.4],[-6.71,3.83,1.22],[6.51,4.14,1.33],
    [5.61,6.846,1.12],[3.37,6.74,.836],[2.5,6.69,.425],[-2.85,7.17,.44],[-3.05,5.08,.867],[-4.47,5.46,.59],[2.37,5.43,.72],[3.21,5.57,.96],[5.43,5.55,.88],[6.63,3.04,.51],
    [5.21,-17.248,.5],[3.84,-16.66,.651],[-4.47,-17.335,.6],[-5.543,-17.43,.47],[8.078,-5,.52],[6.08,6.5,.52]]){
    const [x,z]=point(u,v)
    meta[0].push([6+Math.floor(rng()*8),x,height(x,z)-.074,z,rng()*pi*2,r*.23,r*.083,r*.219])
    for(let j=0;j<5;j++){
      const q=u+(rng()-.5)*r*1.65,b=v+(rng()-.5)*r
      m.ball(q,floor(q,b)+r*.25,b,r*.419,r*.354,r*.453,['#655e27','#525d26','#626b36','#6c773e','#685a30'][j],true,rng)
    }
 }
 frame()
}
