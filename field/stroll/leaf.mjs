// Local +u follows the petiole toward the blade tip. Each outline is one
// half of the margin. Narrow sinuses and longer teeth separate the lobes.
// In the oak, two rib stations share an extra panel beneath the middle cut.
const maple=[[-.575,0],[-.74,.45],[-.46,.35],[-.41,.70],[-.24,.618],
 [.11,.903],[.12,.671],[.29,.708],[.13,.295],[.646,.405],[.544,.205],[.978,0]]
const oak=[[-.688,0],[-.54,.268],[-.38,.186],[-.255,.434],[-.041,.361],
 [.113,.182],[.195,.51],[.48,.385],[.483,.204],[.756,.261],[.965,0]]
const birch=[[-.695,0],[-.595,.27],[-.333,.491],[-.09,.596],
 [-.038,.52],[.18,.523],[.398,.34],[.564,.321],[.963,0]]
// Muted shade, body, vein-facing facets and dried stalk. Colours are sRGB.
// Short constant palettes allow Model to reuse the same linear colour cache.
const tones=[
 ['#8a452e','#9f5032','#ae6039','#775238'],
 ['#974736','#ac5036','#b95c41','#704630'],
 ['#895122','#995d29','#ae7136','#785033'],
 ['#966428','#af7935','#bd893e','#7c5732'],
 ['#7b472d','#915732','#9c633e','#69412a'],
 ['#8d6c32','#9e7c3a','#b18e45','#70522f'],
 ['#73513c','#845f46','#946f53','#624431'],
 ['#805238','#956341','#a8734b','#69513c'],
 ['#7b6034','#886c3e','#99794b','#675038'],
 ['#68623a','#786d3d','#897d47','#615132']
]
export function leaf(m,x,z,t,radius,random,yAt){
 const f=random(),outline=f<.50?maple:f<.82?oak:birch
 const rgb=tones[Math.min(9,Math.floor((outline===oak?3:0)+random()*(outline===maple?8:outline===oak?7:10)))]
 const c=radius*Math.cos(t),s=radius*Math.sin(t)
 const width=.83+.16*random(),skew=(random()-.5)*.108
 const dry=random(),curl=.05+.185*dry
 const ridge=.022+.056*random(),tip=.022+.14*random()
 const warm=random()<.5?1:-1
 // Keep the central crease low on cupped leaves. On flatter blades the
 // ridge sits higher than either side. The point and stalk bend separately.
 function vertex(u,v,lift){
   const X=x+c*u-s*v,Z=z+s*u+c*v
   return [X,yAt(X,Z)+.0021+radius*lift,Z]
 }
 const foot=vertex(outline[0][0],0,.013)
 const nose=vertex(outline[outline.length-1][0],0,tip)
 const mid=vertex(outline===oak?-.31:-.25,0,ridge)
 const second=outline===oak?vertex(.356,0,ridge*.72+tip*.21):null
 let count=0
 for(const side of [-1,1]){
   let rib=mid,prev=foot
   const scale=side*width*(.91+.09*random()),cup=curl*(.37+.63*random())
   const lit=side===warm
   for(let i=1;i<outline.length;i++){
     const [u,v]=outline[i],lateral=v*scale
     const lift=cup*v*v+tip*Math.max(0,u)**2+.024*random()
     const p=i===outline.length-1?nose:vertex(u+lateral*skew,lateral,lift)
     const face=random()<.68?1:lit?2:0
     if(side>0)m.tri(rib,prev,p,rgb[face])
     else m.tri(rib,p,prev,rgb[face])
     count++
     if(second&&i===5){
       if(side>0)m.tri(rib,p,second,rgb[lit?2:1])
       else m.tri(rib,second,p,rgb[lit?2:1])
       count++
       rib=second
     }
     prev=p
   }
 }
 if(random()<.43){
   const lean=(random()-.5)*.18,bend=.004+random()*.032
   const u=outline[0][0]
   const a=vertex(u,-.021,.013),b=vertex(u,.021,.013)
   const d=vertex(-.968,lean-.012,bend),e=vertex(-.968,lean+.012,bend)
   m.tri(d,e,b,rgb[3])
   m.tri(d,b,a,rgb[3])
   count+=2
 }
 return count
}
