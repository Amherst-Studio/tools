// Architectural trim is original. Only the wall, roof and stair extents
// come from the surveys. Use the siding atlas for both near and far meshes.
import {pane} from './loop-detail.mjs'
const iron='#373b3b',bronze='#776141',parge='#89857b',grey='#868379'
export function garageWing(m,h,tile,trim,accent,ground,surface){
 const {part,angle}=h.annex
 const [l,t,r,b,axis,mid,peak,slope]=part
 if(axis!==1||!(mid>l&&mid<r))throw Error('Emily Lane roof orientation')
 const a=Math.cos(angle),s=Math.sin(angle),grade=(x,z)=>ground(a*x-s*z,s*x+a*z)
 const rise=x=>peak-slope*Math.abs(x-mid)
 const {u,v,width}=h.drive.surface.bay
 if(Math.abs(v-b)>.001)throw Error('Garage sill')
 const draw=(p,roof=false)=>surface(m,p,-1,([x,y,z])=>roof?
   [(tile[0]+.50+(z-(t+b)*.5)/15)*.25,(tile[1]+.475-Math.abs(x-mid)*.074)*.25]:
   [(tile[0]+.50+(x+z-mid-(b+t)*.5)/21)*.25,(tile[1]+.51+Math.max(y,0)*.066)*.25])
 m.frame(h.x,h.base,h.z,h.yaw+angle)
 const floor=grade(u,b)
 for(const z of [t,b]){
   const d=z===b?1:-1
   for(const [x,y]of [[l,mid],[mid,r]]){
     const f=[[x,-.12,z],[y,-.12,z],[y,rise(y),z],[x,rise(x),z]]
     draw(d>0?f:f.reverse())
   }
   m.box((l+r)*.5,-.035,z,r-l,.54,.11,parge)
   for(const x of [l,r]){
     m.rod([x,rise(x)-.19,z+.24*d],[mid,peak-.08,z+.24*d],.142,.134,trim,4)
     m.rod([x,rise(x)-.02,z+.255*d],[mid,peak+.034,z+.255*d],.055,.05,iron,6)
   }
 }
 for(const x of [l,r]){
   const d=x===l?-1:1
   const f=[[x,-.15,b],[x,-.15,t],[x,rise(x),t],[x,rise(x),b]]
   draw(d>0?f:f.reverse())
   m.box(x,-.04,(b+t)*.5,.096,.61,b-t,parge)
   for(const z of [t,b])m.box(x,rise(x)/2,z,.173,rise(x),.197,trim)
   const e=x+d*.33,y=rise(e)
   const p=[[mid,peak,t-.29],[mid,peak,b+.29],[e,y,b+.29],[e,y,t-.29]]
   draw(d>0?p:p.reverse(),true)
   m.box(e,y-.097,(t+b)/2,.117,.183,b-t+.61,trim)
   m.box(e+d*.057,y-.024,(t+b)/2,.11,.072,b-t+.61,iron)
   m.rod([e,y,b-.16],[x+.11*d,.12,b-.16],.059,.056,trim,6)
 }
 m.box(mid,peak-.011,(t+b)/2,.138,.112,b-t+.64,iron)
 // Pair of overhead doors with divided lights, steel handles and a center pier.
 const span=width/2-.142,y=floor+1.14
 m.box(u,y-.16,v+.025,width+.42,2.95,.224,trim)
 for(let d of [-1,1]){
    const x=u+d*(width*.25+.062)
    m.box(x,y-.09,v+.141,span+.07,2.52,.062,iron)
    for(let row=0;row<4;row++){
      const y0=floor+.271+.569*row
      m.box(x,y0,v+.18,span,.554,.043,trim)
      for(let j=-1;j<=1;j++){
        const a=x+j*span/3
        if(row===3){
           pane(m,a,y0,v+.202,span/3-.097,.364)
           m.box(a,y0,v+.228,.043,.37,.042,trim)
        }else{
           m.box(a,y0,v+.207,span/3-.104,.435,.019,'#aba99c')
           m.box(a,y0,v+.222,span/3-.154,.378,.026,'#dbd7c9')
        }
      }
    }
    for(let n of [-1,1])m.box(x+.143*n,y-.24,v+.261,.049,.229,.048,iron)
    m.box(x,floor-.046,v+.18,span,.137,.068,iron)
 }
 for(let x of [u-width*.5-.38,u,u+width*.5+.38]){
   m.box(x,y+.983,v+.259,.189,.392,.208,iron)
   m.box(x,y+.973,v+.277,.166,.269,.22,'#e4cda2')
   m.rod([x,y+1.17,v+.253],[x,y+1.3,v+.253],.188,.032,iron,4)
 }
 m.box(u,floor+2.54,v+.166,width+.52,.192,.394,trim)
 for(let x of [mid-.49,mid+.49]){
   m.box(x,4.26,v+.069,.992,1.27,.174,trim)
   pane(m,x,4.26,v+.161,.804,1.08)
   m.box(x,4.26,v+.18,.055,1.136,.047,trim)
   m.box(x,4.26,v+.18,.826,.092,.048,trim)
   for(const y0 of [4,4.52])m.box(x,y0,v+.178,.816,.032,.047,trim)
 }
 m.box(mid,3.59,v+.106,2.17,.112,.27,trim)
 m.box(mid,4.94,v+.09,2.13,.152,.23,trim)
 for(let d of [-1,1])m.box(mid+1.157*d,4.26,v+.042,.274,1.24,.136,accent)
}

