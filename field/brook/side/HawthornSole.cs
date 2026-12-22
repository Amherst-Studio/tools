using UnityEngine;

namespace Amherst {
    public sealed partial class Neighborhood {
        // 7741 only. The normal walk stride spans more than three .225 m
        // treads. Alternate two-tread steps at the game's existing speed,
        // using the actual packed lips so a change in heading or FPS cannot
        // advance a planted foot. The knees still use the shared IK solver.
        bool HawthornAxis(Vector3 root,out Vector3 start,out Vector3 up,out float length,
                          out float s,out float margin){
            start=up=default;
            length=s=margin=0;
            if(root.x<731 || root.x>735 || root.z<1128 || root.z>1133)return false;
            var lo=gableLips[0];
            Vector3 Middle(GableLip lip)=>new Vector3(lip.x+lip.dx*lip.width*.5f,0,-lip.z-lip.dz*lip.width*.5f);
            start=Middle(lo);
            var span=Middle(gableLips[9])-start;
            length=span.magnitude;
            if(length<1)return false;
            up=span/length;
            s=Vector3.Dot(root-start,up);
            margin=lo.width*.5f-Mathf.Abs(Vector3.Dot(root-start,Vector3.Cross(Vector3.up,up)));
            return margin>0&&s>-.64f&&s<length+.78f;
        }
        public float HawthornCadence(Vector3 root,Vector3 forward,out float phase,out float grade){
            phase=grade=0;
            if(!HawthornAxis(root,out _,out var up,out float length,out float s,out float margin))return 0;
            float facing=Vector3.Dot(forward,up);
            // Wrist extrema measured in the three cooked walk clips relative
            // to the foot plants below. Fade before turning on the landing.
            float cycles=s/(4*(length/9));
            phase=facing>=0 ? .767f+cycles : .156f-cycles;
            float blend=Mathf.Min((s+.64f)/.60f,Mathf.Min((length+.325f-s)/.46f,margin/.26f));
            // Positive uphill. The look and weight transfer follow the same
            // approach fade as the actual arm swing on this flight.
            grade=Mathf.Sign(facing)*Mathf.Atan2(gableLips[9].top-gableLips[0].top,length)*Mathf.Rad2Deg;
            return Mathf.Abs(facing)*Mathf.SmoothStep(0,1,blend);
        }
        public float HawthornSole(Vector3 root,Vector3 forward,int sign,float gait,float heel,
                                  ref Vector3 target){
            if(!HawthornAxis(root,out var start,out var up,out float length,out float s,out float margin))return 0;
            var across=Vector3.Cross(Vector3.up,up);
            var lo=gableLips[0];
            var hi=gableLips[9];
            float blend=Mathf.Min((s+.64f)/.26f,Mathf.Min((length+.78f-s)/.18f,margin/.26f));
            if(blend<=0)return 0;
            blend=Mathf.SmoothStep(0,1,blend);
            // A planted shoe is longer than the tread. Set its uphill end
            // just short of the riser. The offset allows for the actual
            // cooked length from the ankle and the width on oblique steps.
            float run=length/9,angle=Vector3.Dot(forward,up);
            float edge=(angle>0?.225f:-.097f)*angle+.070f*Mathf.Abs(Vector3.Dot(forward,across));
            float station=s/run+1.4f;
            float fraction=Mathf.Repeat(station-sign,4);
            float k=station-fraction;
            float swing=Mathf.Clamp01((fraction-2)*.5f);
            float standing=fraction<2?k:k+2;
            float reach=k+4*Mathf.SmoothStep(0,1,(swing-.18f)/.82f);
            float toe=Mathf.Min(length+.64f,(Mathf.Lerp(standing,reach,gait)+1)*run-.030f);
            var point=target+up*(toe-edge-Vector3.Dot(target-start,up));
            float bottom=Data.Height(new Vector2(point.x,-point.z));
            float Level(float i)=>i<0?bottom:Mathf.Lerp(lo.top,hi.top,i/9);
            float lift=Mathf.Lerp(Level(k),Level(k+4),Mathf.SmoothStep(0,1,swing/.86f))
                       +.095f*Mathf.Sin(swing*Mathf.PI);
            // Establish clearance before crossing each leading edge.
            float support=bottom;
            for(int i=0;i<10;i++){
                float d=toe-i*run;
                if(d<=-.026f)break;
                support=Mathf.SmoothStep(support,gableLips[i].top,(d+.026f)/.026f);
            }
            point.y=Mathf.Max(support,Mathf.Lerp(Level(standing),lift,gait))+heel+.008f;
            target=Vector3.Lerp(target,point,blend);
            return blend;
        }
    }
}
