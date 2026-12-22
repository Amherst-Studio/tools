// Some three-arm junctions lost the street names when the widest angle
// was between two legs of the same street. Recover a distinct name pair
// only if the municipal survey shows a post on a usable verge there.
// TRAFFIC_SIGN gives a position, not the wording or traffic regulations.
import {readFileSync as read,writeFileSync} from 'node:fs'
import {inflateSync,inflateRawSync} from 'node:zlib'
import assert from 'node:assert/strict'
import records from '../src/traffic-posts.json' with {type:'json'}
import atlas from '../Unity/Assets/Resources/streetSignsIndex.json' with {type:'json'}
import corners from '../src/cherry-returns.json' with {type:'json'}
import {crossingHolds} from './field/junction/stops.mjs'
import {onWalk} from './read-verges.mjs'
import {sidewalk} from './path-clearance.mjs'
import {inside} from '../src/geo.js'
const root='Unity/Assets/StreamingAssets/Amherst/'
const {roads}=JSON.parse(read(root+'routes.bin'))
const path='Unity/Assets/Resources/RoadRules.json',source=read(path,'utf8'),rules=JSON.parse(source)
const {signs,marker,oneWay,bars}=rules
if(rules.streetSurvey){
 const {baseCount,fits}=rules.streetSurvey
 assert.equal(baseCount+fits.length,signs.length,'Sign list changed after fit')
 signs.length=baseCount
}
const baseCount=signs.length
const key=(x,z)=>Math.floor(x/144)+','+Math.floor(z/144)
const grid=new Map()
for(const [fid,x,z] of records){
 const id=key(x,z)
 if(!grid.has(id))grid.set(id,[])
 grid.get(id).push([fid,x,z])
}
const nodes=new Map()
for(const [name,type,points]of roads){
 if(type<=0||!name)continue
 for(let i=0;i<points.length;i+=2){
    const x=points[i],z=points[i+1],k=x+','+z
    if(!nodes.has(k))nodes.set(k,{x,z,legs:[]})
    for(let j of [i-2,i+2]){
      if(j<0||j>=points.length)continue
      const u=points[j]-x,v=points[j+1]-z,length=Math.hypot(u,v)
      if(length>.05)nodes.get(k).legs.push({name,u:u/length,v:v/length})
    }
 }
}
const index=JSON.parse(read(root+'index.bin')),world=read(root+'world.bin')
const aprons=read(root+'aprons.bin'),apronTiles=new Map(),cache=new Map()
assert.equal(aprons.toString('ascii',0,4),'YRD1')
for(let p=4;p<aprons.length;){
 const id=aprons.readInt16LE(p)+','+aprons.readInt16LE(p+2)
 const end=p+8+aprons.readUInt32LE(p+4)
 apronTiles.set(id,aprons.subarray(p+8,end));p=end
}
function tile(id){
 if(!index[id])return
 if(!cache.has(id)){
    const [p,n]=index[id],buf=inflateSync(world.subarray(p,p+n)),k=4+buf.readUInt32LE()
    const [items,boxes]=JSON.parse(buf.subarray(4,k))
    const yard=apronTiles.has(id)?inflateRawSync(apronTiles.get(id)):null
    cache.set(id,{pixels:buf.subarray(k,k+288*288*4),yard,items,boxes})
    if(cache.size>20)cache.delete(cache.keys().next().value)
 }
 return cache.get(id)
}
const fixtures=[...marker,...oneWay,...bars.map(([x,z,u,v,,,,,,,along,,span])=>[x+along*u-v*span,z+along*v+u*span])]
const offsets=[...Array(15)].flatMap((_,i)=>[...Array(15)].map((_,j)=>[(i-7)/4,(j-7)/4]))
const stamp=offsets.filter(([u,v])=>u*u+v*v<=.8*.8)
const edges=corners.flat()
function clear(x,z){
 if(sidewalk(x,z,.6)||fixtures.some(([u,v])=>(x-u)**2+(z-v)**2<2.4**2))return false
 if(edges.some(([u,v])=>(x-u)**2+(z-v)**2<1.4**2))return false
 for(const [dx,dz] of stamp){
    const a=x+dx,b=z+dz,field=tile(key(a,b))
    if(!field||onWalk(a,b))return false
    const {pixels:p,yard:y}=field
    const u=(Math.floor(a*2)%288+288)%288,v=(Math.floor(b*2)%288+288)%288
    const i=4*(u+288*v),j=4*(u+1+290*(v+1))
    if(p[i+1]<=p[i]||p[i+1]<=p[i+2]||p[i+1]<108||p[i+3]===2)return false
    if(y&&(y[j]>=80||Math.max(y[j+1],y[j+2],y[j+3])>=96))return false
 }
 for(const id of new Set([-35,35].flatMap(dx=>[-35,35].map(dz=>key(x+dx,z+dz))))){
    const data=tile(id)
    if(!data)continue
    for(const [u,v,w,d,angle,p]of data.boxes){
       if(p?.length?inside(x,z,p):Math.hypot(x-u,z-v)<1+Math.hypot(w,d)/2)return false
    }
    if(data.items.some(([id,u,,v])=>id>=6&&id<24&&(x-u)**2+(z-v)**2<2.3**2))return false
 }
 return true
}
const round=v=>+v.toFixed(4),used=new Set(),fits=[]
const search=offsets.filter(([x,z])=>x*x+z*z<=1.75**2).sort(([x,z],[a,b])=>x*x+z*z-a*a-b*b)
// The generic east corner at Weaver puts the blades against a tree.
// Amherst's 2009 TRAFFIC_SIGN 3938 is on the west return. Use its
// position for the existing street names only. No sign legend was recorded.
{
 const post=records.find(([i])=>i===3938)
 assert(post,'Missing municipal sign 3938')
 const [fid,x,z]=post
 const [name,,path]=roads[965]
 const {x:u,z:v,legs}=nodes.get(path.slice(0,2).join())
 const west=legs.find(l=>l.name==='Cherry Lane'&&l.u<0)
 const blades=signs.filter(b=>b[6]===name&&b[7]==='Cherry Lane')
 assert(name==='Weaver Circle'&&legs.length===3&&west&&blades.length===1&&
   Math.hypot(x-u,z-v)<16,'Review Weaver Circle approach')
 const site=search.map(([i,j])=>[round(x+i),round(z+j)]).find(([a,b])=>
   a<u&&b<v&&Math.hypot(a-u,b-v)<14&&clear(a,b))
 const blade=blades[0]
 assert(site&&!signs.some(b=>b!==blade&&Math.hypot(b[0]-site[0],b[1]-site[1])<17),
   'No clear verge by Weaver Circle sign 3938')
 blade[0]=site[0];blade[1]=site[1]
 blade[4]=round(-west.u);blade[5]=round(-west.v)
 used.add(fid)
}
for(const {x,z,legs} of nodes.values()){
 const names=new Set(legs.map(l=>l.name))
 if(legs.length<3||names.size!==2||[...names].some(s=>!Object.hasOwn(atlas,s)))continue
 if(signs.some(([u,v,,,,,m,n])=>Math.hypot(u-x,v-z)<(names.has(m)&&names.has(n)?27:19)))continue
 const pairs=[]
 for(const a of legs)for(const b of legs){
   if(a.name===b.name)continue
   const cross=a.u*b.v-a.v*b.u
   if(cross>.7)pairs.push({a,b,cross})
 }
 if(!pairs.length)continue
 const ids=new Set([-16,16].flatMap(u=>[-16,16].map(v=>key(x+u,z+v))))
 const candidates=[...ids].flatMap(k=>grid.get(k)??[]).filter(([fid,u,v])=>!used.has(fid)&&Math.hypot(x-u,z-v)<=16)
 const trials=[]
 for(const [fid,u,v] of candidates){
   for(const {a,b,cross} of pairs){
      // Both blades follow the legs bounding this corner of the junction.
      const side=(X,Z)=>a.u*(Z-z)-a.v*(X-x)>1.5&&b.v*(X-x)-b.u*(Z-z)>1.5
      if(!side(u,v))continue
      for(const [dx,dz]of search){
        const X=round(u+dx),Z=round(v+dz),r=Math.hypot(X-x,Z-z)
        if(r>16||!side(X,Z)||!clear(X,Z))continue
        trials.push({score:Math.hypot(dx,dz)+.02*r+.1*(1-cross),fid,sign:[X,Z,...[a.u,a.v,b.u,b.v].map(round),a.name,b.name]})
        break
      }
   }
 }
 if(!trials.length)continue
 const {fid,sign}=trials.sort((a,b)=>a.score-b.score||a.fid-b.fid)[0]
 if(signs.some(([u,v])=>Math.hypot(u-sign[0],v-sign[1])<17))continue
 signs.push(sign);used.add(fid);fits.push([fid,x,z])
}
rules.streetSurvey={baseCount,fits}
rules.stats.namePosts=signs.length
rules.crossingHolds=crossingHolds(rules.bars)
const result=JSON.stringify(rules)
if(process.argv.includes('--verify'))assert(result===source,'Rebuild name posts from the final map')
else if(!process.argv.includes('--dry'))writeFileSync(path,result)
console.log(fits.length,'additional street-name pairs on surveyed corners;',signs.length,'total')
if(process.argv.includes('--list'))for(const [i,f]of fits.entries())console.log(f.join(','),signs[i+baseCount].join(','))
