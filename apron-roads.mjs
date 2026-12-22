// Export in-game street widths at every station, with the same topology and
// coordinate frame as the native player. Used only to fit the town survey.
import map from './map-native.mjs'
import {width,roadProfiles} from './widths.mjs'
let result=[]
for(let [id,[name,t,p]] of map.roads.filter(r=>r[1]>=0).entries()){
 if(!p.some((v,k)=>k%2===0&&v>=-4350&&v<5750&&p[k+1]>=-6200&&p[k+1]<10800))continue
 const w=width(t,name,p)
 result.push([id,name,t,roadProfiles.has(p),Array.from({length:p.length/2},(_,i)=>
   [p[i*2],p[i*2+1],(Array.isArray(w)?w[i]:w)*.5])])
}
process.stdout.write(JSON.stringify(result))
