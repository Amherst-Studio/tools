// Interpretive, painted skirt at the drive end of the porch. The two
// panels continue the front lattice motif inside walls 1405 and 1406.
// Unit axes are x toward Cherry Lane, y up and z out toward the drive.
export function trellis(m){
 const a=-2.851
 m.frame(662,-12.367,-1016,a)
 m.frame(...m.point(-6.45,0,4.66),a+Math.PI/2)
 const pearl='#e4dbca',trim='#d4cabb',wood='#c5b69e',shade='#ab9f8b'
 const box=(...args)=>m.box(...args)
 // Two sets of 34 mm sawn laths sit on separate planes. Both ends of
 // each cut terminate behind the face frame without crossing its outer edge.
 for(const cx of [.624,1.761]){
   const cy=-.095,half=.536,rise=.302
   for(const d of [-1,1])for(let i=-5;i<=5;i++){
     const intercept=.162*i
     const lo=Math.max(-half,-rise-intercept),hi=Math.min(half,rise-intercept)
     const u=cx+(lo+hi)/2,y=cy+d*((lo+hi)/2+intercept)
     const dy=.017/Math.SQRT2,z=d<0?.013:.026
     const ends=t=>[u+t,y+t*d,z]
     const row=(t,k)=>ends(t).map((c,j)=>c+k*[-d*dy,dy,0][j])
     const w=(hi-lo)/2
     const back=[row(-w,-1),row(w,-1),row(w,1),row(-w,1)]
     const front=back.map(([x,y,z])=>[x,y,z+.011])
     m.quad(...front,d<0?shade:wood)
     for(let j=0;j<4;j++){
       const k=(j+1)%4
       m.quad(back[j],back[k],front[k],front[j],j===2?trim:shade)
     }
   }
 }
 for(const x of [.056,1.1925,2.329]){
   box(x,-.095,.023,.081,.536,.048,trim)
   box(x,-.095,.053,.074,.541,.017,pearl)
 }
 for(const y of [-.401,.211]){
   box(1.1925,y,.023,2.352,.076,.048,trim)
   box(1.1925,y,.056,2.352,.071,.018,pearl)
 }
 box(1.1925,.2655,.035,2.356,.033,.072,'#f3eddf')
 box(1.1925,.284,.045,2.361,.016,.089,trim)
 return m.frame()
}