export function cherryStoop(m,y,v,trim,accent){
 // Structure 7745 faces away from the garage on the uphill side.
 const u=-6.22,z=v+.17
 for(let j=0;j<3;j++){
   const w=3.07-.17*(2-j),center=v+.161+j*.294,cap=y+.363-.131*j
   // Bury the riser and seat the slab 12 mm into it.
   const bottom=y-.32,top=cap-.034+.012
   m.box(u,(bottom+top)/2,center,w,top-bottom,.303,parge)
   const first=m.pos.length
   m.box(u,cap,center,w+.042,.068,.318,'#ada696')
   // Model.box emits its upward pair first. Only those triangles form
   // walkable concrete, using the same projection as the campus stairs.
   for(let i=first;i<first+18;i+=3){
     m.col[i]=-6;m.col[i+1]=m.pos[i]/2.11;m.col[i+2]=m.pos[i+2]/2.11
   }
 }
 const q=y+.37
 m.box(u,q+1.12,v+.039,2.11,2.34,.163,trim)
 m.box(u,q+1.09,z,1.11,2.213,.185,accent)
 for(const d of [-1,1]){
    for(const b of [.35,.988,1.757]){
      m.box(u+.252*d,q+b,v+.282,.421,b>1?.682:.494,.055,'#363934')
      m.box(u+.252*d,q+b,v+.312,.362,b>1?.607:.431,.03,accent)
    }
    const x=u+.791*d
    pane(m,x,q+1.29,v+.148,.278,1.633)
    for(let n=0;n<5;n++)m.box(x,q+.505+n*.393,v+.188,.3,.045,.083,trim)
    m.box(u+1.154*d,q+1.76,z,.176,.39,.206,iron)
    m.box(u+1.154*d,q+1.76,z+.11,.108,.246,.043,'#dfcc9e')
    m.box(u+.964*d,q+1.117,v+.176,.133,2.237,.176,trim)
    m.rod([u+1.298*d,q+.795,v+.16],[u+1.298*d,y+.843,v+.911],.042,.042,iron,7)
    for(let j=0;j<3;j++)m.box(u+1.298*d,q+.38-.132*j,z+.324*j,.048,.829,.048,iron)
 }
 m.box(u+.413,q+.966,v+.357,.098,.223,.077,bronze)
 m.box(u,q+2.36,v+.138,2.3,.182,.362,trim)
 m.tri([u-1.34,q+2.455,v+.258],[u+1.34,q+2.455,v+.258],[u,q+2.942,v+.258],trim)
 for(let d of [-1,1])m.rod([u+1.39*d,q+2.426,v+.28],[u,q+2.973,v+.28],.088,.088,trim,4)
}
