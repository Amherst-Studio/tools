// Replay old and new landings directly. Match all eight XYZ and RGB blocks
// to Cherry.bytes and all floor, stair and rail rows to LoopPlants.json.
import {readFileSync as read} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {parseArgs} from 'node:util'
import assert from 'node:assert/strict'
import survey from './deck-survey.json' with {type:'json'}
import pins from './pins.json' with {type:'json'}
const {values:{candidate,assets,before}}=parseArgs({options:{
 candidate:{type:'string'},assets:{type:'string',default:'Unity/Assets'},
 before:{type:'string',default:'.source-versions/ridgewalk-release-01'}
}})
const file=p=>pathToFileURL(resolve(p))
const {Model}=await import(file('src/models.js'))
const {height}=await import(file('scripts/graded-height.mjs'))
const old=await import(file(join(before,'scripts/orchard-decks.mjs')))
const current=await import(file(candidate||'scripts/orchard-decks.mjs'))
const hash=b=>createHash('sha256').update(b).digest('hex')
const bytes=f=>Buffer.from(Float32Array.from(f).buffer)
function baseline(path,expected){
 const data=read(join(before,path))
 assert.equal(hash(data),expected,'Check pre-East source '+path)
 return data
}
baseline('scripts/orchard-decks.mjs','6bcefb753c007d524d2b05ba739eb58133eb96dccf5613fbbcc09a3b15534f14')
baseline('src/orchard-records.json','1d117869bbdc6aa6b711d621942fb0ef6dca1428b98156c6018e234eb8de0b2a')
const oldHouses=JSON.parse(baseline('src/loop-roofs.json','34dad1f88c22be6521136efc21b7b165b84b64d918add457bea25468162f085c')).homes
const houses=candidate?oldHouses.map(row=>row.record===survey.site?{...row,...survey.fit}:row):
 JSON.parse(read('src/loop-roofs.json')).homes
assert.equal(houses.length,oldHouses.length)
const frozen='Unity/Assets/Resources/'
const prior={mesh:baseline(frozen+'Cherry.bytes','77279b8f532a06934159a4e2b4bdf092e152a69acb1fe8ff65061a599fc26fa2'),
 lots:JSON.parse(baseline(frozen+'LoopPlants.json','3d2ec26ea023a3dc6af8e0a16c1014a7297c12e036972204725049f0c584c823')).lots}
