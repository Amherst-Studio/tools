using System;
using System.IO;
using System.Collections.Generic;
using UnityEngine;

namespace Amherst {
    public sealed partial class Homecoming {
        // The Rocketbox source clips are sampled offline (TravelBake). One rig
        // per person, reparented at the F transition. Only one can be visible.
        Transform walker,driver,castStore;
        int traveler;
        float stride,pace,runWeight,idleTime,seatTime;
        float gaitBlend,landingLift;
        int landingSide;
        readonly CastRig[] travelers=new CastRig[3];
        CastRig activePerson;

        readonly struct JointPose {
            public readonly Vector3 p;
            public readonly Quaternion q;
            public JointPose(BinaryReader r){
                p=new Vector3(r.ReadSingle(),r.ReadSingle(),r.ReadSingle());
                q=new Quaternion(r.ReadSingle(),r.ReadSingle(),r.ReadSingle(),r.ReadSingle()).normalized;
            }
            public JointPose(JointPose a,JointPose b,float t){
                p=Vector3.LerpUnclamped(a.p,b.p,t);
                q=Quaternion.LerpUnclamped(a.q,b.q,t);
            }
        }
        sealed class MotionTrack {
            public readonly float duration;
            readonly int joints,count;
            public readonly JointPose[] samples;
            public MotionTrack(BinaryReader reader,int size){
                joints=size;count=reader.ReadInt32();duration=reader.ReadSingle();
                if(count<1||count>4096||!(duration>0))throw new InvalidDataException("Traveler track length");
                samples=new JointPose[joints*count];
                for(int i=0;i<samples.Length;i++)samples[i]=new JointPose(reader);
            }
            public void Apply(Transform[] skeleton,float phase,float weight=1,float amplitude=1){
                if(weight<=0)return;
                float f=Mathf.Repeat(phase,1)*count;
                int k=Mathf.Min(count-1,(int)f),a=k*joints,b=((k+1)%count)*joints;
                for(int j=0;j<joints;j++){
                    JointPose pose=new JointPose(samples[a+j],samples[b+j],f-k);
                    if(amplitude<1)pose=new JointPose(samples[j],pose,amplitude);
                    Transform bone=skeleton[j];
                    if(weight>=1)bone.SetLocalPositionAndRotation(pose.p,pose.q);
                    else bone.SetLocalPositionAndRotation(
                        Vector3.LerpUnclamped(bone.localPosition,pose.p,weight),
                        Quaternion.LerpUnclamped(bone.localRotation,pose.q,weight));
                }
            }
        }
        sealed class BodySide {
            public readonly Transform upper,lower,wrist,thigh,knee,ankle,toe,lid,bottom,eye;
            public readonly Transform[,] digits=new Transform[5,3];
            public readonly float heelHeight,toeHeight;
            public readonly int sign;
            public readonly Quaternion restFoot;
            public bool planted;
            Vector3 contact;
            public Vector3 PinToe(Vector3 toePosition,float lift){
                // Keep the toe on the same piece of pavement from touchdown
                // until toe-off. Ease out before it swings through.
                float hold=1-Mathf.SmoothStep(0,1,Mathf.InverseLerp(.012f,.042f,lift));
                var delta=contact-toePosition;
                delta.y=0;
                var correction=planted&&delta.sqrMagnitude<.24f*.24f?
                    Vector3.ClampMagnitude(delta,.092f)*hold:Vector3.zero;
                contact=toePosition+correction;
                planted=hold>0;
                return correction;
            }
            public BodySide(Dictionary<string,Transform> lookup,Transform body,int sign){
                this.sign=sign;
                string side=sign<0?"Bip01 L":"Bip01 R";
                Transform Find(string name)=>lookup[side+" "+name];
                upper=Find("UpperArm");lower=Find("Forearm");wrist=Find("Hand");
                thigh=Find("Thigh");knee=Find("Calf");ankle=Find("Foot");toe=Find("Toe0");
                for(int i=0;i<5;i++)for(int j=0;j<3;j++)
                    digits[i,j]=Find("Finger"+i+(j==0?"":j.ToString()));
                lookup.TryGetValue(side+"EyeBlinkTop",out lid);
                lookup.TryGetValue(side+"EyeBlinkBottom",out bottom);
                lookup.TryGetValue(side+"Eye",out eye);
                // Different sole thicknesses. Sample the cooked neutral pose once.
                heelHeight=body.InverseTransformPoint(ankle.position).y;
                toeHeight=body.InverseTransformPoint(toe.position).y;
                restFoot=Quaternion.Inverse(body.rotation)*ankle.rotation;
            }
            public void Blink(float t,Quaternion look){
                if(eye)eye.rotation=look*eye.rotation;
                if(t<=0||!lid||!bottom)return;
                var gap=bottom.position-lid.position;
                lid.position+=gap*(.74f*t);bottom.position-=gap*(.21f*t);
            }
            public void RestArm(Vector3 right,float elbow,float rest){
                upper.rotation=Quaternion.AngleAxis(elbow*.4f*rest,right)*upper.rotation;
                lower.rotation=Quaternion.AngleAxis(-elbow*rest,right)*lower.rotation;
            }
        }
        sealed class CastRig {
            public readonly Transform body,pelvis,head,spine;
            public int glance,blink;
            public float lookTime,blinkTime,posture;
            public Vector2 eyes,nod;
            public readonly Transform[] joints;
            public readonly MotionTrack idle,walk,run,seat;
            public readonly Dictionary<string,Transform> named=new Dictionary<string,Transform>();
            public readonly BodySide left,right;
            public CastRig(int id,Transform store){
                const string path="Afterhours/People/";
                var prefab=Resources.Load<GameObject>(path+"Traveler"+id);
                var file=Resources.Load<TextAsset>(path+"poses"+id);
                if(!prefab||!file)throw new InvalidDataException("Missing baked Traveler "+id);
                body=UnityEngine.Object.Instantiate(prefab,store,false).transform;
                body.gameObject.SetActive(false);
                foreach(var joint in body.GetComponentsInChildren<Transform>(true))
                    if(joint.name.StartsWith("Bip01",StringComparison.Ordinal))named.Add(joint.name,joint);
                using(var reader=new BinaryReader(new MemoryStream(file.bytes,false))){
                    int n=reader.ReadInt32();
                    if(n!=named.Count)throw new InvalidDataException("Traveler skeleton mismatch "+id);
                    joints=new Transform[n];
                    for(int j=0;j<n;j++)joints[j]=named[reader.ReadString()];
                    idle=new MotionTrack(reader,n);walk=new MotionTrack(reader,n);
                    run=new MotionTrack(reader,n);seat=new MotionTrack(reader,n);
                    if(reader.BaseStream.Position!=reader.BaseStream.Length)
                        throw new InvalidDataException("Unexpected data after Traveler "+id);
                }
                Resources.UnloadAsset(file);
                idle.Apply(joints,0);
                pelvis=named["Bip01 Pelvis"];head=named["Bip01 Head"];
                spine=named["Bip01 Spine1"];
                glance=id*2;blink=id;blinkTime=2.27f+id*.85f;
                posture=id*2.1f;
                left=new BodySide(named,body,-1);right=new BodySide(named,body,1);
                var skin=body.GetComponentInChildren<SkinnedMeshRenderer>(true);
                skin.updateWhenOffscreen=false;
                skin.skinnedMotionVectors=true;
                skin.motionVectorGenerationMode=MotionVectorGenerationMode.Object;
                // Sampled motion has no Animator to maintain renderer bounds.
                // Size this in root-bone space, allowing a running stride.
                var boundRoot=skin.rootBone?skin.rootBone:skin.transform;
                var size=boundRoot.lossyScale;
                var extent=new Vector3(2.9f/Mathf.Abs(size.x),2.9f/Mathf.Abs(size.y),2.9f/Mathf.Abs(size.z));
                skin.localBounds=new Bounds(boundRoot.InverseTransformPoint(pelvis.position),extent);
            }
        }
        void CreateTravelers(){
            walker=new GameObject("On foot").transform;
            driver=new GameObject("At the wheel").transform;
            driver.SetParent(car,false);
            castStore=new GameObject("Travelers at rest").transform;
            castStore.gameObject.SetActive(false);
            for(int i=0;i<travelers.Length;i++)travelers[i]=new CastRig(i,castStore);
            ChooseTraveler(0);
        }
        void ChooseTraveler(int index){
            if(index<0||index>=travelers.Length)throw new ArgumentOutOfRangeException(nameof(index));
            if(activePerson!=null){
                activePerson.body.gameObject.SetActive(false);
                activePerson.body.SetParent(castStore,false);
            }
            traveler=index;
            activePerson=travelers[traveler];
            PosePerson(0);
            activePerson.body.gameObject.SetActive(true);
        }
        void NextTraveler()=>ChooseTraveler((traveler+1)%travelers.Length);
        void AdvanceStride(float amount,bool running){
            // Per-cycle horizontal travel, measured from the original FBX
            // hips. A rejected movement never advances the gait.
            float walk=traveler==1?1.597f:1.496f,run=traveler==1?2.632f:2.357f;
            // Enter on the right support foot at a phase matching its idle
            // location. Resuming mid-step keeps the current phase.
            if(pace==0&&gaitBlend==0)stride=-(traveler==1?.05f:.068f)*(2*Mathf.PI);
            float cycle=Mathf.Lerp(walk,run,running?Mathf.Max(runWeight,.5f):Mathf.Min(runWeight,.5f));
            stride=Mathf.Repeat(stride+amount*(2*Mathf.PI)/cycle,2*Mathf.PI);
        }
        void PosePerson(float dt){
            skipPoseWeight=0;
            var rig=activePerson;
            float stair=0;
            var mount=walking?walker:driver;
            if(driver.parent!=car)driver.SetParent(car,false);
            if(rig.body.parent!=mount){
                rig.body.SetParent(mount,false);
                rig.left.planted=rig.right.planted=false;
                gaitBlend=pace;landingSide=0;
            }
            if(driver.gameObject.activeSelf==walking)driver.gameObject.SetActive(!walking);
            rig.body.localPosition=Vector3.zero;
            if(walking){
                idleTime=Mathf.Repeat(idleTime+dt,rig.idle.duration);
                if(!walker.gameObject.activeSelf){
                    rig.left.planted=rig.right.planted=false;
                    gaitBlend=pace;landingSide=0;
                    return;
                }
                // The collision body stops immediately. Let the swing leg
                // finish its arc before returning to a planted idle.
                if(pace<gaitBlend&&landingSide==0&&gaitBlend>.55f){
                    Vector3 diff=rig.left.ankle.position-rig.right.ankle.position;
                    landingSide=diff.y-.12f*Vector3.Dot(walker.forward,diff)>0?-1:1;
                }
                gaitBlend=Mathf.Max(pace,gaitBlend-dt*5);
                if(gaitBlend<=pace)landingSide=0;
                float arc=landingSide==0?0:Mathf.Sin(Mathf.PI*gaitBlend);
                landingLift=.078f*arc*arc;
                float phase=stride/(2*Mathf.PI);
                float drive=Mathf.SmoothStep(0,1,gaitBlend);
                float sprint=Mathf.SmoothStep(0,1,runWeight);
                if(drive<1)rig.idle.Apply(rig.joints,idleTime/rig.idle.duration);
                if(drive>0){
                    // Weights after the two successive interpolations are
                    // 1-drive, drive*(1-sprint), drive*sprint.
                    float running=drive*sprint;
                    if(running<1)rig.walk.Apply(rig.joints,phase,(drive-running)/(1-running));
                    rig.run.Apply(rig.joints,phase,running);
                    // Keep the opposite arm forward when the stair solver
                    // plants each shoe. Ordinary stride keeps advancing.
                    if(floor==null&&sprint<1){
                        float stairs=town.HawthornCadence(walker.position,walker.forward,out float cycle,out float grade);
                        if(stairs>0){
                            float blend=drive*(1-sprint)*stairs;
                            rig.walk.Apply(rig.joints,cycle,blend);
                            stair=blend*grade;
                        }
                    }
                }
                PlantFeet(rig,dt);
            }else{
                seatTime=Mathf.Repeat(seatTime+dt,rig.seat.duration);
                SeatTraveler(rig,seatTime/rig.seat.duration);
            }
            Attention(rig,dt,stair);
            if(walking)SkipGesture(rig);
        }

