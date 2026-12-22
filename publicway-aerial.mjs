// MassGIS 2025 reference only, north up. Compare the two surface masks
// sampled from the game with the spring aerial on the same metre grid.
import {mkdirSync,writeFileSync as write} from 'node:fs'
import {createCanvas} from '@napi-rs/canvas'
import {pages} from './read-public-walks.mjs'
import {ortho} from './metric-aerial.mjs'
const {sample}=pages()
const out='output/publicways-study/'
mkdirSync(out,{recursive:true})
const sites=[['Library fork',-1311,-2306],['Lincoln Avenue',-899,923],['Main Street',490,1579],
 ['College Street',366,1882],['Thatcher Road',-575,11],['Belchertown Road',2224,3107],
 ['South East Street',861,3634],['Amity Street',-1014,1701],['University Drive',-1487,1997]]
const n=472,w=80,s=n/w,c=createCanvas(3*(n+14)+14,3*(n+47)+128),g=c.getContext('2d')
g.fillStyle='#f6f5ee';g.fillRect(0,0,c.width,c.height)
function label(text,x,y,size=19){g.fillStyle='#193731';g.font='bold '+size+'px Arial';g.fillText(text,x,y)}
label('Amherst    /    Surveyed paths on the 2025 aerial',17,41,30)
label('Blue = bituminous     •     Amber = concrete     •     North up, 80 m across     •     Existing raised walks excluded',18,72,19)
for(let i=0;i<sites.length;i++){
 const [name,u,v]=sites[i],x=u-w/2,z=v-w/2
 const A=14+i%3*(n+14),B=121+Math.floor(i/3)*(n+47)
 label(name,A,B-10,22)
 const tile=await ortho(x,z,w,n)
 g.drawImage(tile,A,B)
 for(let j=0;j<n;j++)for(let a=0;a<n;a++){
   const [r,b]=sample(x+(a+.5)/s,z+(j+.5)/s)
   if(Math.max(r,b)<128)continue
   g.fillStyle=r>b?'rgba(14,198,255,.65)':'rgba(255,186,34,.71)'
   g.fillRect(A+a,B+j,1,1)
 }
}
label('Reference    /    MassGIS 2025 • Town of Amherst, University of Massachusetts Amherst and Infotech, 2009 landbase',16,c.height-14,17)
write(out+'walks.jpg',c.toBuffer('image/jpeg',94))
