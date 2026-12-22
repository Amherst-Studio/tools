import {driveCenter} from './wildwood-drive.mjs'
// Painted symbols follow the axes of their lanes. Dimensions and placement
// are reconstructed from the 2011 school plans and 2025 aerial traces.
export function schoolPaint(stripe,graphic){
 approaches(stripe)
 function bike(x,z,angle){
    const s=Math.sin(angle),c=Math.cos(angle),p=(w,l)=>[x+c*l-s*w,z+s*l+c*w]
    // Plan-view thermoplastic bicycle and travel arrow. Stretch the rider
    // in the direction of travel to compensate for grazing view angles.
    const line=(a,b,w=.088)=>stripe(p(...a),p(...b),w)
    for(const u of [-.27,.27]){
       let last
       for(let k=0;k<=16;k++){
         const t=k*Math.PI/8,next=p(u+.158*Math.cos(t),.06+.326*Math.sin(t))
         if(last)stripe(last,next,.063)
         last=next
       }
    }
    for(const [a,b]of [
      [[-.27,.06],[-.126,.511]],[[-.126,.511],[.021,.06]],[[.021,.06],[-.27,.06]],
      [[.021,.06],[.17,.483]],[[.17,.483],[-.126,.511]],[[.27,.06],[.127,.675]],
      [[.127,.675],[.23,.675]],[[-.19,.573],[-.064,.573]]
    ])line(a,b,.065)
    line([0,.946],[0,2.08],.139)
    graphic([p(-.285,1.76),p(0,2.57),p(.285,1.76)],0)
 }
 // The Strong St section is separate from the narrower residential
 // streets. Keep arrows off the intersection and the Wildwood Lane mouth.
 for(const [x,z,t]of [[-131.5,193.7,.093],[-88.1,197.7,.068],[-24.5,202.85,.069],
     [-5.3,197.27,3.208],[-65.5,192.86,3.207],[-120.2,188.18,3.236]])bike(x,z,t)
 for(const z of [222.3,267.8]){
   const x=driveCenter(z)
   for(const hand of [-1,1])bike(x+hand*3.795,z,1.6412+(hand===1?Math.PI:0))
 }
 const pos=(z,dx)=>[driveCenter(z)+dx,z]
 for(const side of [-1,1]){
   let last=210.6
   for(let z of [215.6,225,263,285.6]){
     stripe(pos(last,side*.125),pos(z,side*.125),.103,1)
     stripe(pos(last,side*3.05),pos(z,side*3.05),.115)
     last=z
   }
 }
 // Increasingly close transverse lines lead into a pair of chevrons
 // beside the existing marked crossing. Leave a gap at the side drive.
 for(let [j,z]of [281.9,288.6,294.2,298.58,301.97].entries()){
   stripe(pos(z,-2.51),pos(z,-.55),.092+j*.039)
 }
 // The worn Vs point toward the table. Their centres differ across the
 // drive. Estimate arm length from the grade break and retain 228 mm paint.
 // The shared mitre is split so no stacked triangles remain at the tips.
 const c=1/Math.hypot(1,.073),s=.073*c
 for(const [dir,u]of [[-1,-1.18],[1,2.19]]){
   const p=(a,b)=>[41.041+c*a-s*b*dir,307.587+s*a+c*b*dir]
   const span=.73,run=1.32,w=.114*Math.hypot(span,run)/span
   for(const sign of [-1,1]){
      const a=u+sign*span
      graphic([p(u,1.84-w),p(a,3.16-w),p(a,3.16+w),p(u,1.84+w)],0)
   }
 }
 // Short link from the back of the bus parking row to the sidewalk.
 const a=[275.65,525.44],b=[283.04,528.97]
 for(const [x,z]of [a,b])stripe([x-1.31,z+.61],[x+1.31,z-.61],.14)
 for(const side of [-1,1])stripe([a[0]-side*1.31,a[1]+side*.61],[b[0]-side*1.31,b[1]+side*.61],.144)
}

// Sheet 11 places PED before XING on both East Pleasant approaches.
// Original strokes, stretched in the direction of travel for a low camera.
function approaches(stripe){
 const glyphs={
   P:[[[0,0],[0,1],[.73,1],[1,.935],[1,.59],[.73,.525],[0,.525]]],
   E:[[[1,0],[0,0],[0,1],[1,1]],[[0,.51],[.85,.51]]],
   D:[[[0,0],[0,1],[.58,1],[.87,.93],[1,.79],[1,.21],[.87,.07],[.58,0],[0,0]]],
   X:[[[0,0],[1,1]],[[0,1],[1,0]]],
   I:[[[.5,0],[.5,1]],[[.15,0],[.85,0]],[[.15,1],[.85,1]]],
   N:[[[0,0],[0,1],[1,0],[1,1]]],
   G:[[[1,.81],[1,.91],[.76,1],[.23,1],[0,.91],[0,.09],[.23,0],[.76,0],[1,.09],[1,.46],[.54,.46]]]
 }
 for(const [z,sign,text] of [[156,1,'PED'],[175,1,'XING'],[243,-1,'PED'],[225,-1,'XING']]){
    const slope=sign>0?-5/43.7:-12.6/109.8
    const cx=sign>0?-160.3+(z-187.1)*slope:-161.7+(z-197.6)*slope
    const dz=sign/Math.hypot(1,slope),dx=slope*dz
    for(let i=0;i<text.length;i++)for(const points of glyphs[text[i]]){
       const map=([x,y])=>{
          const w=1.76+(i-(text.length-1)/2)*.635+(x-.5)*.403,f=(y-.5)*2.32
          return [cx+dx*f-dz*w,z+dz*f+dx*w]
       }
       for(let j=1;j<points.length;j++){
          const a=map(points[j-1]),b=map(points[j])
          const du=b[0]-a[0],dv=b[1]-a[1],m=.042/Math.hypot(du,dv)
          stripe([a[0]-du*m,a[1]-dv*m],[b[0]+du*m,b[1]+dv*m],.104)
       }
    }
 }
}