        // Yaw, pitch and seconds to hold. Eyes lead a change of attention,
        // then settle back as the head catches up. The blink clock stays
        // independent of clip wraps, so a short looping idle can't reset it.
        static readonly Vector3[] glances={
            new Vector3(6,2,1.9f),new Vector3(0,0,2.7f),new Vector3(-9,3,1.5f),
            new Vector3(-13,-2,1.2f),new Vector3(-2,1,3.1f),new Vector3(3,5,1.4f),
            new Vector3(14,-1,1.7f),new Vector3(0,2,2.4f),new Vector3(-5,3,1.1f)
        };
        static readonly float[] blinkGaps={3.71f,2.68f,4.43f,3.09f,2.05f,4.78f};
        void Attention(CastRig rig,float dt,float stair){
            // Spine1 is above the hips. Lean into a climb, then keep the
            // shoulders balanced and glance at upcoming treads on descent.
            if(stair!=0){
                float lean=stair*(stair>0?.205f:.026f);
                float pitch=stair*(stair>0?.15f:-.47f);
                var right=walker.right;
                rig.spine.rotation=Quaternion.AngleAxis(lean,right)*rig.spine.rotation;
                rig.head.rotation=Quaternion.AngleAxis(pitch-lean,right)*rig.head.rotation;
            }
            rig.lookTime+=dt;
            if(rig.lookTime>=glances[rig.glance].z){
                rig.lookTime-=glances[rig.glance].z;
                rig.glance=(rig.glance+1)%glances.Length;
            }
            Vector2 target=glances[rig.glance];
            target*=walking?Mathf.Lerp(1,.25f,pace):.17f;
            if(walking&&!inspecting){
                float yaw=Angle(bodyAngle,heading+gaze)*Mathf.Rad2Deg;
                if(Mathf.Abs(yaw)<100)target.x+=Mathf.Clamp(yaw,-22,22)*(1-pace);
            }
            rig.eyes=Vector2.Lerp(rig.eyes,target,1-Mathf.Exp(-30*dt));
            rig.nod=Vector2.Lerp(rig.nod,target*.72f,1-Mathf.Exp(-5*dt));
            Quaternion frame=walking?walker.rotation:car.rotation;
            var inverse=Quaternion.Inverse(frame);
            var head=rig.nod;
            rig.head.rotation=frame*Quaternion.Euler(head.y,head.x,0)*inverse*rig.head.rotation;
            var eye=Vector2.ClampMagnitude(rig.eyes-head,9);
            if(stair<0)eye.y=Mathf.Min(9,eye.y-.18f*stair);
            var look=frame*Quaternion.Euler(eye.y,eye.x,0)*inverse;
            rig.blinkTime-=dt;
            if(rig.blinkTime<-.195f){
                rig.blink=(rig.blink+1)%blinkGaps.Length;
                rig.blinkTime+=.195f+blinkGaps[rig.blink];
            }
            float blink=rig.blinkTime>-.07f?Mathf.SmoothStep(.055f,1,-rig.blinkTime/.06f)
                :Mathf.SmoothStep(1,.055f,(-rig.blinkTime-.07f)/.125f);
            // The standing idle clip already contains one complete blink.
            if(walking)blink=Mathf.Lerp(.055f,blink,pace);
            rig.left.Blink(blink,look);rig.right.Blink(blink,look);
        }

