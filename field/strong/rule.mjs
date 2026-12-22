import evidence from './evidence.json' with {type:'json'}

// One outbound R1-1 for the school exit (606229, sheet 12). The crossing
// itself remains uncontrolled. EVIDENCE.md documents the survey dates and
// uncertainty. The explicit paint code draws the only stop stripe here.
export function strongStop(roads,wayIds,profile){
 const {wayIndex:i,way,point:[,x,z]}=evidence.osm
 const [,type,path]=roads[i]
 if(i!==809||wayIds[i]!==way||type!==0||path.join()!=='44.1,285.6,49.9,203.3,50.5,196.6'||
    profile[i][3]?.join()!=='9.144,9.144,9.144')throw Error('Review Wildwood exit control against 809 and WorldData lane')
 // Driver.Limit evaluates the distance along the approaching road. Set its
 // plane through the *outbound lane's* intersection with the oblique line.
 const L=Math.hypot(x-path[0],z-path[1]),u=(x-path[0])/L,v=(z-path[1])/L
 const lane=1.524 // WorldData.RightLane, in metres to the right
 const [[ax,az],[bx,bz]]=evidence.ortho.stop,dx=bx-ax,dz=bz-az
 const t=((ax-x+lane*v)*dz-(az-z-lane*u)*dx)/(u*dz-v*dx)
 const px=x+t*u,pz=z+t*v
 // 2009 sign 11671, centered on four 2015 non-ground returns. This
 // estimates the historic upright, not a sign-face survey from 2025.
 const [sx,sz]=evidence.laser.support.INFRA11671.centroid
 const span=(sx-px)*u+(sz-pz)*v,reach=(sz-pz)*u-(sx-px)*v
 return [px,pz,u,v,profile[i][3][1]/2,1,0,0,i,-16,span,0,reach]
}
