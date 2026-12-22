// TOA09 DECK 6009 only. This registration reuses the existing handcrafted
// boards(), doors, lanterns, flower pots, post details and YardFloor contacts.
// All four measured nodes plus the independent lidar fit are in deck-survey.json.
import survey from './deck-survey.json' with {type:'json'}
export function deck6009(h){
 const {x,z,yaw,base,minU:l,maxU:r,backV:back,wallV:t,deckY:deck}=survey.fit
 if(h.x!==x||h.z!==z||Math.abs(h.yaw-yaw)>1e-6||h.base!==base)
   throw Error('Register structure 4571 before placing its rear deck')
 const door=(l+r)/2
 return {id:6009,l,r,back,t,depth:t-back,door,i:0,anchor:[door,back],deck,side:0}
}
// Straight rectangular stringers follow the walking pitch with their upper
// surface 42 mm below the downhill edge of each walking cap. Join the upper
// end to the platform and bury the lower end in the first riser.
export function deckBeam6009(m,A,B,deck,target,drop){
 const [u,v]=A
 const section=z=>{
   const y=deck-drop-.042+(z-v)*(target-(deck-drop))/(B[1]-v)
   return [[u-.036,y,z],[u-.036,y-.186,z],[u+.036,y-.186,z],[u+.036,y,z]]
 }
 const a=section(v+.095),b=section(B[1]+.012)
 for(let i=0;i<4;i++){
   const j=(i+1)%4
   m.quad(a[j],a[i],b[i],b[j],'#75573c')
 }
 m.quad(...a,'#75573c')
 m.quad(...b.slice().reverse(),'#75573c')
}
