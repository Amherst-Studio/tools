// Historic courtyard hardware for building 3528. The 2009 survey fixes
// the light center and fence endpoints. Cedar construction, colors and
// ground clearance are inferred. The two 2025 shrub crowns are approximate.
import {height} from '../graded-height.mjs'
import {courtyardLight} from '../court/garden.mjs'

export function contextSolids(features){
 const pick=(layer,id)=>features.features.find(v=>v.layer===layer&&v.id===id).geom.coordinates
 const [x,z]=pick('INFRA',3890),[[a,b],[u,v]]=pick('FENCE',1848)
 if(Math.hypot(x-167.5442,z+472.6341)>.001||Math.hypot(a-144.7303,b+477.8711)>.001||
    Math.hypot(u-148.4713,v+477.1973)>.001)throw Error('Recheck second court fixture clearances')
 return [[x,z,.254,.254,0,[]],
  [(a+u)/2,(b+v)/2,Math.hypot(u-a,v-b)+.124,.124,Math.atan2(v-b,u-a),[]]]
}

// Deliberately use the existing Understory shader, foliage cards and LOD.
// An eight-value placement with vertical scale below .35 selects Brush.
export function contextPlants(features){
 const plants=features.crowns.map(({center:[x,z],kind,scale,yaw})=>[
  6+kind,x,height(x,z)-.085,z,yaw,...scale])
 // USGS 2015 return at 122.56 m and the 2025 MassGIS evergreen crown.
 // Approximate the trunk beneath that peak, on grass outside PARKING 111.
 // The ninth field sets crown height in metres for the native pine LODs.
 const x=176.85,z=-442.17
 plants.push([22,x,height(x,z),z,.44,.985,1,.985,13.55])
 return plants
}

function distantGlobe(m,[x,z,d]){
 m.frame(x,height(x,z),z)
 m.rod([0,-.105,0],[0,.158,0],d/2,.061,'#45423e',8)
 m.rod([0,.158,0],[0,2.821,0],.061,.055,'#45423e',8)
 m.rod([0,2.821,0],[0,2.872,0],.055,.115,'#706655',8)
 const pt=(i,j)=>{
  const lat=Math.PI*i/6,a=Math.PI*j/4,r=.218*Math.cos(lat)
  return [r*Math.cos(a),3.05+.218*Math.sin(lat),r*Math.sin(a)]
 }
 for(let j=0;j<8;j++){
  for(let i=-2;i<2;i++)m.quad(pt(i,j),pt(i+1,j),pt(i+1,j+1),pt(i,j+1),i===-2?'#d8d5c7':'#edece1')
  m.tri(pt(2,j),[0,3.268,0],pt(2,j+1),'#edece1')
 }
}

function screen(m,[x,z,w,d,yaw],near){
 m.frame(x,0,z,yaw)
 const span=(w-d)*.5,tan=['#93806b','#998775','#8e7e6b','#93836e','#8d7a66']
 const grade=u=>{
   const [a,,b]=m.point(u,0,0)
   return height(a,b)
 }
 // Posts on both surveyed ends. Rails and boards rise with the hillside,
 // keeping the bases just above soil and the top profile under 1.70 m.
 for(const u of [-span,0,span]){
  const y=grade(u)
  m.box(u,y+.768,0,near ? .109 : d,1.754,near ? .109 : d,'#7f705f')
  if(near){
    m.box(u,y+1.648,0,d,.028,d,'#726250')
    const ring=(r,h)=>[[-r,-r],[-r,r],[r,r],[r,-r]].map(([a,b])=>[u+a,y+h,b])
    const a=ring(d/2,1.662),b=ring(.043,1.679)
    for(let j=0;j<4;j++)m.quad(a[j],a[(j+1)%4],b[(j+1)%4],b[j],'#a18e77')
    m.quad(...b,'#b4a08a')
  }
 }
 for(const start of [-span,0]){
   const n=13,interval=(span-.109)/n
   if(!near){
    const a=start+.054,b=start+span-.054,pt=(u,h)=>[u,grade(u)+h,.016]
    m.quad(pt(a,.062),pt(b,.062),pt(b,1.605),pt(a,1.605),'#8e7e6b')
    continue
   }
   for(const y of [.289,.891,1.406]){
     const line=(u,h,q)=>[u,grade(u)+h,q]
     const a=start+.052,b=start+span-.052
     const p=(h,q)=>line(a,h+y,q),r=(h,q)=>line(b,h+y,q)
     for(const [j,k,l,t,col] of [[-.043,-.046,.043,-.046,'#736656'],[.043,-.046,.043,-.004,'#ac987f'],
       [.043,-.004,-.043,-.004,'#7d6b58'],[-.043,-.004,-.043,-.046,'#665844']])
      m.quad(p(j,k),p(l,t),r(l,t),r(j,k),col)
   }
   for(let i=0;i<n;i++){
     const u=start+.0545+(i+.5)*interval,y=grade(u),w=interval-.012
     const y0=.06,y1=1.598+(i%3-1)*.003
     m.box(u,y+(y0+y1)*.5,.009,w,y1-y0,.028,tan[(i*7+(start===0?2:0))%tan.length])
     m.box(u,y+y1+.004,.009,w,.008,.028,'#a9947a')
     // Dark end grain at the bottom of the screen, two pairs of pins.
     m.box(u,y+y0+.009,.024,w-.002,.018,.002,'#7e6a55')
     for(const h of [.289,1.406])for(const s of [-1,1])
       {
         const p=(a,b)=>[u+s*.036+a,y+h+b,.0245]
         m.quad(p(-.004,-.004),p(.004,-.004),p(.004,.004),p(-.004,.004),'#5d5549')
       }
   }
 }
}

export function context(m,features,detail=true){
 const [lamp,run]=contextSolids(features)
 if(detail)courtyardLight(m,lamp,0)
 else distantGlobe(m,lamp)
 screen(m,run,detail)
 m.frame()
}
