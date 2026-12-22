// Shared by the street mesh bake and the far district simplifier.
import * as T from 'three'
import {project,random} from '../src/geo.js'
import {rooftop} from './rooftops.mjs'
import map from './map-native.mjs'
const brick='#ff00ff',stone='#00ff00',glass='#ffff00',trim='#c7bca2',shade='#393739'
const awnings=['#253e39','#783734','#28394b','#9e774b','#4d5048','#46313e']
const roads=[]
for(const [,type,p] of map.roads){
 if(type<1)continue
 for(let j=2;j<p.length;j+=2)if(p[j]>-950&&p[j]<160&&p[j+1]>780&&p[j+1]<2360)
  roads.push([{x:p[j-2],z:p[j-1]},{x:p[j],z:p[j+1]}])
}
export function frontage(m,p,h,levels,seed,kit=false,height=levels*3.38+.8,siteKey=null){
 const rand=random(seed)
 const outline=[]
 for(let j=0;j<p.length;j+=2)outline.push(new T.Vector2(p[j],p[j+1]))
 if(T.ShapeUtils.area(outline)>0)outline.reverse()
 const upper=(height-3.94)/Math.max(1,levels-1)
 const stonework=rand()<.18?stone:brick, valance=awnings[Math.floor(rand()*awnings.length)]
 const base=rand()<.4?'#857768':'#a29882'
 const cornice=rand()<.52?trim:'#716457'
 m.frame(0,h,0)
 if(siteKey)rooftop(m,siteKey,outline,0,h+height)
 else for(let face of T.ShapeUtils.triangulateShape(outline,[])){
  m.tri(...face.reverse().map(i=>[outline[i].x,height,outline[i].y]),'#5c5550')
 }
 for(let i=0;i<outline.length;i++){
  const a=outline[i],b=outline[(i+1)%outline.length],w=a.distanceTo(b)
  if(w<.005)continue
  const x=.5*(a.x+b.x),z=.5*(a.y+b.y)
  m.frame(x,h,z,Math.atan2(b.y-a.y,b.x-a.x))
  const street=kit?i===0:roads.some(([a,b])=>{
   let q=project(x,z,a,b)
   return q.d<26&&(-(q.x-x)*m.s+(q.z-z)*m.c)>q.d*.63
  })
  const face=(u,y,v,dx,dy,col)=>m.quad([u-dx/2,y-dy/2,v],[u+dx/2,y-dy/2,v],[u+dx/2,y+dy/2,v],[u-dx/2,y+dy/2,v],col)
  face(0,height/2-2,0,w,height+4,stonework)
  face(0,-1.68,.023,w,4,base)
  m.box(0,height,.025,w+.13,.21,.34,cornice)
  face(0,height-.24,.02,w,.19,shade)
  if(w<1.75)continue
  const count=Math.max(1,Math.floor(w/2.95)),gap=w/count
  if(street){
   m.box(0,height-.43,.06,w,.15,.31,cornice)
   m.box(0,3.57,.11,w,.23,.38,base)
   // Separate cornice, shadow reveal, coping and pilasters at the corners.
   if(!kit){
    m.box(0,height-.11,.18,w+.17,.105,.23,trim)
    m.box(0,height-.54,.1,w,.06,.21,shade)
    for(const s of [-1,1]){
     const a=s*(w*.5-.13)
     m.box(a,1.72,.08,.25,3.55,.35,base)
     m.box(a,.26,.14,.37,.53,.41,cornice)
     m.box(a,3.36,.18,.38,.18,.44,trim)
    }
   }
  }
  for(let j=0;j<count;j++){
   const u=(j+.5)*gap-w/2
   for(let level=0;level<levels;level++){
    const store=level===0&&street
    const door=store&&j===Math.floor(count*.41)
    const width=store?gap-.4:Math.min(gap*.54,1.51)
    const dh=store?(door?3.31:2.53):(level?Math.min(1.92,upper*.64):1.84)
    const y=level?3.64+(level-.5)*upper:(store?(door?1.37:1.76):1.91)
    const frame=store?'#282e2d':shade
    face(u,y,.04,width+.18,dh+.18,frame)
    face(u,y,.067,width,dh,glass)
    if(store&&!kit){
       // Height above the local sill drives the shop-window parallax.
       for(let k=m.col.length-18;k<m.col.length;k+=3){
         m.col[k]=-4;m.col[k+1]=j;m.col[k+2]=m.pos[k+1]-h
       }
    }
    face(u,y,.096,.068,dh,frame)
    face(u,y+dh*.22,.098,width,.08,frame)
    if(!door)m.box(u,y-dh*.5-.072,.085,width+.34,.16,.24,cornice)
    if(!store){
     if(street)m.box(u,y+dh*.5+.086,.07,width+.32,.19,.2,cornice)
     if(street&&!kit){
      for(const s of [-1,1])face(u+s*(width*.5+.105),y,.028,.059,dh+.22,cornice)
      face(u,y-.13,.107,width,.044,trim)
     }
     if(rand()<.47)face(u,y+dh*.37,.088,width-.02,dh*.22,rand()<.65?'#978774':'#6c6a61')
    }else{
     if(door){
      for(const s of [-1,1])m.box(u+s*.15,1,.15,.041,.45,.06,trim)
      m.box(u,.035,.33,width+.2,.16,.72,base)
     }else if(!kit){
      // Spandrel and inset panels below the storefront glass.
      face(u,.245,.08,width,.43,frame)
      for(const s of [-1,1])face(u+s*width*.25,.242,.089,width*.44,.285,valance)
      for(const s of [-1,1])face(u+s*width*.25,2.44,.103,.043,.69,trim)
     }
     const r=gap*.46
     m.quad([u-r,3.38,.06],[u-r,2.86,1.16],[u+r,2.86,1.16],[u+r,3.38,.06],valance)
     for(let s of [-r,r])m.tri([u+s,3.38,.06],[u+s,2.86,.06],[u+s,2.86,1.16],valance)
     face(u,2.765,1.16,2*r,.193,valance)
     face(u,2.71,1.17,2*r,.027,trim)
     m.box(u-gap*.5+.07,1.7,.056,.23,3.48,.29,base)
    }
   }
  }
 }
}
