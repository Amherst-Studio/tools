import map,{survey} from './map-native.mjs'
import {parkGrade} from './park-grade.mjs'
import {amityGrade} from './field/crossing/amity.mjs'
import {tableGrade} from './field/crossing/table.mjs'
import {buried} from './road-layers.mjs'
import {verticalCurves} from './vertical-curves.mjs'
import {terrain} from './terrain.mjs'
import {garageGrade} from './garage-bed.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import {deflateRawSync} from 'node:zlib'
import {spans,banks} from './bridge-plan.mjs'
import {entries,section} from './hadley-merge.mjs'
import {build} from './bridge-model.mjs'
const root=process.env.AMHERST_WORLD_OUT||'Unity/Assets/StreamingAssets/Amherst/',out=[],vertices=banks()
let bytes=0,triangles=0
for(const b of spans){
 const raw=build(b),mesh=deflateRawSync(raw,{level:5})
 b.start=bytes;b.size=mesh.length;b.raw=raw.length
 out.push(mesh);bytes+=mesh.length;triangles+=raw.length/72
}
const bridges=spans.map(({lines,...b})=>({...b,under:lines.flatMap(l=>[l.a,l.c,l.dx,l.dz,l.w])}))
const wedges=entries.map(r=>{
 const rows=[]
 for(let d=r.begin;d<=r.end;d++){
   let {z,outer,edge}=section(r,d)
   rows.push([z,Math.min(outer,edge)-.62,Math.max(outer,edge)+.62])
 }
 return rows.sort((a,b)=>a[0]-b[0]).flat()
})
console.log('Campus garage grade vertices',garageGrade(vertices))
const data=readFileSync(process.env.AMHERST_GRADE_INPUT||root+'grading.bin'),grades=new Map()
for(let k=0;k<data.length;k+=4612)grades.set(data.readUInt32LE(k),new Int16Array(data.buffer,data.byteOffset+k+4,2304))
const roads=map.roads.filter(r=>r[1]>=0)
for(const refine of [false,true])console.log('Road surface',verticalCurves(roads,grades,bridges,vertices,refine))
// Fair the uphill verge beside SWALK 2434. Only these five 3 m grid
// vertices have the selected support entirely outside the Cherry road,
// stonework and drives. Keep the walk, terrain and foot collision together.
// [east, south, expected old height, estimated local cut in mm]
for(const [x,z,before,cut] of [
 [645,-1050,-14.057,50],[645,-1047,-13.6325,274],[648,-1044,-13.827,276],
 [651,-1041,-13.927,300],[654,-1038,-13.962,246]
]){
 const u=(x+10800)/3,v=(z+9300)/3,id=u+v*11000
 const patch=grades.get(Math.floor(u/48)+256*Math.floor(v/48))
 const y=terrain(x,z)+(patch?.[u%48+v%48*48]||0)*.001
 if(Math.abs(y-before)>.0001||vertices.some((k,i)=>!(i%2)&&k===id))
    throw Error('Review SWALK 2434 grade tie at '+[x,z])
 vertices.push(id,Math.round(y*1000)-cut)
}
console.log('Village Park shoulder ties',parkGrade(vertices,grades,terrain))
console.log('Wildwood 33+64 table',tableGrade(vertices,grades,terrain))
console.log('Amity Street raised crossing',amityGrade(vertices,grades,terrain,map,survey))
writeFileSync(root+'overpasses.bin',JSON.stringify({bridges,vertices,wedges,buried:[...buried]},(k,v)=>typeof v==='number'?+v.toFixed(7):v))
writeFileSync(root+'girders.bin',Buffer.concat(out))
console.log({bridges:spans.length,triangles,bytes,vertices:vertices.length/2})
