// The legacy beige path raster around this junction was as much as 2 m
// north of its surveyed pavement. The four measured -28 meshes handle
// walking surfaces. Restore their exposed verge without reseeding trees.
import j from './ground.json' with {type:'json'}
import {inset} from './return.mjs'

const paths=Object.values(j.walks)
export function junctionApron(key,pixels){
 if(key!=='3,10'&&key!=='3,11')return
 const top=key==='3,10'?1440:1584
 for(let i=0;i<pixels.length;i+=4){
   const r=pixels[i],g=pixels[i+1],b=pixels[i+2]
   if(!(r>146&&g>146&&b>67))continue
   const x=432.25+(i/4%288)*.5,z=top+.25+Math.floor(i/1152)*.5
   // Cap the footprint at the four retained driveway joins. Do not
   // disturb the continuation of Main beyond those ties or the paths
   // running south to the west of drive 2475.
   if(x<496.24||x>568.59||z<1538.46||z>1611.06)continue
   if(x<499.65&&z>1581||x>564.35&&z>1581||x<511&&z>1589.5)continue
   if(!paths.some(p=>inset(x,z,p)>-2.8)&&inset(x,z,j.road)<0)continue
   // Control C-CAP infill with junctionVerge below. On forest
   // and grass preserve both LooseGround and Roadside scatter eligibility.
   // The sRGB values below stay in GroundMix's linear turf branch.
   const loose=r>b*1.46||g>b*1.35
   pixels.set(
        loose?(g>r?(g>b*1.7?[124,132,74]:[124,132,84]):[127,126,75]):
        (g>r?[123,129,96]:[131,129,96]),i)
 }
}

// Grass shading follows the whole measured verge, including the space
// between the old path and its actual edge. Blend before reaching any
// other driveway or the residential paths. Leave occupancy to protectWalk.
const fade=t=>(t=Math.max(0,Math.min(1,t)),t*t*(3-2*t))
export function junctionVerge(stamp){
 for(let i=988;i<1141;i++)for(let k=3073;k<3226;k++){
   const x=.25+i*.5,z=.25+k*.5
   const tie=Math.min(x-(z<1581?494:498),(z<1581?570.5:566)-x,z-1536.5,1613-z)
   const walk=Math.max(...paths.map(p=>inset(x,z,p)))
   if(tie<=0||walk<=-3.4)continue
   const edge=inset(x,z,j.road)
   const strength=fade(tie/2.25)*fade((walk+3.4)/1.3)*fade((.75-edge)/.75)
   const v=2*Math.round(127*strength)
   if(v)stamp(i,k,0,v)
 }
}