        // Rigid two-link solver. Preserve the sampled twist and skin bind
        // lengths, including when an ankle or wheel lies just out of reach.
        static void Reach(Transform root,Transform middle,Transform end,Vector3 goal,Vector3 bend){
            Vector3 a=root.position,b=middle.position,c=end.position;
            float u=(b-a).magnitude,v=(c-b).magnitude;
            Vector3 line=goal-a;
            float distance=line.magnitude;
            if(distance<.0001f||u<.001f||v<.001f)return;
            line/=distance;
            float d=Mathf.Clamp(distance,Mathf.Abs(u-v)+.0005f,u+v-.0005f);
            float along=(u*u-v*v+d*d)/(2*d);
            float height=Mathf.Sqrt(Mathf.Max(0,u*u-along*along));
            Vector3 side=Vector3.ProjectOnPlane(bend,line);
            if(side.sqrMagnitude<.0001f)side=Vector3.ProjectOnPlane(b-a,line);
            Vector3 pivot=line*along+side.normalized*height;
            root.rotation=Quaternion.FromToRotation(b-a,pivot)*root.rotation;
            middle.rotation=Quaternion.FromToRotation(end.position-middle.position,line*d-pivot)*middle.rotation;
        }
        float FootSurface(Vector3 world){
            var p=new Vector2(world.x,-world.z);
            float lift=floor!=null?(Mathf.Abs(floor.Across(p))>floor.carriageway*.5f?.19f:0)
                :Mathf.Max(FrontDeck(p),town.WalkLift(p));
            return data.spans.Position(p,floor,lift).y;
        }
        readonly struct FootTarget {
            public readonly Vector3 goal;
            public readonly Quaternion rotation;
            public readonly float bodyRise;
            public FootTarget(Homecoming game,BodySide side){
                Vector3 a=side.ankle.position,b=side.toe.position;
                float baseY=game.walker.position.y;
                float lift=game.landingSide==side.sign?game.landingLift:0;
                var pin=side.PinToe(b,Mathf.Max(lift,b.y-side.toeHeight-baseY));
                a+=pin;b+=pin;
                float floor=game.FootSurface(a),toeFloor=game.FootSurface(b);
                var sole=Vector3.ProjectOnPlane(b-a,Vector3.up);
                // Tilt planted feet onto ramps. On discontinuous stair risers
                // lift the foot to the higher tread instead of tipping it 90°.
                float clearance=Mathf.Min(a.y-side.heelHeight,b.y-side.toeHeight)-baseY;
                float stance=1-Mathf.SmoothStep(0,1,Mathf.InverseLerp(.018f,.13f,clearance));
                float incline=toeFloor-floor;
                Quaternion tilt=Quaternion.identity;
                if(sole.sqrMagnitude>.0064f&&Mathf.Abs(incline)<.065f)
                    tilt=Quaternion.Slerp(Quaternion.identity,Quaternion.FromToRotation(sole,sole+Vector3.up*incline),stance);
                rotation=tilt*side.ankle.rotation;
                float low=Mathf.Min(a.y-side.heelHeight-floor,(a+tilt*(b-a)).y-side.toeHeight-toeFloor);
                // Preserve the sampled swing as it leaves the ground.
                float raise=Mathf.Clamp((Mathf.Max(.006f,clearance)-low)*stance,-.19f,.205f);
                if(low<.003f)raise=Mathf.Max(raise,Mathf.Min(.209f,.003f-low));
                bodyRise=lift>0?0:raise;
                goal=a+Vector3.up*Mathf.Max(raise,lift>0?lift-low:raise);
                if(game.floor==null){
                    var placed=goal;
                    var mount=game.walker;
                    float weight=game.town.HawthornSole(mount.position,mount.forward,side.sign,
                        game.gaitBlend,side.heelHeight,ref placed);
                    if(weight>0){
                        goal=placed;
                        rotation=Quaternion.Slerp(rotation,mount.rotation*side.restFoot,weight);
                        bodyRise=Mathf.Lerp(bodyRise,-.063f,weight);
                    }
                }
            }
        }
        void SetFoot(BodySide side,FootTarget target){
            var pole=walker.forward+walker.right*(side.sign*.084f);
            Reach(side.thigh,side.knee,side.ankle,target.goal,pole);
            side.ankle.rotation=target.rotation;
        }
        void PlantFeet(CastRig rig,float dt){
            var left=new FootTarget(this,rig.left);
            var right=new FootTarget(this,rig.right);
            // Shift the hips over a supporting foot and let the spine and
            // elbows settle. Do this between measuring and solving the feet.
            if(gaitBlend<1){
                rig.posture=Mathf.Repeat(rig.posture+dt*.74f,Mathf.PI*2);
                float rest=1-Mathf.SmoothStep(0,1,gaitBlend);
                float bias=traveler==0?-.48f:traveler==1?.24f:.58f;
                float weight=bias+.41f*Mathf.Sin(rig.posture);
                var rightAxis=walker.right;
                rig.pelvis.position+=rest*(rightAxis*(.035f*weight)-Vector3.up*.009f);
                rig.pelvis.rotation=Quaternion.AngleAxis(weight*rest*5,Vector3.up)*rig.pelvis.rotation;
                rig.spine.rotation=Quaternion.AngleAxis(weight*rest*-8,Vector3.up)*
                    Quaternion.AngleAxis(weight*rest*2,walker.forward)*rig.spine.rotation;
                rig.left.RestArm(rightAxis,12-10*weight,rest);
                rig.right.RestArm(rightAxis,12+10*weight,rest);
            }
            // The lower planted foot limits how far down the hips can sit
            // before reaching the leg extension limit.
            float low=Mathf.Min(left.bodyRise,right.bodyRise);
            float high=Mathf.Max(left.bodyRise,right.bodyRise);
            float rise=Mathf.Clamp((low+high)*.39f,-.155f,.155f);
            rig.body.position+=Vector3.up*rise;
            SetFoot(rig.left,left);SetFoot(rig.right,right);
        }

