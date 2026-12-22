// The TOA09 INFRA point is in the original parking survey frame. Its 2025
// registration moves the mesh and its solid together. The 2015 laser has
// shaft returns up to 9.08 m above local pavement. A nominal 30 ft pole,
// mounting hardware, proportions and static drape are interpretations.
import {ShapeUtils,Vector2} from 'three'
import {height} from './graded-height.mjs'

export function wildwoodFlagSolid(packet){
 const markers=packet.context.filter(p=>p.layer==='INFRA'&&p.type==='FLAG_POLE')
 if(markers.length!==1||markers[0].id!==7785||packet.link.id!==7386)
   throw Error('Review Wildwood flag and crossing registration')
 const [u,v]=markers[0].point,[du,dv]=packet.registration.offsetUV
 return [u+du,v+dv,.44,.44]
}

const canvas='#e7e3d6',red='#a53839',blue='#314463',silver='#b9bcbc',grey='#7b8080',brass='#caa154'

// Cut stars from the union to avoid coplanar overlays.
// TownSurface is two-sided. Every star shares all edges with its field.
function banner(m,high){
 const widths=[0,...Array.from({length:10},(_,i)=>(i+1.5)/12),1]
 const rows=[0,...Array.from({length:8},(_,i)=>(i+1.5)/10),1]
 const pitch=1.18/13,union=2.242*.4
 function cloth(x,t){
   // A ruled fabric surface. Its fly drops and twists further than the hoist.
   const a=.28*Math.sin(4.7*x-.3)*x/2.242
   return [.085+.88*x,high-.254-.068*x-.047*x*x-pitch*t*Math.cos(a),
     .08*Math.sin(5*x)+.113*x*Math.sin(3.4*x)+pitch*t*Math.sin(a)]
 }
 const patch=(contour,holes,color)=>{
   const flat=[...contour,...holes.flat()]
   for(const tri of ShapeUtils.triangulateShape(contour,holes))
     m.tri(...tri.map(k=>cloth(flat[k].x,flat[k].y)),color)
 }
 for(let i=0;i<11;i++)for(let j=0;j<9;j++){
   const u=widths[i]*union,v=widths[i+1]*union,t=rows[j]*7,b=rows[j+1]*7
   const rect=[new Vector2(u,t),new Vector2(v,t),new Vector2(v,b),new Vector2(u,b)]
   const split=Math.floor(t)+1
   if(i===10&&split>t&&split<b)rect.splice(2,0,new Vector2(v,split))
   if((i+j)%2){
     if(rect.length>4)patch(rect,[],blue)
     else m.quad(...rect.map(p=>cloth(p.x,p.y)),blue)
     continue
   }
   const star=Array.from({length:10},(_,k)=>{
     const a=k*Math.PI/5,r=k%2?.0108:.0276
     return new Vector2((i+1)*union/12+r*Math.sin(a),(j+1)*.7-r*Math.cos(a)/pitch)
   })
   patch(rect,[star],blue)
   patch(star,[],canvas)
 }
 // Both sides of the canton seam use the same vertices. Zip nine rows
 // on the union edge to seven full stripes one column farther out.
 const seam=Array.from(new Set([...rows.map(r=>r*7),0,1,2,3,4,5,6,7])).sort((a,b)=>a-b)
 const right=i=>union+(2.242-union)*i/12
 for(let j=0;j<13;j++){
   const color=j%2?canvas:red
   if(j>=7)for(let i=0;i<11;i++){
     const a=widths[i]*union,b=widths[i+1]*union
     m.quad(cloth(a,j),cloth(b,j),cloth(b,j+1),cloth(a,j+1),color)
   }
   for(let i=0;i<12;i++){
     const a=right(i),b=right(i+1)
     if(j<7&&i===0){
       const levels=seam.filter(v=>v>=j&&v<=j+1)
       m.tri(cloth(a,j),cloth(b,j),cloth(b,j+1),color)
       for(let n=1;n<levels.length;n++)
         m.tri(cloth(a,levels[n-1]),cloth(b,j+1),cloth(a,levels[n]),color)
     }else m.quad(cloth(a,j),cloth(b,j),cloth(b,j+1),cloth(a,j+1),color)
   }
 }
}

export function wildwoodFlag(m,{world,a},packet,walkLift){
 const [u,v,d]=wildwoodFlagSolid(packet),[x,z]=world(u,v)
 if(!Number.isFinite(walkLift))throw Error('Wildwood flag requires the walk 7386 surface offset')
 const y=height(x,z)+walkLift,high=9.144
 m.frame(x,y,z,a)
 const stem=(lo,hi,r,s,col,n=12)=>m.rod([0,lo,0],[0,hi,0],r,s,col,n)
 // Buried base and beveled shoe cover the slope under the whole foot.
 stem(-.09,.124,d/2,d/2,'#0000ff',16)
 stem(.124,.15,d/2,.196,'#aba395',16)
 stem(.15,.164,.196,.147,'#0000ff',16)
 stem(.164,.195,.147,.142,grey,16)
 stem(.195,.225,.142,.077,silver,16)
 stem(.225,high-.058,.077,.039,'#cbcdca',16)
 stem(high-.058,high-.055,.039,.054,grey,16)
 stem(high-.055,high,.054,.054,grey,16)
 m.ball(0,high+.048,0,.076,.076,.076,brass,true)
 // A small cleat, raised eye and halyard join the draped header to the pole.
 m.box(.079,1.23,0,.027,.202,.053,grey)
 m.rod([.104,1.098,0],[.104,1.362,0],.014,.014,silver)
 m.rod([.089,1.24,0],[.086,high-.034,0],.005,.005,canvas,5)
 m.rod([.034,high-.034,0],[.09,high-.034,0],.018,.018,grey)
 for(const h of [high-.254,high-1.434])m.rod([.037,h,0],[.089,h,0],.009,.009,brass)
 banner(m,high)
 m.frame()
}
