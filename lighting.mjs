// Detect a single bright frame bracketed by two darker frames. Compare the same
// first 400 m, excluding any later sharp turns and all menu transitions.
import fs from 'node:fs'
for (const folder of process.argv.slice(2)){
 const rows=fs.readFileSync('output/'+folder+'/brightness.csv','utf8').trim().split(/\r?\n/).slice(1).map(s=>s.split(',').map(Number))
 const data=rows.filter(d=>rows[0][1]-d[1]<=400)
 if(data.length<150||rows.length<1180)throw Error('Incomplete sample')
 console.log(folder,rows.length,'frames, travel sampled',Math.round(rows[0][1]-data.at(-1)[1]),'m')
 for(const i of [2,5,6]){
   const values=data.map(d=>d[i])
   const spikes=values.slice(1,-1).map((x,t)=>x-Math.max(values[t],values[t+2]))
   const parked=values.slice(0,130)
   console.log(['','','Mean','','','Car','Road'][i], 'parked range', (Math.max(...parked)-Math.min(...parked)).toFixed(2),
    'peak',Math.max(...spikes).toFixed(2),'peaks >2.5/255',spikes.filter(d=>d>2.5).length)
 }

// Check both polarities. A one-frame dip can be as distracting as a spike.
// Summarize the sky separately and avoid counting the uninitialized first image.
 for(const [i,name] of [[2,'Frame'],[5,'Car'],[6,'Road'],[7,'Sky']]){
  const pulse=data.slice(1,-1).map((row,j)=>{
   const a=row[i]-data[j][i],b=row[i]-data[j+2][i]
   return a*b>0?Math.min(Math.abs(a),Math.abs(b)):0
  })
  console.log(name,data.length,'frames. Largest single-frame rise or dip',Math.max(...pulse).toFixed(2),'of 255, above 2.5',pulse.filter(x=>x>2.5).length)
 }
 const pct=k=>(Math.max(...data.slice(1).map(r=>r[k]))/144).toFixed(2)
 console.log('Max share of 160 × 90 samples changing >35 of 255 vs the prior frame',pct(3)+'% brighter,',pct(4)+'% darker')
}