        Vector3 leftGrip,rightGrip;
        void SeatTraveler(CastRig rig,float phase){
            TravelerCabin(out Vector3 seat,out Vector3 wheel,out float radius,out float size);
            // Seat rails and cushion compression for each skeleton. The
            // chair clips have 0.91 m and 0.80 m of height above the hip.
            bool compact=traveler==1;
            seat.y+=touring?(compact?.005f:-.022f):(compact?.004f:-.013f);
            seat.z+=touring?(compact?.056f:.045f):(compact?.082f:.061f);
            size+=touring?(compact?.025f:-.065f):(compact?.05f:-.026f);
            // The shoulder follows through on deep turns. Keep the head
            // facing into the corner as the driver leans toward the rim.
            float turn=CabinSteer/66f;
            float pitch=(touring?(compact?-5:-7):-4)+8*turn*turn;
            driver.localScale=Vector3.one*size;
            driver.SetLocalPositionAndRotation(seat,Quaternion.Euler(pitch,0,0));
            // Retain the breathing and gaze, attenuate large sideways
            // gestures from the original freely seated chair performance.
            rig.seat.Apply(rig.joints,phase,1,.32f);
            // Keep the pelvis on its cushion even as the chair idle shifts.
            rig.body.position+=driver.position-rig.pelvis.position;
            rig.head.rotation=car.rotation*Quaternion.Euler(-pitch-2,steering*7,0)*
                Quaternion.Inverse(car.rotation)*rig.head.rotation;
            var rim=Quaternion.Euler(20,0,0)*Quaternion.AngleAxis(CabinSteer,Vector3.forward);
            Vector3 midpoint=car.TransformPoint(wheel);
            var frame=car.rotation*rim;
            var x=radius*(frame*Vector3.right);
            leftGrip=midpoint-x;rightGrip=midpoint+x;
            PlaceArm(rig.left,leftGrip,frame);PlaceArm(rig.right,rightGrip,frame);
            Pedal(rig.left,seat);Pedal(rig.right,seat);
        }
        void PlaceArm(BodySide side,Vector3 grip,Quaternion frame){
            var hand=side.wrist;
            var fingers=side.digits;
            Vector3 toMiddle=fingers[2,0].position-hand.position;
            Vector3 toIndex=fingers[1,0].position-fingers[4,0].position;
            Quaternion palm=Quaternion.LookRotation(toMiddle,toIndex);
            Vector3 outwards=frame*Vector3.right*side.sign,forward=frame*Vector3.forward,up=frame*Vector3.up;
            Vector3 direction=(forward-.11f*outwards).normalized;
            Quaternion hold=Quaternion.LookRotation(direction,up)*Quaternion.Inverse(palm)*hand.rotation;
            Vector3 goal=grip+.026f*outwards-direction*(toMiddle.magnitude-.01f);
            Reach(side.upper,side.lower,hand,goal,car.right*(.64f*side.sign)-car.up-car.forward*.32f);
            hand.rotation=hold;
            // Pose fingers around the rim in hand space, irrespective of the
            // authored bone roll or which side of the wheel is being gripped.
            for(int i=1;i<=4;i++){
                Transform a=fingers[i,0],b=fingers[i,1],c=fingers[i,2];
                a.rotation=Quaternion.FromToRotation(b.position-a.position,.35f*forward-outwards)*a.rotation;
                b.rotation=Quaternion.FromToRotation(c.position-b.position,-forward-.79f*outwards)*b.rotation;
                c.rotation=Quaternion.AngleAxis(-side.sign*23,up)*c.rotation;
            }
        }
        void Pedal(BodySide side,Vector3 seat){
            Vector3 foot=new Vector3(seat.x+side.sign*(touring?.123f:.104f),touring?.254f:.209f,
                seat.z+(touring?.633f:.596f)+(side.sign<0?-.037f:0));
            Reach(side.thigh,side.knee,side.ankle,car.TransformPoint(foot),car.up+.1f*side.sign*car.right);
            side.ankle.rotation=car.rotation*Quaternion.Euler(-32,side.sign*4,0)*side.restFoot;
        }

        // Native QA reads the same skeleton that drives the visible skin.
        Transform TravelerBone(string name)=>activePerson.named[name];
        Vector3 TravelerGrip(bool left)=>left?leftGrip:rightGrip;
        float TravelerHeadroom(){
            float crown=car.InverseTransformPoint(activePerson.head.position).y+
                (traveler==1?.202f:traveler==2?.228f:.239f)*driver.localScale.y;
            return (touring?1.14f:1.023f)-crown;
        }
        float TravelerSole(bool left){
            var side=left?activePerson.left:activePerson.right;
            Vector3 heel=side.ankle.position,toe=side.toe.position;
            return Mathf.Min(heel.y-FootSurface(heel)-side.heelHeight,toe.y-FootSurface(toe)-side.toeHeight);
        }
    }
}
