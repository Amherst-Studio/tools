// East Pleasant and the Village Park entrance. The OSM nodes remain the
// traffic anchors. The four painted rails follow the MassGIS 2025 image.
// Widths and faded rungs are estimates, not a current regulatory inventory.
import park from '../src/village-park.json' with {type:'json'}
import {parkWorld,parkLocal} from './park-asphalt.mjs'
export const parkRoad=park.roads.main
const mix=([a,b],[x,z],f)=>[a+(x-a)*f,b+(z-b)*f]

export function parkCrossing(id,p,stripe){
 const main=id===park.nodes.main
 if(!main&&id!==park.nodes.entrance)return false
 const [x,z]=main?[-53.7,-538.3]:[-46.5,-528.4]
 if(Math.hypot(p[0]-x,p[1]-z)>.01)throw Error('Review Village Park crossing '+id)
 const c=park.crossings
 const rails=main?[c.mainNorthRail,c.mainSouthRail]:[c.entranceWestRail,c.entranceEastRail]
 const width=main?.245:.208
 for(const [a,b] of rails)stripe(a,b,width)
 // Intersect each transverse stroke with both rails, rather than stretching
 // the skewed side entrance to a rectangle. The dim middle rungs follow
 // the ~1.52 m pitch visible at the clearer ends of each ladder.
 const marks=main?[-4.78,-3.35,-1.85,-.23,1.32,2.82,4.29,5.85,7.36]
                 :[3.21,4.75,6.33,7.89,9.36,10.88,12.43]
 for(const at of marks){
   const station=([u,t])=>main?u:t-.11*(u-(9.42-.11*at))
   const [a,b]=rails.map(([l,r])=>{
     const s=station(parkLocal(...l)),e=station(parkLocal(...r))
     if(at<=s||at>=e)throw Error('Rung beyond Village Park rail')
     return mix(l,r,(at-s)/(e-s))
   })
   // Finish just inside each rail so the join survives 2.5 mm packing.
   const trim=(width/2-.012)/Math.hypot(a[0]-b[0],a[1]-b[1])
   stripe(mix(a,b,trim),mix(b,a,trim),main?.305:.29)
 }
 return true
}

// Only road 943. OSM vertex order is northbound while survey station t
// increases to the south. Keep yellow lines and side-street controls intact.
export function parkLanes(points,gaps,stripe){
 const ref=points.find(o=>o.p[0]===-53.7&&o.p[1]===-538.3)
 if(!ref||points[0].p[1]<=ref.p[1])throw Error('Review East Pleasant alignment')
 const d=ref.d,limit=46
 gaps[1].push([d-limit,d+limit])
 // Use the exact mitered edge at each cut to avoid a sideways step.
 function join(station,side){
   const s=d-station,j=points.findIndex(o=>o.d>=s),a=points[j-1],b=points[j]
   const f=(s-a.d)/(b.d-a.d),n=mix(a.normal,b.normal,f)
   return mix(a.p,b.p,f).map((v,k)=>v+n[k]*side*3.48)
 }
 function solid(...line){
   for(let i=1;i<line.length;i++)stripe(line[i-1],line[i],.138)
 }
 solid(join(-limit,-1),parkWorld(-3.6,-34),parkWorld(-3.7,-1.54))
 solid(join(-limit,1),parkWorld(3.61,-38.88))
 solid(parkWorld(3.42,20.66),parkWorld(3.51,31),join(limit,1))
 solid(parkWorld(-3.55,41.44),join(limit,-1))
 // Each broken line has its own phase. Stop the eastern pair at the
 // crossing. The faded entry throat has no supported lettering or arrows.
 function broken(ticks,offset,length){
   for(const t of ticks){
     const at=v=>parkWorld(offset(v),v)
     stripe(at(t-length/2),at(t+length/2),.12)
   }
 }
 broken([-37,-33.15,-29.17,-25.56,-21.78,-18.15,-14.3,-10.61,-8.49,-4.34,-2.18],t=>3.46-.0034*t,1.06)
 broken([-36.14,-32.22,-28.02,-24.75,-20.99,-17.31,-13.45,-9.51,-5.71,-2.05],t=>5.02-.0021*t,.91)
 broken([2,5.78,9.27,13.41,17.12,20.91,24.72,28.49,32.25,35.98,39.7],t=>-3.78+.011*Math.max(0,t-21),1.01)
 broken([1.59,5.03,8.81,12.55,16.35,20.14,23.9,27.62,31.35,35.25,38.95],t=>-5.32+.009*Math.max(0,t-20),.94)
 // Remove the old dark shoulder bands inside the bay extensions only.
 return {east:[[d-22,d+39]],west:[[d-44,d+4]]}
}
