// OSM way 217240410, in the same local metric frame as the terrain.
// Fit the setback and long sides to the outer corners. The porch depth
// and the opening in the rail are interpreted from the front elevation.
import plan from '../src/cherry-home.json' with {type:'json'}
export function planFor(x,z,a){
 const c=Math.cos(a),s=Math.sin(a)
 const pts=plan.corners.map(([u,v])=>[(u-x)*c+(v-z)*s,(v-z)*c-(u-x)*s])
 const side=(i,j,k)=>Math.round((pts[i][k]+pts[j][k])*50)/100
 const rim=side(4,5,0),back=side(1,2,1),porch=side(3,4,1)
 // The high gable ends fall inside the mapped bounds. The laser section
 // on the right covers wall returns at u≈9.5 and the lower western join
 // is visible from u≈-4.4. See scripts/porch-section.py.
 const left=-4.16,right=9.45
 // Separate this fitted garage from the untouched OSM footprint.
 const {anchor,wallU:outer,faceV:garage,doorU:bay,rearSillClearance}=plan.garageFit
 if(anchor[0]!==x||anchor[1]!==z||Math.abs(anchor[2]-a)>.00001)throw Error('Recheck 175 Cherry datum')
 const inner=side(0,1,0),rear=side(7,0,1)
 // Keep existing window centers and curtain seeds independent of the new wall.
 const sashOrigin=side(6,7,0),sashV=(rear+side(5,6,1))/2,rearBay=(sashOrigin+inner)/2
 const front=porch-2.36,door=2.7
 const rect=(x1,x2,z1,z2)=>{
    const u=(x1+x2)/2,v=(z1+z2)/2
    return [x+c*u-s*v,z+s*u+c*v,x2-x1,z2-z1,a,[]]
 }
 // The gap at the garage and the front steps remain open to walkers.
 // Keep the rail along the mapped side of the gallery. Extending
 // it past the corner obstructs the recessed garage behind it.
 const edge=rim-.08
 const boxes=[rect(left,right,back,front),rect(outer,inner,rear,garage),
  rect(edge,door-1.39,porch-.12,porch),rect(door+1.39,right,porch-.12,porch),
  rect(edge,edge+.12,front,porch),rect(right-.12,right,front,porch),
  rect(edge,left,garage,front),
  // Include the rear rails, but leave a 1.82 m clear gap for the steps.
  rect(left+1.03,left+1.14,back-3.37,back),rect(right-.26,right-.15,back-3.37,back),
  rect(left+1.03,door-.91,back-3.43,back-3.32),rect(door+.91,right-.15,back-3.43,back),
  rect(right,right+.67,-3.08,-1.2)]
 return {edge,left,right,back,front,porch,outer,inner,rear,garage,door,boxes,bay,rearBay,sashOrigin,sashV,rearSillClearance}
}
