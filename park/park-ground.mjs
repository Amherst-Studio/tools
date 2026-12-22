// Verify Village Park against frozen old packed texels before passing the
// equivalent Homeward page through the town's normal scenery checks. No
// exception for the surrounding cell, any unlisted texel or alpha change.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
export const digest=data=>createHash('sha256').update(data).digest('hex')
// Reviewed RGBA pages, from native/data and Homeward release 01.
export const sources={
 '-1,-5':['4a4a3b1b10d598880e3b6fe11ea8fb2784b9118b976f16b1f9fc6db34fde7976','3973b40b4f9a10cfc82d3452407bac5e33397574b9ce226cf7f4caa8bb809b65'],
 '-1,-4':['9165db0a74cb61a77797d9ab95db52b2d140d6f949ddc529f1a72e2946008317','99481bba2a59b55b96a7945ea4ba368d19c3df0354d7221a91c9183a388e3e48'],
 '0,-4':['5eb939580c6f44d2f7d26df41ae25d1d81a04b430e7f6851de6aa85de599337e','8e126768365fea81f4aded47a4b5693e48d1cedbfaa60e528d7fae302ab02160']
}
const access=JSON.parse(readFileSync('src/entrance-574.json'))
const travel=[[-38.5,-523.18],...access.southTravelEdge.slice(1)]
const parking=[access.parkingStrip[0],...access.parkingStrip.slice(7).reverse()]
const walk=[[-38.5,-519.704],...access.southWalk.slice(15,-1).reverse()]
function at(p,x){
 const i=p.findIndex(([a],j)=>j&&a>=x)
 assert(i>0,'497 profile extent')
 const [a,b]=p[i-1],[c,d]=p[i]
 return b+(x-a)*(d-b)/(c-a)
}
function inScope(x,z,from,to){
 const r=from>>>16,g=from>>8&255,b=from&255
 const asphalt=to===0x565665,meadow=to===0x919b43,park=to===0x8e9c45
 const oldRoad=r>=79&&r<=89&&g===86&&b===101
 const beige=r>=147&&r<=205&&g>=128&&g<=181&&b>=73&&b<=141
 const edge=g<155&&b>=70
 // East of the curb return, fit the travel, parking and walk strips to
 // the registered north and south survey lines. The short turn at the
 // western end overlaps 943 by the width of a partial raster cell.
 if(x>=-38.5&&x<130&&z> -540){
   const top=at(access.northEdge,x),bottom=at(x<55.05?travel:parking,x)
   if(asphalt)return !oldRoad&&z>=top-.09&&z<=bottom+.07
   return meadow&&(beige||edge)&&z>bottom+.07&&z<=at(walk,x)+1.08
 }
 if(x< -70||x>=-38.5)return false
 const u=(x+53.7+.15*(z+538.3))/Math.hypot(1,.15)
 if(u<0){
   if(asphalt)return !oldRoad&&u> -9&&u< -4.4&&z>=-545&&z< -493
   return park&&beige&&u> -13&&u< -4.4&&z>=-545&&z< -494
 }
 if(asphalt)return !oldRoad&&z>=-581&&z< -513&&u>4.4&&
   (u<9.25||(u<17.5&&z>=-538&&z< -522))
 if(!meadow)return false
 const lip=x>=-44.5&&z>=-524&&z< -522.5&&edge&&!oldRoad
 return lip||beige&&u>4.35&&(z>=-585&&z< -507&&u<11.65&&
    (z>=-580||x< -39)||z>=-524&&z< -517.5)
}
// Each row freezes the half-metre index and previous RGB. Both the
// reconstructed page and the candidate are bound to whole-page hashes.
export function verifyParkPage(key,source,ground,pin){
 const [cx,cz]=key.split(',').map(Number),prior=Buffer.from(ground)
 assert.equal(source.length,288*288*4)
 assert.equal(ground.length,source.length)
 assert.equal(digest(source),sources[key][0],'source page changed '+key)
 assert(pin.rows.length>0,'empty Village Park pin '+key)
 let prev=-1
 for(const [i,old] of pin.rows){
   assert(Number.isSafeInteger(i)&&i>prev&&i<288*288&&Number.isSafeInteger(old)&&old>=0&&old<=0xffffff)
   prev=i
   const k=i*4,x=cx*144+(i%288+.5)/2,z=cz*144+(Math.floor(i/288)+.5)/2
   const rgb=ground.readUIntBE(k,3)
   assert.equal(ground[k+3],source[k+3],'changed NOAA classification '+[x,z])
   assert(old!==rgb&&inScope(x,z,old,rgb),'outside reviewed Village Park change '+[x,z,old.toString(16),rgb.toString(16)])
   prior.writeUIntBE(old,k,3)
 }
 assert.equal(digest(prior),sources[key][1],'unregistered Homeward delta '+key)
 assert.equal(digest(ground),pin.result,'Village Park ground differs '+key)
 return prior
}
let pins,total=0
const pending=new Set(Object.keys(sources))
export function checkParkGround(key,source,ground){
 if(!Object.hasOwn(sources,key))return ground
 if(!pins)pins=JSON.parse(readFileSync(new URL('park-texels.json',import.meta.url)))
 assert(pending.delete(key),'duplicate Village Park page '+key)
 total+=pins[key].rows.length
 return verifyParkPage(key,source,ground,pins[key])
}
export function parkGroundComplete(){
 assert.equal(pending.size,0,'missing Village Park ground page')
 return total
}
