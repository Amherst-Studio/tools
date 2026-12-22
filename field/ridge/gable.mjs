// Restore the original five-lath air vent on the new surveyed street gable.
// The vent and projection are inferred trim. No glazing or new roof faces.
export function gable(m,record,roof){
 m.frame(record.x,record.base,record.z,record.yaw)
 const [a,,b]=roof.planes.mainNorth,[c,,d]=roof.planes.mainSouth
 const ridge=(d-b)/(a-c),peak=a*ridge+b
 const wall=u=>8.3400861+.1240575*Math.max(0,Math.min(1,(u-5.915418)/6.1838867))
 const trim='#e8e4d7',ivory='#f6f1e4',shade='#a39d91',lead='#585753'
 // Follow both pitches and the shallow step in the south facade. At
 // the outer sashes the fascia projects clear of the existing headers.
 const profile=[[-.169,0],[-.169,.18],[-.154,.196],[-.036,.196],
                [-.026,.21],[-.005,.21],[0,.196],[0,0]]
 const tint=[shade,'#c7c0b3',trim,ivory,lead,'#89877f','#64645e',shade]
 let last
 for(const u of [-.70795,.13,.34,ridge,5.915418,11.26,11.42,12.0993,12.36645]){
   const h=Math.min(a*u+b,c*u+d),rear=u<.2||u>11.3?.14:.009
   const row=profile.map(([dy,z])=>[u,h+dy,wall(u)+(z||rear)])
   if(last)for(let j=0;j<row.length;j++){
     const n=(j+1)%row.length
     m.quad(last[j],row[j],row[n],last[n],tint[j])
   }
   if(!last||u===12.36645)for(let j=1;j<row.length-1;j++)
     m.tri(row[0],row[j+(last?1:0)],row[j+(last?0:1)],trim)
   last=row
 }
 const center=peak-1.077,v=wall(ridge)
 const pt=(x,y,z)=>[ridge+x,center+y,v+z]
 const ring=(w,h,z)=>[pt(-w,-h,z),pt(w,-h,z),pt(w,h,z),pt(-w,h,z)]
 m.quad(...ring(.302,.302,.022),'#24292b')
 last=null
 for(const [w,h,z,col] of [[.355,.3555,.006],[.355,.3555,.108,shade],
      [.343,.3435,.12,ivory],[.288,.293,.12,trim],[.28,.285,.11,shade],[.28,.285,.018,lead]]){
   const row=ring(w,h,z)
   if(last)for(let j=0;j<4;j++)m.quad(last[j],last[(j+1)%4],row[(j+1)%4],row[j],col)
   last=row
 }
 for(let i=-2;i<=2;i++){
   const y=i*.099
   const blade=x=>[pt(x,y-.033,.107),pt(x,y-.018,.107),pt(x,y+.029,.044),pt(x,y+.014,.044)]
   const l=blade(-.281),r=blade(.281)
   for(let j=0;j<4;j++)m.quad(l[j],r[j],r[(j+1)%4],l[(j+1)%4],j===1?trim:j===0?ivory:shade)
 }
 return m.frame()
}
