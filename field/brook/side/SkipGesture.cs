using UnityEngine;

namespace Amherst {
    public sealed partial class Homecoming {
        // The normal pose and foot IK run first. The gesture is a short
        // additive layer from Spine1 up, driven by the beach game's clock.
        float skipPoseWeight,skipDraw;
        bool SkipPoseProbe(out Vector3 hand,out float weight){
            hand=activePerson.right.wrist.position;
            weight=skipPoseWeight;
            return weight>0;
        }

        void SkipGesture(CastRig rig){
            bool aiming=PondAiming;
            float time=PondThrowTime;
            if(!aiming&&(time<0||time>=.8f)){skipDraw=0;return;}
            if(!walking||onFootView||inspecting||!walker.gameObject.activeSelf)return;
            var line=PondThrowDirection;
            var forward=new Vector3(line.x,0,-line.y);
            float facing=Vector3.Dot(forward,walker.forward);
            if(facing<.6f||gaitBlend>=1)return;
            if(aiming)skipDraw=Mathf.SmoothStep(0,1,PondAimTime/.29f);
            float draw=aiming?skipDraw:Mathf.SmoothStep(skipDraw,1,time/.12f);
            float settle=aiming?0:Mathf.SmoothStep(0,1,(time-.31f)/.49f);
            float weight=draw*(1-settle)*Mathf.SmoothStep(0,1,(facing-.6f)/.32f)
                               *Mathf.SmoothStep(1,0,gaitBlend);
            if(weight<=0)return;
            skipPoseWeight=weight;
            // Keep looking over the water as the right shoulder winds back
            // and rolls forward. Ease past the release before relaxing.
            float sweep=aiming?0:Mathf.SmoothStep(0,1,time/.25f);
            float snap=4*sweep*(1-sweep);
            var frame=Quaternion.LookRotation(forward,Vector3.up);
            var head=rig.head.rotation;
            var twist=Quaternion.Euler(7+6*sweep,25-52*sweep,-9-5*snap);
            rig.spine.rotation=frame*Quaternion.Slerp(Quaternion.identity,twist,weight)
                *Quaternion.Inverse(frame)*rig.spine.rotation;
            rig.head.rotation=Quaternion.Slerp(rig.head.rotation,head,.88f);
            // Sidearm arc. Scale goals by each rig's measured arm length.
            float arc=(-51+174*sweep)*Mathf.Deg2Rad;
            float radius=.76f+.12f*snap-.074f*sweep;
            var reach=new Vector3(radius*Mathf.Cos(arc),-.42f+.132f*sweep,radius*Mathf.Sin(arc));
            var brace=new Vector3(-.29f-.30f*sweep,-.52f-.23f*sweep,.68f-.88f*sweep);
            SkipArm(rig.left,frame,brace,new Vector3(-.85f,-.83f,-.15f),weight,0);
            SkipArm(rig.right,frame,reach,new Vector3(.18f,-.48f,-1),weight,
                aiming?1:1-Mathf.SmoothStep(0,1,(time-.069f)/.073f));
            if(time>=.12f)CapturePondRelease(rig.right.wrist.position);
        }

        static void SkipArm(BodySide side,Quaternion frame,Vector3 reach,Vector3 pole,
                            float weight,float hold){
            var arm=side.upper;
            var elbow=side.lower;
            var hand=side.wrist;
            var shoulderRest=arm.localRotation;
            var elbowRest=elbow.localRotation;
            float length=Vector3.Distance(arm.position,elbow.position)+Vector3.Distance(elbow.position,hand.position);
            Reach(arm,elbow,hand,arm.position+frame*reach*length,frame*pole);
            arm.localRotation=Quaternion.Slerp(shoulderRest,arm.localRotation,weight);
            elbow.localRotation=Quaternion.Slerp(elbowRest,elbow.localRotation,weight);
            if(side.sign<0)return;
            // A low wrist, flat palm and curled fingers open at release.
            var tip=side.digits[2,0].position-hand.position;
            var width=side.digits[1,0].position-side.digits[4,0].position;
            var handFrame=Quaternion.LookRotation(tip,Vector3.Cross(tip,width));
            var axis=(hand.position-elbow.position).normalized;
            var wanted=Quaternion.LookRotation(axis,Vector3.down);
            hand.rotation=Quaternion.Slerp(Quaternion.identity,wanted*Quaternion.Inverse(handFrame),weight*.72f)*hand.rotation;
            if(hold<=0)return;
            var bend=(side.digits[1,0].position-side.digits[4,0].position).normalized;
            for(int i=1;i<=4;i++){
                var curl=Quaternion.AngleAxis((-11-i*4)*weight*hold,bend);
                for(int j=0;j<=2;j++){
                    var joint=side.digits[i,j];
                    joint.rotation=curl*joint.rotation;
                }
            }
        }
    }
}
