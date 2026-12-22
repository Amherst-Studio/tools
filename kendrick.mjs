// Two site-specific exteriors. Dimensions are in metres. Use the same
// building polygons as the collision layer. No photo textures or logos.
import {height} from './graded-height.mjs'
import {raised} from './site-tools.mjs'
import {random} from '../src/geo.js'

export const replacedInstance=(id,x,z)=>(id===43&&x===-313.5&&z===992.8)||(id===34&&x===-318.7&&z===923.1)
const aluminum='#b1b2ad',metal='#464849',rim='#d0cec1',iron='#2c2e30',deep='#1e2324'
function panel(m,x,y,z,w,h,slot,u=0,v=0,W=w/2.5,H=h/2.5){
 const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2
 for(const [a,b0,i,j] of [[l,b,u,v],[r,b,u+W,v],[r,t,u+W,v+H],[r,t,u+W,v+H],[l,t,u,v+H],[l,b,u,v]]){
   m.pos.push(...m.point(a,b0,z));m.col.push(slot,i,j)
 }
}
function brick(m,x,b,t,v,w){
 panel(m,x,(b+t)/2,v,w,t-b,-15,(x-w/2)/2.34,b/2.34,w/2.34,(t-b)/2.34)
}
function pane(m,x,b,t,z,w,key,shop=false){
 panel(m,x,(t+b)/2,z,w,t-b,shop?-4:-8,key+.008,0,shop?0:.984,shop?t-b:1)
}
function jamb(m,x,b,t,z,w,key,shop=false,split=false){
 // Shadow return, reveal and sill, with glass set behind the two rails.
 const h=t-b,y=(b+t)*.5
 m.box(x,y,z-.06,w+.112,h+.102,.154,deep)
 pane(m,x,b,t,z+.028,w,key,shop)
 const color=shop?metal:iron
 for(const s of [-1,1])m.box(x+s*w/2,y,z+.061,.057,h,.112,color)
 if(split)m.box(x,y,z+.062,.075,h,.126,color)
 if(shop)m.box(x,t-.78,z+.069,w,.055,.094,color)
 m.box(x,b-.055,z+.107,w+.133,.087,.247,shop?rim:metal)
}
function building(m,poly){
 const base=-7.99,roof=17.5
 const pts=Array.from({length:5},(_,i)=>poly.slice(i*2,i*2+2))
 const rnd=random(115)
 const heights=[4.02,7.24,10.46,13.68,16.99]
 for(let k=0;k<5;k++){
   const [x,z]=pts[k],[u,v]=pts[(k+1)%5],L=Math.hypot(u-x,v-z)
   m.frame(u,base,v,Math.atan2(z-v,x-u))
   const street=k<=2,tip=k===1
   // North glazing turns the clipped point of the triangular parcel.
   // A second full-height brick wing faces the lower end of Triangle.
   const ext=k===2?5.2:k===0?1.46:0,back=k===2?22.3:0
   const l=k===0?ext:0,r=k===2?L-ext:L
   const length=r-l,main=(l+r)/2
   const brickTop=street?13.93:17.18
   if(!tip)brick(m,main,-.8,brickTop,0,length+.03)
   m.box(L/2,1.54,-.247,L+.03,4.65,.402,'#716960')
   m.box(L/2,roof-.302,-.22,L+.07,.595,.485,aluminum)
   m.box(L/2,roof,-.193,L+.107,.104,.54,metal)
   if(!street){
     const n=Math.floor(L/4.06)
     for(let f=0;f<4;f++)for(let j=0;j<n;j++)
       jamb(m,L*(j+.5)/n,heights[f]+.51,heights[f]+2.62,.025,1.51,92+f*n+j)
     continue
   }
   if(!tip){
     const bays=k===2?15:9,step=length/bays
     m.box(main,.08,.046,length,.69,.182,'#a69c86')
     for(let f=0;f<4;f++){
       const b=heights[f],h=heights[f+1]-b
       const crown=f===3
       if(crown){
         m.box(main,b+h/2,-.107,length,h+.12,.244,aluminum)
         if(back>0)brick(m,back/2,b,17.33,.043,back)
       }
       for(let i=0;i<bays;i++){
         const x=l+(i+.5)*step,end=back>0&&x<back
         const silver=crown&&!end
         const w=step*(silver?.804:crown?.721:i%4===1?.565:.46)
         const y=b+(silver?.196:.514),t=b+h-(silver?.383:.463)
         jamb(m,x,y,t,.103,w,124+Math.floor(63*rnd()),false,crown||i%4===1)
         if(silver)m.box(x,t-.157,.177,w-.04,.31,.067,'#67696a')
         if(i%4===1&&!crown){
            m.box(x,y+.89,.249,w,.049,.065,iron)
            for(let j=1;j<10;j++)m.box(x+w*(j/10-.5),y+.415,.245,.017,.87,.023,metal)
         }
       }
     }
     const units=k===0?5:8
     for(let j=0;j<units;j++){
        const w=length/units,x=l+(j+.5)*w
        const n=j%3===1?4:3,d=(w-.616)/n
        for(let i=0;i<n;i++){
           const p=x+(i+.5-n/2)*d,door=i===1&&j%2
           jamb(m,p,door?.197:.436,3.435,.04,d-.053,1001+j*7+i,true)
           if(door)m.box(p+.37,1.34,.21,.048,1.08,.084,aluminum)
        }
        const pier=l+j*w+.185
        m.box(pier,2,.157,.374,4,.327,'#7e4938')
        brick(m,pier,.03,4.06,.329,.381)
        if(j%3!==0||k===0){
           m.box(x,3.489,.752,w-.24,.09,1.524,'#736e65')
           m.box(x,3.481,1.534,w-.24,.113,.052,'#abb0aa')
           for(const s of [-1,1])m.rod([x+s*w*.31,3.97,.181],[x+s*w*.31,3.52,1.39],.019,.019,metal)
        }
     }
     if(back>0){
        m.box(back,10.46,.096,1.264,13.52,.25,'#abacaa')
        for(let i=0;i<4;i++)jamb(m,back,heights[i]+.22,heights[i+1]-.184,.239,.787,187+i)
     }
   }
   if(tip||ext>0){
      const w=tip?L:ext,offset=k===2?r:0,p=offset+w/2
      const n=tip?3:k===2?3:1
      m.box(p,10.22,-.078,w+.051,13.78,.486,aluminum)
      for(let f=0;f<5;f++){
         const b=f===0?.265:heights[f-1]+.096,t=heights[f]-.57
         for(let j=0;j<n;j++){
            const d=(w-.305)/n
            jamb(m,offset+.151+(j+.5)*d,b,t,.196,d-.084,231+f*n+j,!f)
         }
         m.box(p,t+.291,.122,w+.072,.55,.245,aluminum)
         m.box(p,t+.556,.261,w+.069,.043,.041,'#54595c')
      }
   }
 }
 m.frame()
 for(let i=1;i<4;i++){
   for(let k of [0,i+1,i]){
      const [x,z]=pts[k]
      m.pos.push(x,base+roof-.242,z);m.col.push(-23,x/4,z/4)
   }
 }
 m.frame(-324,base+roof-.188,995,.143)
 m.box(0,.74,0,9.64,1.5,6.7,'#b1b1a6')
 m.box(0,1.56,0,9.89,.134,6.9,'#d2ccbb')
 for(let i=0;i<5;i++){
   m.box(i*1.81-3.5,.37,5.06,1.52,.86,1.7,'#837f78')
   m.rod([i*1.81-3.5,.78,5.06],[i*1.81-3.5,.83,5.06],.613,.613,iron,10)
 }
 m.frame()
}
function bank(m){
 const x=-318.7,z=923.1,ground=height(x,z)+.128,r=.362
 const paint='#ddd9ca',red='#a84934'
 for(let i=0;i<4;i++){
   const a=r+i*Math.PI/2,w=i%2?7.9:6.3,d=i%2?3.15:3.95
   m.frame(x-Math.sin(a)*d,ground,z+Math.cos(a)*d,a)
   brick(m,0,-.54,3.34,0,w+.008)
   for(let s of [-1,1])m.box(s*(w/2-.146),1.61,.051,.235,3.41,.186,paint)
   m.box(0,.106,.053,w+.11,.272,.132,'#9a9382')
   m.box(0,3.156,.084,w+.29,.268,.233,paint)
   m.box(0,3.419,.162,w+.61,.211,.347,'#ede7d1')
   if(i===0||i===3){
      for(let offset of i===0?[-1.196,1.196]:[-.724]){
        m.box(offset,1.356,.098,1.867,2.49,.235,paint)
        m.box(offset,1.32,.225,1.629,2.36,.164,'#263747')
        m.box(offset,1.28,.376,1.224,1.721,.254,'#707578')
        m.box(offset,1.549,.504,.843,.562,.132,'#131d23')
        m.box(offset,1.55,.577,.654,.407,.026,'#376787')
        m.box(offset,1.127,.546,.839,.11,.379,'#a7a99f')
        m.box(offset,.845,.508,.637,.068,.039,'#141b1f')
        m.box(offset,2.312,.347,1.45,.159,.115,'#d9d7c9')
        for(let s of [-1,1]){
           m.rod([offset+s*.841,-.12,.922],[offset+s*.841,.832,.922],.081,.081,metal,9)
           m.ball(offset+s*.841,.834,.922,.08,.08,.08,metal)
        }
      }
      m.box(0,2.843,.579,4.97,.126,1.32,metal)
      m.box(0,3.124,.254,2.325,.47,.083,'#263851')
      raised(m,'ATM',0,2.994,.303,1.07,.264,'#eae6dc')
   }else{
      for(let j=-1;j<=1;j++){
         const p=j*(w-.46)/3
         m.box(p,1.82,.082,1.37,1.92,.183,paint)
         jamb(m,p,.95,2.684,.208,1.124,540+j,true,true)
      }
   }
   m.box(0,3.25,.184,w+.388,.354,.157,'#a93929')
   if(i%2===0){
     m.tri([-3.43,3.52,.093],[3.43,3.52,.093],[0,5.27,.093],'#766054')
     for(let sign of [-1,1]){
       m.rod([sign*3.49,3.505,.125],[0,5.341,.125],.109,.109,paint,4)
       m.rod([sign*3.49,3.505,.33],[0,5.341,.33],.074,.074,paint,4)
     }
     for(let j=-8;j<=8;j++){
        const h=(9-Math.abs(j))*.181
        m.box(.345*j,3.555+h*.5,.101,.036,h,.062,'#655143')
     }
   }
 }
 m.frame(x,ground,z,r)
 for(let s of [-1,1]){
   const a=[3.57*s,3.515,-4.317],b=[3.57*s,3.515,4.317],c=[0,5.37,4.317],d=[0,5.37,-4.317]
   m.quad(...(s===1?[a,b,c,d]:[d,c,b,a]),red)
   for(let j=-11;j<=11;j++){
     const v=.381*j
     m.rod([s*3.574,3.53,v],[0,5.394,v],.022,.022,'#cd7058',5)
   }
 }
 m.rod([0,5.37,-4.355],[0,5.37,4.355],.074,.074,'#883324')
 m.box(0,5.586,-.68,1.39,1.678,1.39,paint)
 m.box(0,6.331,-.68,1.57,.162,1.57,'#aca392')
 for(let i=0;i<4;i++){
   m.frame(x+.68*Math.sin(r),ground,z-.68*Math.cos(r),r+i*Math.PI/2)
   m.box(0,5.829,.707,.977,.728,.057,'#605a52')
   for(let j=0;j<8;j++)m.box(0,5.527+.086*j,.764,1.044,.046,.086,'#d1c6b3')
   m.tri([-.847,6.419,.847],[.847,6.419,.847],[0,7.494,0],red)
   m.rod([-.85,6.411,.85],[0,7.5,0],.029,.029,'#da815b')
 }
 m.ball(0,7.519,0,.089,.117,.089,'#aa803c')
 m.frame()
}
export function landmarksAtTriangle(key,meta,m){
 if(key!=='-3,6')return
 const remove=meta[0].filter(row=>replacedInstance(row[0],row[1],row[3]))
 const shape=meta[1].find(([x,z])=>x===-313.5&&z===992.8)
 if(remove.length!==2||shape?.[5].length!==10)throw Error('Review Triangle buildings')
 meta[0]=meta[0].filter(row=>!remove.includes(row))
 building(m,shape[5]);bank(m)
}
