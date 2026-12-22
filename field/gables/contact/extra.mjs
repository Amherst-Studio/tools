// Extra staged sweeps using the checker variables. No production inclusion.
{
 const q=lots.stairs.find(j=>j.id===7741).probes
 const edgeOK=(x,z)=>solids.every(b=>dist(x,z,b)>.24)
 const tail=q.at(-1),bottom=q.at(-2),top=q[0]
 const lateral=[-.24,-.14,0,.14,.24]
 const a=Math.atan2(bottom[1]-tail[1],bottom[0]-tail[0])
 const c=Math.cos(a),s=Math.sin(a),length=Math.hypot(tail[0]-top[0],tail[1]-top[1])
 const info={hits:0,min:100,rise:0,toe:[],oldBlocked:0}
 const prior=JSON.parse(read('.source-versions/bend-release-01/Unity/Assets/Resources/LoopPlants.json')).lots
 const old=prior.rails.filter(q=>q.at(-1)===7741)
 for(const direction of [1,-1])for(const side of lateral){
   let y
   const ticks=Math.ceil(length/.004)
   for(let j=0;j<=ticks;j++){
      const d=(direction===1?j:ticks-j)*length/ticks
      const x=tail[0]+d*c-side*s,z=tail[1]+d*s+side*c
      const h=sample(x,z)
      const gap=Math.min(...solids.map(b=>dist(x,z,b)))
      if(old.some(b=>dist(x,z,b)<.24))info.oldBlocked++
      assert(edgeOK(x,z),'7741 blocked '+[side,x,z,h])
      info.hits++
      info.min=Math.min(info.min,gap)
      if(y!==undefined){
         const rise=Math.abs(h-y)
         info.rise=Math.max(info.rise,rise)
         assert(rise<.202,'excess rise '+rise+' at '+[x,z,side])
         if(direction===1&&d<.22&&rise>.08)info.toe.push([side,+rise.toFixed(6)])
      }
      y=h
   }
 }
 assert(info.oldBlocked>0&&info.toe.length===5)
 console.log('Staged 7741 packed XZ sweep at 4 mm or finer',JSON.stringify(info))
}
