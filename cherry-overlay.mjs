// Plot measured nominal pavement from the actual player packet, using
// precisely the Web Mercator tile origin used by road-reference.mjs.
import {writeFileSync,readFileSync} from 'node:fs'
import {corridor,schoolStudy} from './chestnut-sites.mjs'
import records from '../src/town-records.json' with {type:'json'}
import rules from '../Unity/Assets/Resources/RoadRules.json' with {type:'json'}
const {roads}=JSON.parse(readFileSync('Unity/Assets/StreamingAssets/Amherst/routes.bin'))
const scale=2**19
function project(x,z){
 const lat=(42.39-z/111090)*Math.PI/180
 return [(x/82350-72.515+180)/360*scale,(1-Math.asinh(Math.tan(lat))/Math.PI)/2*scale]
}
const school=process.argv[2]==='--schoolway'
for(let [name,x,z,focus,town] of school?corridor.map(p=>[...p,'Chestnut Street','CHESTNUT ST']):[
 ['cherry',11,-1629,'Cherry Lane','CHERRY LN'],['loop',659,-1069,'Cherry Lane','CHERRY LN'],
 ['kellogg',-405,1382,'North Pleasant Street','NORTH PLEASANT ST'],['high',337,775.5,'Chestnut Street','CHESTNUT ST'],
 ['eastman',-54.1,-943.9,'East Pleasant Street','EAST PLEASANT ST'],['strong',-160,187,'Strong Street','STRONG ST'],
 ['mill',-374,-2849,'Mill Street','MILL ST'],['state',-177,-2839,'State Street','STATE ST']]){
 if(!school&&process.argv[2]&&process.argv[2]!==name)continue
 const [col,row]=project(x,z).map(t=>Math.round(t)-1)
 const toTile=(x,z)=>project(x,z).map((v,i)=>+(256*(v-(i?row:col))).toFixed(2))
 let parts=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="none" stroke-linejoin="round" stroke-linecap="round">']
 function line(p,attrs){
   const xy=[]
   for(let i=0;i<p.length;i+=2)xy.push(toTile(p[i],p[i+1]).join(','))
   parts.push('<polyline points="'+xy.join(' ')+'" '+attrs+'/>')
 }
 parts.push('<g stroke="#4af8ed" opacity=".31">')
 const centers=[]
 for(const [id,[s,,p]] of roads.entries())if(s===focus&&p.some((a,j)=>!(j%2)&&Math.hypot(x-a,z-p[j+1])<205)){
   const widths=rules.profile[id][3]
   if(!widths)continue
   centers.push(p)
   for(let j=2;j<p.length;j+=2){
     const w=.5*(widths[j/2-1]+widths[j/2])
     line(p.slice(j-2,j+2),'stroke-width="'+(w*scale*256/360/82350).toFixed(2)+'"')
   }
 }
 if(!centers.length)throw Error('No profiles at '+name)
 parts.push('</g>')
 centers.forEach(p=>line(p,'stroke="#27fff2" stroke-width="2.5"'))
 for(const [fid,n,,,,p] of records.widths)if((n===town||school&&name==='high-bend'&&fid===683)&&p.some((a,j)=>!(j%2)&&Math.hypot(x-a,z-p[j+1])<205)){
   line(p,'stroke="#ffc04a" stroke-width="3" stroke-dasharray="8 6"')
   for(let i=0;i<p.length;i+=2){
     let [u,v]=toTile(p[i],p[i+1])
     if(u>=0&&u<=512&&v>=0&&v<=512)parts.push('<circle cx="'+u+'" cy="'+v+'" r="4.8" stroke="#463829" fill="#ffc04a"/>')
   }
 }
 parts.push('</svg>')
 writeFileSync((school?schoolStudy:'output/road-reference/')+name+'-width.svg',parts.join('\n'))
}