const active=candidate?null:{mesh:read(join(assets,'Resources/Cherry.bytes')),lots:JSON.parse(read(join(assets,'Resources/LoopPlants.json'))).lots}
function build(lib,h){
 const {x,z,yaw}=h,c=Math.cos(yaw),s=Math.sin(yaw)
 const world=(u,v)=>[x+c*u-s*v,z+s*u+c*v],local=(a,b)=>[(a-x)*c+(b-z)*s,(b-z)*c-(a-x)*s]
 const site={...h,local,world},p=lib.landing(site)
 if(!p)return null
 const m=new Model(),lots={floors:[],rails:[],stairs:[]},stamps=[]
 lib.boards(m,site,p,lots,(...args)=>stamps.push(args))
 const xyz=bytes(m.pos),rgb=bytes(m.col)
 assert.equal(xyz.length,rgb.length)
 assert(m.pos.every(Number.isFinite)&&m.col.every(Number.isFinite))
 return {p,xyz,rgb,stamps,lots,site,m,sha:hash(Buffer.concat([xyz,rgb]))}
}
function checkPacked({mesh,lots},block){
 const id=block.p.id
 const header=mesh.readUInt32LE()*8+4,half=(mesh.length-header)/2
 const pos=mesh.indexOf(block.xyz)
 assert(pos>=header&&pos+block.xyz.length<=header+half&&(pos-header)%36===0,'Missing XYZ block '+id)
 assert.equal(mesh.lastIndexOf(block.xyz),pos,'Repeated block '+id)
 assert(mesh.subarray(pos+half,pos+half+block.rgb.length).equals(block.rgb),'RGB drift '+id)
 for(const k of Object.keys(block.lots))
   assert.deepEqual(lots[k].filter(row=>(row.id??row.at(-1))===id),block.lots[k],k+' '+id)
}
function check6009(prev,next){
 const {site,lots,p,m,stamps}=next
 assert.equal(prev.xyz.length/36,4160)
 assert.equal(next.xyz.length/36,4352)

 assert.equal(prev.lots.stairs[0].steps,2)
 assert.equal(lots.stairs[0].steps,4)
 assert.deepEqual(lots,pins)
 assert.equal(stamps.length,1)
 assert.equal(stamps[0][0].length,5)
 const close=(a,b,d)=>assert(Math.abs(a-b)<d,'Review '+a+' vs '+b)
 for(const [x,z] of survey.observedXZ){
   const [u,v]=site.local(x,z)
   assert(Math.min(Math.abs(p.l-u),Math.abs(p.r-u))<.0002)
   assert(Math.min(Math.abs(p.back-v),Math.abs(p.t-v))<.0002)
   assert(stamps[0][0].some(([a,b])=>Math.hypot(a-x,b-z)<.0002))
 }
 const [floor,...steps]=lots.floors
 close(floor[5]-site.base,.55,.00001)
 const route=lots.stairs[0]
 for(let k=0;k<steps.length;k++){
   const [x,z,a,b,t,y]=steps[k]
   assert.deepEqual([x,z,y],route.probes[k+1])
   close(a,.733,.00001);close(b,.156,.00001)
   close(y,p.deck-(k+1)*route.drop,.00001)
 }
 const [x,z,y]=route.probes.at(-1)
 close(y,height(x,z),.00001)
 for(let i=0;i<=90;i++){
   const [x,z]=site.world(p.door,p.t-.40-i*.052)
   for(const [u,v,w,d,t] of lots.rails){
     const du=(x-u)*Math.cos(t)+(z-v)*Math.sin(t)
     const dv=(z-v)*Math.cos(t)-(x-u)*Math.sin(t)
     assert(Math.max(Math.abs(du)-w,Math.abs(dv)-d)>.60,'Deck rail enters protected route')
   }
 }
 const colorFaces=color=>{
    const shade=new Model()
    shade.tri([0,0,0],[1,0,0],[0,1,0],color)
    const out=[]
    for(let i=0;i<m.col.length;i+=9)if(shade.col.every((v,k)=>v===m.col[i+k]))out.push(m.pos.slice(i,i+9))
    return out
 }
 // Two glazed leaves, two matching lit sconces, two complete planted pots.
 assert.equal(m.col.filter((v,k)=>k%9===0&&v===-8).length,4)
 for(const [color,n] of [['#ad623e',44],['#ca8053',44],['#473727',44],['#55602a',304],['#c7ac74',24]])
   assert.equal(colorFaces(color).length,n,'Check feature '+color)
 // Identify every emitted stair baluster by colour, side and station.
 // Each endpoint corner must be inside the inscribed circle of the
 // corresponding sloping pentagonal rail, including Float32 rounding.
 const iron=colorFaces('#343538').flatMap(row=>[0,3,6].map(i=>{
   const [x,y,z]=row.slice(i,i+3).map(Math.fround)
   return [...site.local(x,z),y]
 }))
 const reach=route.steps*.312,toe=p.deck-(route.steps+1)*route.drop
 const margins=[]
 for(const side of [-1,1])for(let j=1;j<2*route.steps;j++){
   const u=p.door+side*.684,v=p.back-j*.156
   const bar=iron.filter(([x,z])=>Math.abs(x-u)<.021&&Math.abs(z-v)<.021)
   assert.equal(bar.length,36,'Expected one complete iron baluster')
   for(const [x,z,y] of bar){
     const upper=y>p.deck+.5+(toe-p.deck)*j/(2*route.steps)
     const a=p.deck+(upper?.91:.149),b=toe+(upper?.904:.141),dy=b-a
     const along=((y-a)*dy+(p.back-z)*reach)/(dy*dy+reach*reach)
     assert(along>0&&along<1,'Baluster beyond the rail ends')
     const r=Math.hypot(x-u,y-a-along*dy,p.back-z-along*reach)
     margins.push((upper?.066:.044)*Math.cos(Math.PI/5)-r)
   }
 }
 assert.equal(margins.length,14*36)
 assert(Math.min(...margins)>.011,'Check stair rail seating '+Math.min(...margins))
 assert.equal(next.sha,'718f9dfcfd9f53a55cbecbb72d7e0df909baec53bd53edbf0a20b865fa96bf40')
 console.log('PASS 14 stair balusters, min radial embed',Math.min(...margins).toFixed(5),'m')
 const beams=colorFaces('#75573c')
 assert.equal(beams.length,24)
 for(const tri of beams){
   for(let k=0;k<9;k+=3){
     const [u,v]=site.local(tri[k],tri[k+2])
     close(Math.abs(u-p.door),.684,.037)
     const top=p.deck-route.drop-.042+(v-p.back)*route.drop/.312
     assert(tri[k+1]<=top+.0001&&tri[k+1]>=top-.187)
   }
 }
 // Every vertex lies below a linear plane. On the downhill edge of each
 // step this plane has its biggest gap. At its uphill edge it clears by .042.
 for(const [x,z,w,d,yaw,y] of steps){
   const [,v]=site.local(x,z)
   close(y-(p.deck-route.drop-.042+(v+d-p.back)*route.drop/.312),.042,.0001)
 }
}
const unchanged=[]
for(let i=0;i<oldHouses.length;i++){
 const past=build(old,oldHouses[i]),now=build(current,houses[i])
 if(!past){assert.equal(now,null);continue}
 const id=past.p.id
 assert.equal(now.p.id,id)
 checkPacked(prior,past)
 if(active)checkPacked(active,now)
 if(id===6009)check6009(past,now)
 else{
   assert.equal(now.sha,past.sha,'Mesh drift '+id)
   for(const k of ['lots','stamps','p'])assert.deepEqual(now[k],past[k],k+' changed '+id)
   unchanged.push(id)
 }
}
assert.deepEqual(unchanged.sort(),[6014,6015,6016,6021,6022,6023,7741])
console.log('PASS deck 6009, 4352 faces, 5 floors, 8 guards, retained 7 decks',active?'packed XYZ/RGB and contacts':'staged source and previous packed geometry')
