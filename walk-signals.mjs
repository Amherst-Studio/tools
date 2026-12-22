// Associate marked crossings with existing junctions on the original metre
// grid. Never infer a new road stop from an isolated footway point alone.
import fs from 'node:fs'
import {inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {survey} from './map-native.mjs'
import map from './map-native.mjs'
import rules from '../Unity/Assets/Resources/RoadRules.json' with {type:'json'}
import {pairs,crossings} from './market-plan.mjs'
import {edgeWidth} from './widths.mjs'
import {inside} from '../src/geo.js'
const src='Unity/Assets/StreamingAssets/Amherst/',res='Unity/Assets/Resources/'
const at=(a,b,t=1)=>[a[0]+b[0]*t,a[1]+b[1]*t]
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const unit=(a,b)=>at(b,a,-1).map(v=>v/dist(a,b))
const right=([a,b])=>[-b,a],round=([a,b])=>[+a.toFixed(3),+b.toFixed(3)]
const asset=fs.readFileSync(src+'world.bin'),index=JSON.parse(fs.readFileSync(src+'index.bin'))
const tiles=new Map()
export function road([x,z]){
 const i=Math.floor(x/144),j=Math.floor(z/144),id=i+','+j
 if(!tiles.has(id)){
    const [off,n]=index[id],b=inflateSync(asset.subarray(off,off+n)),start=4+b.readUInt32LE()
    tiles.set(id,b.subarray(start,start+288*288*4))
 }
 const p=tiles.get(id),k=4*(Math.floor(2*(x-144*i))+288*Math.floor(2*(z-144*j)))
 return Math.abs(p[k]-89)+Math.abs(p[k+1]-86)+Math.abs(p[k+2]-101)<39
}
const bars=rules.bars.filter(b=>b[5]===3)
const base=b=>at(at(b,b.slice(2,4),b[10]),right(b.slice(2,4)),b[12])
const obstacles=[...rules.marker,...rules.signs,...rules.oneWay,...rules.bars.map(base)]
const signals=survey.points.filter(a=>a[3].highway==='crossing'&&(a[3].crossing==='traffic_signals'||a[0]===6765025817))
const graph=new Map(signals.map(([id,x,z])=>[[x,z].join(),[]]))
for(const [way,[name,type,p]] of map.roads.filter(a=>a[1]>=0).entries()){
 for(let k=2;k<p.length;k+=2)for(let sign of [1,-1]){
   const i=sign===1?k-2:k,j=k*2-2-i,a=p.slice(i,i+2),b=p.slice(j,j+2)
   const legs=graph.get(a.join())
   if(legs&&dist(a,b)>.001)legs.push([unit(a,b),edgeWidth(type,p,k,sign===1?0:1)/2,name,rules.profile[way][0]])
 }
}
// Historic downtown posts carry vehicle heads. Reuse the existing bases
// for the two north and two south faces where the corners are shared.
const historic=new Map([
 [6302552831,[pairs[600][1],pairs[4879][1]]],
 [6302552834,[pairs[600][1],[-417.32,1580.76]]],
 [6302552829,[[-383.54,1584.37],pairs[923][1]]],
 [6302552836,[pairs[637][1],pairs[923][1]]],
 [6765025817,[[-59.48,-932.51],[-46.46,-933.48]]]
])
const lampBases=Object.values(pairs).flat()
const selected=[],omitted=[],heads=[],joined=new Set()
// Where the two one-way carriageways meet at a flush median, the two
// mapped halves use the outer landings and share one crossing phase.
const divided=new Map([[66643579,12845197498],[1445169992,1445170135],[2121943848,13088023951],
 [6348628571,13082093163],[6348628573,13082093165],[8740364410,8740364411],[12845197496,12845197497],
 [13302145341,13302145342],[13302145344,13302145345]])
for(let [id,x,z,t] of signals){
 if(joined.has(id))continue
 const skip=reason=>omitted.push({id,x,z,reason})
 const legs=graph.get([x,z].join()),p=[x,z]
 const near=bars.toSorted((a,b)=>dist(a,p)-dist(b,p))
 const group=near[0][6]
 if(dist(p,near[0])>35){skip('separate control');continue}
 if(!legs.length||legs.length>2||t['crossing:markings']==='no'){skip('no mapped stripe');continue}
 const [d,r]=legs[0],s=right(d)
 let [a,b]=crossings.get(id)||[at(p,s,.28-r),at(p,s,r-.28)]
 if(id===6765025817){a=[-58.06,-930.305];b=[-48.17,-931.14]}
 if(divided.has(id)){
    const twin=divided.get(id),[,e,f]=signals.find(q=>q[0]===twin),next=[e,f]
    const [[h,w,name,one]]=graph.get(next.join()),tangent=right(h)
    assert(name===legs[0][2]&&one&&legs[0][3]&&dist(p,next)<12,JSON.stringify({id,twin,legs,next:graph.get(next.join())}))
    assert.equal(group,bars.toSorted((a,b)=>dist(a,next)-dist(b,next))[0][6])
    const c=at(next,tangent,.28-w),d=at(next,tangent,w-.28)
    a=dist(a,next)>dist(b,next)?a:b
    b=dist(c,p)>dist(d,p)?c:d
    joined.add(twin)
 }
 const local=obstacles.filter(q=>dist(p,q)<32)
 const walls=map.buildings.filter(row=>dist(row,p)<Math.hypot(row[2],row[3])+25)
 function building([u,v]){
    return walls.some(([e,f,w,h,t,,,poly])=>poly.length?inside(u,v,poly):
      Math.abs((u-e)*Math.cos(t)+(v-f)*Math.sin(t))<w*.5+.15&&Math.abs((v-f)*Math.cos(t)-(u-e)*Math.sin(t))<h*.5+.15)
 }
 function site(start,end){
    let best=-Infinity,post
    const axis=unit(end,start),side=right(axis)
    for(let j=0;j<=12;j++)for(let sign of [1,-1])for(let k=0;k<=7;k++){
       const q=round(at(at(start,axis,.89+j*.35),side,sign*(1.84+.28*k)))
       if(road(q)||building(q)||[[-.27,0],[.27,0],[0,-.27],[0,.27]].some(v=>road(at(q,v))))continue
       const gap=Math.min(2.4,...local.map(o=>dist(o,q)),...heads.map(o=>dist(o,q)))
       if(gap<.93)continue
       const value=.32*gap-.32*j-.26*k+(sign>0?.079:0)
       if(value>best){best=value;post=q}
    }
    return post
 }
 const [u,v]=historic.get(id)??[site(a,b),site(b,a)]
 if(!u||!v){skip('no clear pair');continue}
 const record={id,other:divided.get(id),group,a:round(a),b:round(b),length:+dist(a,b).toFixed(3),stations:[]}
 for(const [pos,target] of [[u,b],[v,a]]){
    const share=lampBases.some(q=>dist(q,pos)<.05)
    const dir=unit(pos,target)
    record.stations.push({pos,dir:dir.map(x=>+x.toFixed(6)),share})
    heads.push(pos)
 }
 if(group!==34)assert(!road(u)&&!road(v))
 selected.push(record)
}
const path='output/signal-study/'
fs.mkdirSync(path,{recursive:true})
const summary={sources:signals.length-1,townOverride:1,split:joined.size,crossings:selected.length,groups:new Set(selected.map(a=>a.group)).size,heads:heads.length,omitted}
console.log(JSON.stringify(summary))
if(process.argv.includes('--verify')||process.argv[1].endsWith('/check-walk-signals.mjs')){
 assert(fs.readFileSync(res+'WalkGrid.json','utf8')===JSON.stringify({crossings:selected}),'Rebuild crossing dataset')
}else{
 fs.writeFileSync(path+'placements.json',JSON.stringify(summary,null,2)+'\n')
 fs.writeFileSync(res+'WalkGrid.json',JSON.stringify({crossings:selected}))
}
