// Amherst, MA. West elevation on Boltwood from OSM 217242609 and
// Carol Highsmith's LOC 57792, 57766 and 57776 photographs.
// Heights, window reveals and hidden faces are reconstructed estimates.
const brick='#ff00ff',stone='#00ff00',tile='#00ffff',sand='#a28b72',cap='#b39f86'
const ashlar='#ff0000',shadow='#302726',oak='#6b4632',copper='#729589',dark='#252f35',glass='#ffff00'
const pi=Math.PI,s=Math.sin,c=Math.cos
export function hall(m,far=false){
 const first=m.pos.length
 const a=1.5357,x=-315.48,z=1599.06,y=0
 const frame=(u=0,v=0,r=0)=>m.frame(x+u*c(a)-v*s(a),y,z+u*s(a)+v*c(a),a+r)
 const box=(...args)=>m.box(...args),rail=(p,q,r,col)=>m.rod(p,q,r,r,col,8)
 function arc(u,h,v,inner,outer,depth,n,col,start=0,end=pi){
   for(let j=0;j<n;j++){
     const at=(angle,r,d=0)=>[u+c(angle)*r,h+s(angle)*r,v-d]
     const t=start+j*(end-start)/n,b=t+(end-start)/n-(depth?.004:0)
     const color=Array.isArray(col)?col[j%col.length]:col
     if(inner===0)m.tri(at(t,0),at(t,outer),at(b,outer),color)
     else m.quad(at(t,inner),at(t,outer),at(b,outer),at(b,inner),color)
     if(!depth)continue
     m.quad(at(t,inner,depth),at(t,inner),at(b,inner),at(b,inner,depth),sand)
     m.quad(at(t,outer),at(t,outer,depth),at(b,outer,depth),at(b,outer),color)
   }
 }
 const stones=['#c0ab91','#ab917d','#b29b82','#a38a71','#c5ac90','#b4997c']
 function light(u,h,v,w,height,arched=true){
   box(u,h,v,w,height,.11,dark)
   box(u,h,v+.065,w-.095,height-.14,.033,glass)
   if(arched){
     arc(u,h+height/2,v+.056,0,w*.5,0,16,dark)
     arc(u,h+height/2,v+.18,w*.5,w*.5+.24,.21,13,stones)
   }
   for(let k of [-1,1]){
     box(u+k*(w*.5+.085),h,v+.085,.18,height+.12,.215,cap)
     box(u+k*w*.166,h,v+.097,.028,height,.034,'#897c65')
   }
   const count=Math.ceil(height/.36)
   for(let k=1;k<count;k++)box(u,h-height*.5+k*height/count,v+.104,w,.022,.03,'#907d63')
   box(u,h-height*.5,v+.1,w+.38,.14,.29,cap)
   box(u,h+height*.22,v+.112,w,.108,.059,sand)
 }
 function clock(){
   const h=20.53
   box(0,h,.026,3.78,3.97,.134,'#805241')
   for(let i of [-1,1]){
     box(0,h+i*1.89,.118,3.87,.154,.205,sand)
     box(i*1.84,h,.118,.172,3.78,.205,sand)
     for(let j of [-1,1]){
       arc(i*1.426,h+j*1.425,.147,0,.175,0,15,shadow,0,pi*2)
       arc(i*1.426,h+j*1.425,.191,.154,.207,.102,15,stones,0,pi*2)
     }
   }
   arc(0,h,.16,0,1.62,0,60,shadow,0,2*pi)
   arc(0,h,.284,1.23,1.74,.18,34,stones,0,2*pi)
   arc(0,h,.212,0,1.211,0,64,'#f6f0d6',0,2*pi)
   arc(0,h,.224,.795,.819,0,56,'#99794b',0,2*pi)
   for(let i=0;i<60;i++){
     let t=i*pi/30
     const mark=(r,l=0)=>[r*s(t)+l*c(t),h+r*c(t)-l*s(t),.236]
     rail(mark(1.137),mark(1.19),.013,dark)
     if(i%5)continue
     let text=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'][i/5]
     for(let j=0;j<text.length;j++){
       let u=(j-(text.length-1)*.5)*.119
       if(text[j]==='I')rail(mark(.868,u),mark(1.13,u),.021,dark)
       else for(let q of [-1,1])rail(mark(.868,u+(text[j]==='X'?-.053*q:0)),mark(1.13,u+.053*q),.019,dark)
     }
   }
   rail([-.19,h-.11,.26],[.67,h+.42,.26],.046,dark)
   rail([.13,h-.21,.29],[-.5,h+.96,.29],.032,dark)
   m.ball(0,h,.302,.11,.11,.06,'#9b7842',true)
 }
 // Pressed brick courses, split-faced granite and shingle rows use
 // separate metre-based UVs. Both LODs use the same ridge intersections.
 function finish(){
    for(let k=first;k<m.pos.length;k+=9){
      const C=m.col[k],D=m.col[k+1],E=m.col[k+2]
      const surface=C===1&&D===1&&E===0&&!far?-4:C===1&&D===0&&E===0&&!far?-31:C===1&&D===0&&E===1?-15:C===0&&D===1?(E===1?-16:-9):0
      if(!surface)continue
      const p=[]
      for(let j=k;j<k+9;j+=3){
        let X=m.pos[j]-x,Z=m.pos[j+2]-z
        p.push([X*c(a)+Z*s(a),m.pos[j+1],-X*s(a)+Z*c(a)])
      }
      const [A,B,F]=p
      const [u,v,w]=B.map((j,i)=>j-A[i]),[l,n,o]=F.map((j,i)=>j-A[i])
      const nx=v*o-w*n,nz=u*n-v*l
      for(let j=0;j<3;j++){
        let [U,Y,V]=p[j],t=Math.abs(nx)>Math.abs(nz)?V:U
        const idx=k+j*3
        if(far){
           const color=surface===-15?[.298,.076,.049]:surface===-16?[.233,.061,.04]:[.395,.293,.201]
           for(let q=0;q<3;q++)m.col[idx+q]=color[q]
        }else{
           // Negative, out-of-band UV selects a stone-reveal civic window
           // in the common glass shader. Coordinates stay in metres.
           if(surface===-4){
              m.col[idx]=-4;m.col[idx+1]=-2048+t;m.col[idx+2]=Y
              continue
           }
           const size=surface===-31?[5.61,4.67]:surface===-15?[1.79,2.24]:surface===-16?[4.58,2.49]:[4.73,4.13]
           m.col[idx]=surface;m.col[idx+1]=t/size[0];m.col[idx+2]=Y/size[1]
        }
      }
    }
 }
 // The two median planes intersect at a slightly skew ridge. All heights
 // below are absolute in the local 95 m datum. The rear roof stops short
 // of the low extension that appears in the footprint.
 const front=(u,v)=>12.2297-.0087*u-1.023*v
 const back=(u,v)=>28.4078+.0114*u+1.0139*v
 const seam=u=>-7.94252-.009889*u
 const ridge=u=>[u,front(u,seam(u)),seam(u)]
 const eave=(u,v)=>[u,v> -8?front(u,v):back(u,v),v]
 const left=.22,right=33.18
 frame()
 box(16.7,4.66,-8.255,32.96,14.24,16.61,brick)
 box(16.7,.08,-8.245,33.08,5.04,16.77,stone)
 // Southern rear annex and the separate turret facing Main Street.
 box(29.78,-.3,-19.8,6.91,4.27,6.59,stone)
 box(29.78,1.91,-19.8,7.02,.18,6.7,'#84776b')
 box(30.21,4.43,-17.39,5.96,13.35,1.72,brick)
 box(-1.35,4.88,-13.96,3.21,13.24,5.18,brick)
 for(const u of [left,right]){
    m.tri(eave(u,.045),ridge(u),eave(u,-16.54),brick)
 }
 for(const v of [.193,-16.71]){
    m.quad(eave(left-.18,v),eave(right+.18,v),ridge(right+.18),ridge(left-.18),tile)
    rail(eave(left-.18,v),eave(right+.18,v),.119,'#694734')
 }
 rail(ridge(left-.21),ridge(right+.21),.118,'#8d4c39')
 // Each cross-gable extends to the main roof plane. Small gables die
 // into the larger roof, the centre gables meet at the crown.
 const west=[[11.42,4.46,17.99,2],[20.09,7.19,20.72,3],[28.6,4.5,17.96,2]]
 const east=[[11.24,4.56,17.96,2],[19.96,7.38,20.61,3],[28.36,4.53,17.91,2]]
 for(let side of [1,-1])for(const [u,width,top,count]of side>0?west:east){
    const v=side===1?.37:-16.94,base=side===1?front(u,.19):back(u,-16.71)
    const depth=Math.min(8.93,top-base+.53)
    frame(u,v,side===1?0:pi)
    const b=width/2
    box(0,(base+7.38)*.5,-.27,width-.28,base-7.18,.54,brick)
    m.tri([-b,base-.02,0],[b,base-.02,0],[0,top,0],brick)
    for(let dir of [-1,1]){
      m.quad([dir*b,base,0],[0,top,0],[0,top,-depth],[dir*b,base,-depth],tile)
      if(far)continue
      rail([dir*b,base,.04],[0,top+.062,.04],.082,cap)
      box(dir*b,base,.031,.346,.215,.421,cap)
      for(let j=0;j<11;j++)box(dir*(b-.191),base-.221-.39*j,.027,j%2?.254:.438,.268,.159,stones[(j+2*count)%6])
      rail([dir*(b-.302),base-.212,.094],[dir*(b-.302),7.32,.094],.047,'#a38363')
    }
    if(far)continue
    // The main hall has a shared architrave cut into bays with deep
    // returns. The glazing is behind both transoms and the stop moulds.
    const pitch=count===2?1.224:1.491, aperture=pitch-.316
    const spring=12.229,sill=7.512,half=aperture/2
    for(let j=0;j<count;j++){
       const k=(j-(count-1)*.5)*pitch
       box(k,(sill+spring)*.5,.028,aperture+.05,spring-sill,.042,shadow)
       box(k,(sill+spring)*.5,.062,aperture-.098,spring-sill-.03,.034,glass)
       arc(k,spring,.053,0,half+.053,0,17,shadow)
       arc(k,spring,.081,0,half-.053,0,17,glass)
       for(let e of [-1,1]){
          box(k+e*(half-.017),(sill+spring)*.5,.125,.077,spring-sill,.19,oak)
          box(k+e*aperture/6,(sill+spring)*.5,.109,.026,spring-sill,.043,'#76614b')
       }
       for(const h of [7.77,8.4,8.988,9.6,10.205,11.23])
          box(k,h,.103,aperture,.025,.042,'#796955')
       for(const h of [8.835,10.721,11.888]) {
          box(k,h-.036,.18,pitch-.203,.285,.316,ashlar)
          box(k,h-.166,.291,pitch-.212,.064,.168,'#75604f')
          box(k,h+.116,.221,pitch-.16,.058,.375,cap)
       }
       arc(k,spring,.296,half-.037,half+.088,.252,13,ashlar)
       arc(k,spring,.342,half+.087,half+.201,.295,13,stones)
       for(let a=0;a<13;a++){
          const t=a*pi/13
          arc(k,spring,.353+.022*c(a*12.2),half+.188,half+.423+.019*s(a*8.3),.331,1,a%4?ashlar:stones[(3*a+j)%6],t,t+pi/13)
       }
    }
    for(let j=0;j<=count;j++){
       const t=(j-count*.5)*pitch
       box(t,9.851,.188,.321,4.884,.443,ashlar)
       m.rod([t,7.486,.37],[t,12.213,.37],.109,.104,ashlar,12)
       for(let y of [7.494,8.803,10.67,11.824,12.17]){
         box(t,y,.294,.338,.208,.466,ashlar)
         box(t,y+.108,.346,.413,.075,.445,cap)
       }
    }
    box(0,7.419,.294,count*pitch+.579,.148,.593,ashlar)
    box(0,7.298,.302,count*pitch+.709,.094,.629,cap)
    const neck=top-(count===3?3.84:3.04)
    box(0,neck,.076,.319,1.648,.164,shadow)
    for(let t of [-1,1])box(.185*t,neck,.122,.107,1.676,.161,cap)
    box(0,neck-.796,.139,.558,.114,.182,sand)
    arc(0,neck+.77,.193,.136,.533,.152,13,stones)
    box(0,neck+.79,.061,count===3?3.42:1.96,.114,.124,sand)
    rail([0,top,0],[0,top+.26,0],.048,copper)
 }
 const towerU=3.54,towerV=.32,th=23.03,peak=28.55
 frame(towerU,towerV)
 box(0,11.34,0,5.95,23.23,5.62,brick)
 for(let i=0;i<4;i++){
   const t=i*pi/2,d=i%2?2.975:2.81,w=i%2?2.81:2.975
   frame(towerU-s(t)*d,towerV+c(t)*d,t)
   m.tri([-w-.18,th,.18],[w+.18,th,.18],[0,peak,-d],tile)
   if(far)continue
   rail([-w-.18,th,.18],[0,peak,-d],.055,copper)
   clock()
   box(0,16.75,.023,3.992,1.837,.162,'#211d1b')
   for(let k=0;k<9;k++)box(0,16.123+k*.164,.115,3.56,.061,.063,'#47332b')
   for(let j=-2;j<=2;j++){
     box(.932*j,16.773,.127,.283,1.702,.382,sand)
     for(const h of [15.963,17.366])box(.932*j,h,.226,.451,.19,.404,cap)
     if(j<2)arc(.932*j+.466,17.173,.294,.326,.465,.225,8,stones)
   }
   for(let h of [15.848,17.695,18.413,22.77,22.986])box(0,h,.114,h<18?4.29:w*2+.239,.118,.308,cap)
   for(let j=-7;j<=7;j++)box(j*(w*2-.11)/14,22.674,.119,.174,.247,.26,cap)
 }
 frame(towerU,towerV)
 m.rod([0,peak-.135,0],[0,30.319,0],.058,.023,'#614a33',10)
 if(!far){
   m.ball(0,28.695,0,.142,.142,.142,'#bd9042',true)
   for(let j of [0,1])rail([j*1.02-1,29.227,-j],[1-j*1.02,29.227,j],.027,'#ad8b51')
   m.tri([-.861,29.522,0],[-.861,30.091,0],[.719,29.741,0],'#c99a49')
 }
 // Two cylindrical turrets. Each exposed stone arcade is a run of
 // tangent bays. Its windows sit on the inner chord, leaving a real gap
 // to the outside shafts. The front and Main Street turrets face west
 // and north, respectively.
 for(let [u,v,t,r] of [[3.54,2.78,0,2.81],[-2.02,-14.41,pi/2,2.75]]){
   frame(u,v)
   const drum=(y,h,r0,r1,color,n=48)=>m.rod([0,y,0],[0,h,0],r0,r1,color,n)
   drum(-2.16,2.579,r+.073,r+.073,stone)
   drum(2.579,7.39,r,r,brick)
   drum(7.31,11.96,r-.49,r-.49,shadow)
   drum(11.746,12.068,r+.113,r+.214,ashlar)
   drum(12.061,14.73,r+.218,.086,tile)
   if(far)continue
   for(let [y,a,b] of [[2.5,.09,.16],[7.213,.036,.119],[7.348,.119,.173],[11.711,.08,.178],[11.904,.161,.24]])
     drum(y,y+.148,r+a,r+b,ashlar)
   drum(12.04,12.101,r+.269,r+.248,'#5f483d')
   drum(14.69,15.037,.207,.016,copper,18)
   const pitch=2*pi/14,seat=(r+.014)*c(pitch*.5)
   const opening=(r+.014)*s(pitch*.5)-.132
   for(let j=-3;j<=3;j++){
      const d=t+j*pitch
      frame(u-s(d)*seat,v+c(d)*seat,d)
      const foot=7.452,spring=10.976
      box(0,9.203,-.354,opening*2+.2,3.53,.095,shadow)
      box(0,9.194,-.288,opening*2-.077,3.422,.044,glass)
      arc(0,spring,-.3,0,opening+.051,0,17,shadow)
      arc(0,spring,-.262,0,opening-.038,0,17,glass)
      for(let e of [-1,1]){
         box(e*(opening-.009),9.193,-.18,.106,3.565,.265,oak)
         box(e*opening*.343,9.236,-.225,.032,3.552,.061,'#7d7259')
      }
      for(let y of [8.067,8.546,9.533,10.017])box(0,y,-.219,opening*2,.034,.052,'#786450')
      for(let y of [8.998,10.325]){
         box(0,y,-.131,opening*2+.129,.217,.478,ashlar)
         box(0,y+.114,-.067,opening*2+.19,.045,.425,cap)
         box(0,y-.154,-.151,opening*2+.151,.079,.411,'#735f50')
      }
      for(let a=0;a<11;a++){
         const t=a*pi/11
         arc(0,spring,.177+.018*c(a*17.46),opening,opening+.268,.49,1,a%3?ashlar:stones[(a+1)%6],t,t+pi/11)
      }
      arc(0,spring,.094,opening-.049,opening+.012,.32,17,sand)
      if(j%2===0&&Math.abs(j)<3){
         const h=j===0?5.302:4.126
         box(0,h,.111,.341,1.27,.108,shadow)
         box(0,h,.181,.214,1.147,.06,glass)
         for(let i of [-1,1])box(0,h+i*.652,.164,.574,.161,.218,ashlar)
         box(0,h,.217,.233,.045,.04,oak)
      }
   }
   for(let j=-3;j<=4;j++){
      const d=t+(j-.5)*pitch
      frame(u-s(d)*r,v+c(d)*r,d)
      box(0,9.197,-.174,.305,3.542,.513,ashlar)
      m.rod([0,7.587,.05],[0,10.937,.05],.139,.121,ashlar,12)
      for(let y of [7.536,10.857]){
         box(0,y,.043,.381,.181,.356,ashlar)
         box(0,y+.122,.061,.385,.077,.379,cap)
      }
   }
 }
 if(far){finish();return}
 // Continuous stringcourse and exposed rafters between the gables.
 frame()
 for(const v of [.084,-16.574]){
    for(const h of [2.61,7.346])box(16.716,h,v,33.047,.145,.218,cap)
    for(let j=0;j<95;j++){
       const x=.48+j*.343
       const h=v>0?front(x,.198):back(x,-16.684)
       box(x,h-.18,v,.136,.264,.25,sand)
    }
 }
 // Window grouping follows the 2019 west view. Repeat window vocabulary
 // on the less documented elevation without mirroring the entrance.
 function group(u,n,w,v=.163,base=3.124){
    for(let j=0;j<n;j++){
       const a=u+(j-(n-1)*.5)*w
       light(a,base+.971,v,w-.149,1.958,false)
       box(a,base+1.486,v+.133,w,.188,.251,sand)
       box(a,1.27,v,w-.219,.686,.146,shadow)
       for(let k=-3;k<=3;k++)box(a+k*(w-.238)/7,1.27,v+.085,.029,.694,.054,oak)
    }
    for(let j=0;j<=n;j++)box(u+(j-n*.5)*w,base+1.051,v+.109,.174,2.254,.224,cap)
    for(let h of [base-.04,base+2.177])box(u,h,v+.124,w*n+.51,.278,.311,cap)
    for(let k of [-1,1])for(let j=0;j<5;j++)
       box(u+k*(w*n*.5+.181),base+.248+j*.394,v+.102,j%2?.387:.282,.183,.196,stones[j])
 }
 for(const [u,n,w]of [[15.43,2,1.34],[20.07,3,1.289],[25.217,2,1.341],[29.968,3,1.304]])group(u,n,w)
 for(const side of [-1,1]){
    frame(side<0?left:right,-8.242,-side*pi/2)
    const positions=side<0?[-5.78,-3.05,-.32,2.45,5.032]:[-5.8,-2.99,0,2.99,5.8]
    for(let u of positions){
       light(u,4.094,.051,1.146,2.363,false);light(u,9.537,.063,1.297,3.939)
    }
    for(const h of [2.61,7.35,11.809])box(0,h,.046,16.65,.163,.247,cap)
    for(const d of [-1,1]){
       rail([d*8.51,11.84,.06],[0,20.4,.06],.127,cap)
       light(1.043*d,14.522,.068,1.147,2.102)
    }
    arc(0,17.047,.139,0,.506,0,24,shadow,0,2*pi)
    arc(0,17.047,.213,.526,.732,.243,22,stones,0,2*pi)
 }
 frame(16.7,-16.54,pi)
 for(let j=-5;j<=5;j++)group(j*2.781,1,1.329,.119,2.69)
 // Recessed oak entrance, fanlight and split flights. Only the upper face
 // of each tread joins the walk mesh. The rail and risers stay visual.
 frame(9.777)
 const spring=3.31,landing=2.02,iron='#383735',panel='#846142'
 arc(0,spring,.54,0,2.207,0,36,shadow)
 box(0,2.635,.34,4.405,1.362,.42,shadow)
 arc(0,spring,.59,0,1.953,0,32,oak)
 arc(0,spring,.625,0,1.77,0,32,glass)
 for(const u of [-1.41,-.47,.47,1.41]){
   box(u,2.883,.589,.927,1.712,.105,oak)
   for(let i=0;i<4;i++){
      let h=2.266+i*.41
      box(u,h,.665,.789,.347,.065,panel)
      box(u,h,.701,.684,.25,.047,i>1?glass:oak)
      box(u,h-.139,.73,.718,.048,.064,'#997956')
   }
   if(Math.abs(u)<1)rail([u*.229,2.73,.79],[u*.229,3.034,.79],.032,'#e7bc6f')
 }
 for(let k=-1;k<2;k++){
    const h=k===0?1.46:1.233
    box(k*.929,3.71+h*.5,.647,.124,h,.104,panel)
 }
 box(0,3.786,.682,3.612,.179,.116,panel)
 box(0,4.362,.682,3,.147,.116,panel)
 for(let [ri,ro,v] of [[1.938,2.049,.76],[2.048,2.162,.917],[2.145,2.379,1.022],[2.366,2.982,1.13]])
    arc(0,spring,v,ri,ro,v-.195,ri>2.35?29:35,ri>2.35?[ashlar,ashlar,stones[1],ashlar,stones[5]]:stones)
 for(let side of [1,-1]){
   for(let k=0;k<4;k++)box(2.512*side,3.103-k*.411,.63,.886,.405,1.022,stones[k+1])
   box(2.576*side,1.018,1.173,.857,2.251,2.103,stone)
   box(2.663*side,1.12,2.498,.76,2.162,1.014,cap)
   box(2.703*side,.697,3.42,.713,1.412,.863,stones[2])
   box(2.712*side,.408,4.348,.677,.696,.99,stones[0])
 }
 const top=(v,d,h)=>{
   let start=m.pos.length
   box(0,(h-.1)*.5,v,4.68,h+.1,d,'#bbab98')
   for(let k=start;k<start+18;k+=3){
     m.col[k]=-19;m.col[k+1]=m.pos[k]/4;m.col[k+2]=m.pos[k+2]/4
   }
 }
 top(1.097,1.242,landing)
 const stair=1.718,step=.327,rise=.164
 for(let k=1;k<=10;k++){
   const h=landing-k*rise,v=stair+(k-.5)*step
   top(v,step,h)
   box(0,h-.038,v+step*.5,4.682,.058,.041,cap)
 }
 for(let u of [-2.12,0,2.12]){
    for(let k=0;k<=10;k++){
      let v=stair+k*step,h=landing-k*rise
      rail([u,h-.068,v],[u,h+.976,v],k%5===0?.051:.023,iron)
      if(k%5===0)m.ball(u,h+.977,v,.067,.094,.067,iron,true)
    }
    for(let d of [.284,.694,.968])rail([u,landing+d,stair],[u,landing-10*rise+d,stair+10*step],d>.9?.041:.022,iron)
 }
 rail([0,5.238,1.023],[0,4.752,1.023],.022,iron)
 m.ball(0,4.743,1.023,.166,.11,.166,iron,true)
 m.ball(0,4.532,1.023,.164,.209,.164,'#f3e3b6',true)
 // Fabric pennants held out from the curved stair turret.
 for(let side of [-1,1]){
    frame(3.54,2.78,side*.54)
    rail([0,4.23,2.83],[0,5.94,4.17],.023,cap)
    for(let j=0;j<8;j++){
       const p=(k,drop)=>[.126*s(.917*k)+drop*.041,5.93-k*.149-drop,4.154-k*.116]
       m.quad(p(j,0),p(j+1,0),p(j+1,.788),p(j,.788),side===1?'#66353d':'#3f667a')
    }
 }
 finish()
}
