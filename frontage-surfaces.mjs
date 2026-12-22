// Shape lookup at bake time. Asphalt, paths, verge breaks, plant clearances
// and the half-metre terrain mask all use a single set of boundaries.
import {readFileSync} from 'node:fs'
import {inside,project} from '../src/geo.js'
import ridgeYard from './field/ridge/yard.json' with {type:'json'}
const sites=JSON.parse(readFileSync(process.env.AMHERST_LOT_CONTEXT||'src/valley-lots.json'))
export function prepareSurface(s){
 const poly=s.ring.map(([x,z])=>({x,z}))
 s.flat=s.ring.flat()
 s.lines=poly.map((a,i)=>[a,poly[(i+1)%poly.length]])
 const xs=poly.map(q=>q.x),zs=poly.map(q=>q.z)
 s.bounds=[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]
 return s
}
export function driveGap(surface,x,z){
 let d=1e5
 for(const [a,b] of surface.lines){
   if(Math.max(a.x,b.x)<x-d||Math.min(a.x,b.x)>x+d||Math.max(a.z,b.z)<z-d||Math.min(a.z,b.z)>z+d)continue
   d=Math.min(d,project(x,z,a,b).d)
 }
 return inside(x,z,surface.flat)?-d:d
}
const patches=[]
for(const site of Object.values(sites)){
 if(site.shared===undefined)patches.push(prepareSurface(site))
 if(site.walk)patches.push(prepareSurface(site.walk))
}
// The inherited C-CAP lawn is independent of individual paving refits.
// Only the half-metre landcover pass retains this one prior yard extent.
const yardPatches=patches.map(p=>p===sites[63]?prepareSurface({ring:ridgeYard.driveRing})
  :p===sites[63]?.walk?prepareSurface({ring:ridgeYard.walkRing}):p)
export function onFrontage(x,z,d,landcover=false){
 if(x< -56||x>575||z< -1664||z> -1015)return false
 for(const p of landcover?yardPatches:patches){
    const [l,t,r,b]=p.bounds
    if(x>=l-d&&x<=r+d&&z>=t-d&&z<=b+d&&driveGap(p,x,z)<d)return true
 }
 return false
}
export function mappedDrive(h,local){
 const site=sites[h.id]
 if(!site)throw Error('Missing paving at '+h.id)
 const {bay,lip,axis}=site
 const surface=site.shared===undefined?site:{...sites[site.shared],shared:site.shared,walk:site.walk}
 const worldLine=site.line||[]
 const line=worldLine.map(([x,z,w])=>[...local(x,z),w])
 const mail=local(lip[0]+axis[1]*3.6-axis[0]*1.6,lip[1]-axis[0]*3.6-axis[1]*1.6)
 return {surveyed:true,wing:bay?h.parts[bay.wing]:null,...(bay&&{side:bay.side,width:bay.width,u:bay.u,v:bay.v}),
   mail,worldLine,line,surface,gap:(x,z)=>driveGap(surface,x,z)}
}
