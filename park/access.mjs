// Current alignment along 497, in the map's east/south metres. Keep
// TOA09's branch junction and footpaths outside the observed segment.
import entrance from '../../src/entrance-574.json' with {type:'json'}
import assert from 'node:assert/strict'
const s=entrance.southWalk,lip=entrance.parkingStrip
const north=entrance.northEdge,south=[[-38.5,-523.18],...entrance.southTravelEdge.slice(1)]
const near=[[-38.5,-522.104],...s.slice(1,15)]
const far=[[-38.5,-519.704],...s.slice(15,-1).reverse()]
const endBay=[lip[0],...lip.slice(7).reverse()]
export const accessEdges=[north.slice(1),[...south.slice(0,8),...endBay]]
function at(line,x){
 let j=1
 while(j<line.length-1&&x>line[j][0])j++
 const [a,b]=line[j-1],[u,v]=line[j]
 return b+(v-b)*(x-a)/(u-a)
}
export const divider=[...south.slice(0,8),[54.9,-513.903],...lip.slice(-1),...near.slice(0,8).reverse()].flat()
export function accessWalk([kind,rings]){
 const [p]=rings
 assert.equal(kind,0);assert.equal(rings.length,1)
 assert.deepEqual(p[23],[133.91,-501.73]);assert.deepEqual(p[42],[115.38,-501.77])
 return [kind,[[...p.slice(0,24),...near.slice().reverse(),...far.filter(([x])=>x<=105),
    [115.38,at(far,115.38)],...p.slice(43)]]]
}
export function accessSurface(key,rgba){
 if(key!=='-1,-4'&&key!=='0,-4')return
 const x0=key==='0,-4'?0:-144
 for(let i=0;i<288;i++){
   const x=x0+.25+i*.5
   if(x< -38.5||x>130)continue
   const a=at(north,x),b=x<lip[0][0]?at(south,x):at(endBay,x),d=at(far,x)
   for(let j=0;j<288;j++){
     const z=-576+.25+j*.5,k=4*(288*j+i)
     if(z<a-.09||z>d+1.08)continue
     const r=rgba[k],g=rgba[k+1],blue=rgba[k+2]
     if(z<=b+.07){
       if(g!==86||blue!==101||r<79||r>89)rgba.set([86,86,101],k)
     }else if((g<155&&blue>=70)||(r>146&&r<=205&&g>=128&&g<=181&&blue>=73&&blue<=141)){
       // Restore the narrow grass strip and remove the displaced path
       // before the compositor applies the corrected public walk.
       rgba.set([145,155,67],k)
     }
   }
 }
}
// Derive a continuous contact surface on both sides of the tile seam.
export function accessPanels(key,emit,protect){
 if(key!=='-1,-4'&&key!=='0,-4')return
 const cuts=[...new Set([...near,...far,...endBay,[0],[127]].map(([x])=>x))].sort((a,b)=>a-b)
 const row=x=>[at(near,x),at(far,x)].map(z=>[x,z,.031-.026*Math.max(0,(x-127)/3)])
 for(let i=1;i<cuts.length;i++){
   const x=cuts[i-1],y=cuts[i]
   if((x<0)!==(key==='-1,-4'))continue
   const n=Math.ceil((y-x)/1.8)
   for(let j=0;j<n;j++){
      const u=x+(y-x)*j/n,v=x+(y-x)*(j+1)/n
      const [a,b]=row(u),[c,d]=row(v)
      emit(a,b,d,c)
      if(u>=55.05){
        const p=[u,0,at(south,u)],q=[v,0,at(south,v)]
        protect([...p,...q,v,0,c[1]],0);protect([...p,v,0,c[1],u,0,a[1]],0)
      }
   }
 }
}
