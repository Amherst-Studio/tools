// Village Park. The footprint follows the registered 2025 survey.
// Ramp grades, material returns and connections to the original panels
// are estimated. All coordinates are east, south and lift above terrain.
import site from '../src/village-park.json' with {type:'json'}
import {height} from './graded-height.mjs'
import {stone} from './curbstone.mjs'
import {plane} from './site-tools.mjs'
import {protectWalk} from './curb-margins.mjs'

const ties={E:[],W:[]}
export function parkPanel(name,a,cx,cz,at,r,l,A,B){
 if(name!=='East Pleasant Street'||cx< -78||cx> -33)return false
 const west=cx<a
 if(west?(cz< -545||cz> -493.5):(cz< -581||cz> -507))return false
 // Capture the exact miters of the adjoining panels, including setback.
 for(const [q,s]of [[-l/2,A],[l/2,B]]){
   const p=d=>at(q,r+.065+d)
   ties[west?'W':'E'].push([p(0),p(.293),p(s.edge),p(s.edge+s.width)])
 }
 return true
}

const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const at=([x,z,h],extra=0)=>[x,height(x,z)+h+extra,z]
const p=(x,z,h=.085)=>[x,z,h]
const row=(x,z,a,b,h=.085,k=h)=>[p(x,z,h),p(a,b,k)]
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
const asphalt=-32,concrete=-6
export function parkLandings(blocks){
 const mesh=([x,z])=>blocks.get([Math.floor(x/144),Math.floor(z/144)].join()).mesh
 const ends=rows=>{
   rows.sort((a,b)=>a[0][1]-b[0][1])
   return [rows[0],rows.at(-1)].map(([a,b,c,d])=>({
     curb:[p(...a,.142),p(...b,.142)],walk:[p(...c,.133),p(...d,.133)]
   }))
 }
 const [nw,sw]=ends(ties.W),[ne,se]=ends(ties.E)
 for(const [tie,z]of [[nw,-544.974],[sw,-493.003],[ne,-580.419],[se,-507.581]])
   if(Math.abs(tie.curb[0][1]-z)>.02)throw Error('Review Village Park walk join '+z)

 // Split both kinds of walk at the terrain grid and diagonals. The exact
 // textured triangles then feed the player's WalkLift contact query.
 let seed=0
 function top(m,a,b,c,d,kind){
   const unit=seed++&3
   const q=[[...a,0,0],[...b,1,0],[...c,1,1],[...d,0,1]]
   for(const tri of [[q[0],q[1],q[2]],[q[2],q[3],q[0]]]){
     if(cross(...tri)>0)tri.reverse()
     plane(tri,poly=>{
       for(let j=2;j<poly.length;j++){
         const t=[poly[0],poly[j-1],poly[j]]
         if(cross(...t)>-1e-7)continue
         const first=m.pos.length
         for(const [x,z,h,u,v]of t){
           m.pos.push(x,height(x,z)+h,z)
           if(kind===asphalt)m.col.push(kind,(x*.8+z*.6)/4.75,(-x*.6+z*.8)/4.75)
           else if(kind===-7)m.col.push(kind,u*2,v*5)
           else m.col.push(kind,((unit&1)+u)*.5,((unit>>1)+v)*.5)
         }
         if(kind===asphalt)protectWalk(m.pos,first)
       }
     })
   }
 }
 function run(rows,kind,fillet=false){
   for(let j=1;j<rows.length;j++){
     const [a,b]=rows[j-1],[c,d]=rows[j]
     const n=Math.ceil(Math.max(gap(a,c),gap(b,d))/1.57)
     for(let i=0;i<n;i++){
       const start=mix(a,c,i/n),end=mix(a,c,(i+1)/n)
       const rear=mix(b,d,i/n),far=mix(b,d,(i+1)/n)
       const m=mesh(mix(start,far,.5))
       top(m,start,end,far,rear,kind)
       const reverse=cross(start,end,far)>0
       for(const [u,v]of fillet?[[start,end]]:[[start,end],[far,rear]])
         stone(m,at(u),at(v),at(v,-.21),at(u,-.21),seed,.49,.235,reverse)
     }
   }
 }
 // Shallow asphalt tie across the gutter. Leave the paint ends proud of
 // the 8 mm road lip and meet the 18 mm concrete nose over about 150 mm.
 // The edge of the concrete and the tie are one shared line in plan and Y.
 function toe(rows){
   const tie=rows.map(([[x,z],dx,dz])=>[p(x,z,.008),p(x+dx,z+dz,.018)])
   run(tie,asphalt,true)
   return tie.map(row=>row[1])
 }
 function curb(rows){
   for(let j=1;j<rows.length;j++){
     const [a,b]=rows[j-1],[c,d]=rows[j]
     const n=Math.ceil(Math.max(gap(a,c),gap(b,d))/1.42)
     for(let i=0;i<n;i++){
       const q=mix(a,c,i/n),s=mix(a,c,(i+1)/n)
       const u=mix(b,d,i/n),v=mix(b,d,(i+1)/n)
       const m=mesh(mix(q,v,.5)),reverse=cross(q,s,v)>0,unit=seed++
       const strip=(t,w,y,k,lo,hi)=>stone(m,at(mix(q,u,t),y),at(mix(s,v,t),y),
        at(mix(s,v,w),k),at(mix(q,u,w),k),unit,lo,hi,reverse)
       strip(0,.04,-.19,-.022,.237,.488)
       strip(.04,.14,-.022,0,.488,.551)
       strip(.14,1,0,0,.551,.878)
       strip(1,1,0,-.18,.878,.985)
     }
   }
 }
 // Close exposed ends with the same bevel cross-section as a full stone.
 function cap([a,b],reverse){
   const m=mesh(a)
   for(const [u,v,dy]of [[.04,.14,-.022],[.14,1,0]]){
     const q=mix(a,b,u),s=mix(a,b,v)
     stone(m,at(q,dy),at(s),at(s,-.18),at(q,-.18),3,.486,.272,reverse,u*.17,v*.17)
   }
 }
 const {eastNorth:N,eastSouth:S,west:W}=site.edges
 const lip=(q,dx,dz=0,h=.079)=>[p(...q,h),p(q[0]+dx,q[1]+dz,h)]
 const northTip=lip(N[16],.024,-.216,.008)
 const southTip=lip([-38.5,-523.18],0,.22,.012)
 cap(northTip,true)
 cap(southTip,false)
 const north=N.slice(2,9).map(q=>lip(q,.214,.033))
 const west=W.slice(5).map(q=>lip(q,-.217,-.03))
 const south=S.slice(7).map(q=>lip(q,.217,.033))
 curb([nw.curb,lip(W[1],-.22,-.04,.072),lip([-58.8,-540.65],-.22,-.045,.004),
      lip(W[2],-.22,-.045,.004),lip(W[3],-.22,-.045,.004),lip(W[4],-.22,-.05,.004),
      ...west,sw.curb])
 curb([ne.curb,lip(N[1],.217,.03,.107),...north,
      lip([-45.41,-539.14],.217,.035,.026),lip(N[9],.21,.035,.004),
      lip(site.crossings.mainSouthRail[1],.22,-.109,.004),
      lip(site.crossings.entranceEastRail[0],.152,-.155,.004),lip(N[14],.107,-.179,.054),
      lip(N[15],.027,-.213,.078),northTip])
 curb([southTip,lip([-39.67,-523.541],-.022,.219,.07),lip([-40.577,-523.82],-.035,.217),
      lip(S[1],.022,.217),lip([-45.71,-523.65],.04,.217,.025),
      lip(S[2],.043,.202,.004),lip(S[3],.068,.197,.004),
      lip(S[4],.138,.157,.004),lip(S[5],.171,.12,.004),
      lip([-49.58,-521.11],.181,.105,.013),lip(S[6],.187,.11,.052),
      ...south,se.curb])

 // West. Continue the raised walk behind the bay opposite 497. The
 // dashed survey centerline terminates on the boarding island, but the
 // two existing paths also need a continuous connection to the crossing.
 const w=toe([[[-58.817,-540.628],-.146,-.024],[site.crossings.mainNorthRail[0],-.146,-.024],
     [[-59.276,-538.54],-.146,-.027],[site.crossings.mainSouthRail[0],-.146,-.029],
     [[-59.645,-537.291],-.14,-.042],[[-59.986,-536.978],-.137,-.066]])
 const westHead=[w[0],p(-60.743,-540.287)],westFoot=[w[5],p(-61.782,-537.46)]
 run([nw.walk,row(-59.55,-542.18,-61.16,-542.43,.085),westHead],concrete)
 run([westHead,[w[1],p(-60.94,-539.8)],[w[2],p(-61.31,-538.594)],
      [w[3],p(-61.39,-538.25)],[w[4],p(-61.6,-537.61)],westFoot],concrete)
 const stop=site.pads.southbound0053
 // The concrete waiting area extends across the last sliver of verge
 // to the curb, keeping its surveyed back edge and post anchor fixed.
 const rear=(i,t)=>{
   const [x,z]=mix(W[i],W[i+1],t)
   return p(x-.217,z-.03)
 }
 const westStop=[rear(11,.393),p(...stop[0])]
 const westEnd=[rear(12,.929),p(...stop[4])]
 run([westFoot,row(-61.702,-534.46,-63.209,-535.126),row(-63.06,-531.692,-64.615,-532.061),
      row(-63.525,-530.21,-65.119,-530.477),row(-65.025,-520.36,-66.697,-520.703),
      row(-66.589,-510.25,-68.667,-510.581),[rear(10,0),p(-69.241,-508.09)],
      [rear(11,0),p(-69.266,-506.65)],westStop],asphalt)
 run([westStop,[rear(12,0),p(-69.218,-503.725)],
      [rear(12,.4),p(...stop[5])],westEnd],concrete)
 run([westEnd,row(-66.641,-497.15,-68.34,-497.452),sw.walk],asphalt)

 // East bay. Use the dark, jointless surface across the approach.
 const pad=site.pads.northbound0054
 const board=[p(-43.612,-549.411),p(...pad[1])]
 const boardEnd=[p(-44.451,-544.202),p(...pad[2])]
 const ramp=row(-45.094,-541.337,-43.44,-541.109,.085)
 const e=toe([[N[9],.15,.01],[[-45.624,-537.624],.15,.01],
      [[-45.708,-536.512],.15,.01],[site.crossings.mainSouthRail[1],.17,-.075],
      [site.crossings.entranceEastRail[0],.082,-.126]])
 const turn=[e[0],p(-43.90,-537.973)]
 // The fillet narrows to a point where the raised curb returns.
 top(mesh(ramp[0]),ramp[0],p(...N[9],.008),e[0],ramp[0],asphalt)
 // The two bars share a low corner. Closing directly to the rounded road
 // centerline margin leaves a bare triangle between their endpoints.
 const corner=[e[3],e[4]]
 run([ne.walk,row(-42.114,-576.116,-40.443,-575.839,.095),
      ...[N[2],N[3],N[4],N[5],N[6]].map(([x,z])=>row(x+.217,z+.033,x+1.913,z+.295)),
      board],asphalt)
 run([board,boardEnd],concrete)
 run([boardEnd,ramp],asphalt)
 run([ramp,turn,[e[1],p(-43.721,-537.885,.084)],
      [e[2],p(-42.858,-535.683,.067)],corner],concrete)

 // South corner and T junction. The eastbound branch shares its entire
 // first edge with the landing and joins the continuation at +31 mm.
 const upper=toe([[site.crossings.entranceWestRail[1],.076,.13],
                  [site.crossings.entranceEastRail[1],.076,.13]])
 const branchA=p(-45.023,-522.801,.074),branchB=p(-45.271,-520.675,.079)
 const bend=row(-49.52,-520.694,-46.612,-520.431,.053,.084)
 const lower=row(-49.50,-518.842,-47.629,-518.571)
 run([upper,[p(-49.28,-521.764,.029),branchA],
      [p(-49.423,-521.21,.044),branchB],bend,
      row(-49.529,-520.018,-47.329,-519.901),lower],concrete)
 run([[branchA,branchB],row(-42.84,-522.607,-43.05,-520.322,.052),
      row(-38.5,-522.104,-38.5,-519.704,.031)],asphalt)
 run([lower,row(-49.749,-516.42,-47.978,-516.166,.071),
      row(-50.233,-512.289,-48.522,-512.015,.089),se.walk],asphalt)
}
