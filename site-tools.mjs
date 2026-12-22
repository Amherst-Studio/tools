import glyphs from '../src/school-letters.json' with {type:'json'}
// Tesselate on the three-meter terrain triangles. Curb tops, sidewalk
// joints and paint need the exact same planes as the car contacts.
export function plane(poly,emit,axis=0){
 for(;axis<3;axis++){
  const values=poly.map(p=>axis===2?p[0]+p[1]:p[axis])
  const cut=3*Math.ceil((Math.min(...values)+.00001)/3)
  if(cut>=Math.max(...values)-.00001)continue
  const neg=[],pos=[]
  for(let i=0;i<poly.length;i++){
    const j=(i+1)%poly.length,u=values[i]-cut,v=values[j]-cut,A=poly[i],B=poly[j]
    if(u<=0)neg.push(A)
    if(u>=0)pos.push(A)
    if(u*v<0){
      const t=u/(u-v),p=A.map((a,k)=>a+t*(B[k]-a))
      neg.push(p);pos.push(p)
    }
  }
  plane(neg,emit,axis+1);plane(pos,emit,axis);return
 }
 if(poly.length>2)emit(poly)
}
 // Physical type in the light, with a narrow dark metal return at each edge.
export function raised(m,text,u,y,v,width,h,color,tracking=80){
    const shapes=[...text].map(c=>glyphs.glyphs[c])
    const total=shapes.reduce((d,[adv])=>d+adv+tracking,0)-tracking
    let left=u-width/2
    for(const [advance,tris] of shapes){
      const edges=new Map()
      for(const t of tris){
        let p=[0,2,4].map(i=>[left+t[i]*width/total,y+t[i+1]*h/glyphs.cap,v+.046])
        m.tri(...p,color)
        for(let i=0;i<3;i++){
          const one=p[i],two=p[(i+1)%3],key=one+'|'+two,back=two+'|'+one
          if(edges.has(back))edges.delete(back);else edges.set(key,[one,two])
        }
      }
      for(const [p,q] of edges.values())m.quad(p,[p[0],p[1],v],[q[0],q[1],v],q,'#2c3031')
      left+=width*(advance+tracking)/total
    }
 }
