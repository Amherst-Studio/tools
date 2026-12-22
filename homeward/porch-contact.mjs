// Called once for tile 4,-8. Native-data serializes coordinates in mm.
// Match the entire 175 group, since loopBoxes shifts its absolute indices.
export function fitCherryContacts(meta,planFor){
 const [models,boxes]=meta
 const fail=()=>{throw Error('Review 175 Cherry garage and porch contacts')}
 if(models.filter(([id,x,,z,a])=>id===39&&x===662&&z===-1016&&a===-2.851).length!==1)fail()
 const next=planFor(662,-1016,-2.851).boxes.map(row=>row.map(v=>
   typeof v==='number'?Math.round(v*1000)/1000:v))
 const old=next.slice()
 old[1]=[668.56,-1011.043,8.15,8.32,-2.851,[]]
 old[6]=[667.935,-1017.33,2.29,3.37,-2.851,[]]
 if(next.length!==12||JSON.stringify([next[1],next[6]])!==
   '[[669.044,-1010.428,9.43,7.42,-2.851,[]],[667.806,-1016.899,2.29,4.27,-2.851,[]]]')fail()
 const keys=boxes.map(row=>JSON.stringify(row))
 const anchor=JSON.stringify(next[0]),at=keys.indexOf(anchor)
 if(at<0||keys.lastIndexOf(anchor)!==at)fail()
 const pairs=new Set([old[1],old[6],next[1],next[6]].map(row=>JSON.stringify(row)))
 if(keys.filter(k=>pairs.has(k)).length!==2)fail()
 const group=JSON.stringify(boxes.slice(at,at+12))
 if(group===JSON.stringify(next))return 0
 if(group!==JSON.stringify(old))fail()
 boxes[at+1]=next[1]
 boxes[at+6]=next[6]
 return 2
}
