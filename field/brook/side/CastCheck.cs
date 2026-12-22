using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.InputSystem;

namespace Amherst {
    public sealed partial class Homecoming {
        // State is populated only in a dedicated -amherstTest -castCheck player.
        // The test drives the same controls as the player, including input guards.
        readonly HashSet<Key> castTaps = new HashSet<Key>();
        readonly HashSet<Key> castHeld = new HashSet<Key>();
        readonly List<string> castFaults = new List<string>();

        void CastExpect(bool condition,string label){
            if(condition)return;
            castFaults.Add(label);
            Debug.LogError("AMHERST cast fault "+label);
        }
        IEnumerator CastKey(Key key){
            Require(testing&&page==0&&!cleanFrame,"cast controls in gameplay");
            castTaps.Add(key);
            yield return null;
            castTaps.Remove(key);
        }
        // Closeups freeze the live pose. No cloning, relighting or swapping meshes.
        IEnumerator CastLook(string name,Transform root,Vector3 from,Vector3 at,float fov){
            cleanFrame=true;
            lens.transform.position=root.TransformPoint(from);
            lens.transform.LookAt(root.TransformPoint(at));
            lens.fieldOfView=fov;
            yield return Settle(5);
            yield return Shot(name);
            cleanFrame=false;
        }
        int CastSkins(Transform root,bool inspect=false){
            if(!root)return 0;
            int count=0;
            foreach(var r in root.GetComponentsInChildren<SkinnedMeshRenderer>()){
                if(!r.enabled||!r.gameObject.activeInHierarchy)continue;
                count++;
                if(!inspect)continue;
                Require(r.sharedMesh!=null&&r.bones.Length>0,"skinned character mesh with bones");
                CastExpect(r.sharedMaterials.Length>=r.sharedMesh.subMeshCount,"skin submesh materials");
                foreach(var m in r.sharedMaterials){
                    CastExpect(m!=null&&m.shader!=null&&m.shader.isSupported&&!m.shader.name.Contains("InternalErrorShader"),"avatar shader");
                }
            }
            return count;
        }
        void CastOccupancy(string tag){
            int seated=CastSkins(driver),standing=CastSkins(walker);
            CastExpect(seated==(walking?0:1)&&standing==(walking&&(!onFootView||inspecting)?1:0),tag+" duplicate or hidden body");
        }
        IEnumerator CastIdle(string tag){
            var head=TravelerBone("Bip01 Head");
            var initial=head.rotation;
            var lTop=TravelerBone("Bip01 LEyeBlinkTop");
            var lBottom=TravelerBone("Bip01 LEyeBlinkBottom");
            var rTop=TravelerBone("Bip01 REyeBlinkTop");
            var rBottom=TravelerBone("Bip01 REyeBlinkBottom");
            float open=0,closed=1,turn=0;
            bool shot=false;
            // One complete loop is 2.67 or 2.73 seconds in the imported clips.
            for(int j=0;j<174;j++){
                yield return null;
                float left=Vector3.Distance(lTop.position,lBottom.position);
                float right=Vector3.Distance(rTop.position,rBottom.position);
                open=Mathf.Max(open,Mathf.Min(left,right));
                closed=Mathf.Min(closed,Mathf.Max(left,right));
                turn=Mathf.Max(turn,Quaternion.Angle(initial,head.rotation));
                if(!shot&&closed<.0035f){shot=true;yield return Shot("blink-"+tag);}
            }
            CastExpect(shot&&open>.010f&&turn>.8f,tag+" eyelid and head movement");
            Debug.Log(FormattableString.Invariant($"AMHERST cast idle {tag} open={open:F4} closed={closed:F4} headTurn={turn:F1}"));
        }
        IEnumerator CastOrbit(string tag){
            Vector2 start=player;
            float bearing=heading;
            yield return CastKey(Key.Tab);yield return Settle(4);
            CastExpect(inspecting&&detail==0,tag+" Tab inspection");
            CastOccupancy(tag+" inspection");
            yield return Shot("orbit-"+tag);
            var eye=lens.transform.position;
            float angle=orbit,fov=lens.fieldOfView;
            castHeld.Add(Key.Q);
            for(int j=0;j<13;j++)yield return null;
            castHeld.Clear();
            float left=orbit-angle;
            CastExpect(left<-.28f&&Vector3.Distance(eye,lens.transform.position)>.5f,tag+" Q orbits left");
            castHeld.Add(Key.E);
            for(int j=0;j<20;j++)yield return null;
            castHeld.Clear();
            float right=orbit-angle;
            CastExpect(right>.11f,tag+" E orbits right");
            yield return CastKey(Key.Z);yield return Settle(4);
            CastExpect(detail==1&&lens.fieldOfView<fov-10,tag+" Z zooms");
            var projected=lens.WorldToViewportPoint(TravelerBone("Bip01 Head").position);
            CastExpect(projected.z>.1f&&Mathf.Abs(projected.x-.5f)<.12f&&Mathf.Abs(projected.y-.5f)<.24f,tag+" zoom frames the head");
            yield return Shot("detail-"+tag);
            if(walking&&Array.IndexOf(Environment.GetCommandLineArgs(),"-castBlink")>=0)yield return CastIdle(tag);
            yield return CastKey(Key.Z);
            CastExpect(detail==0&&Mathf.Abs(lens.fieldOfView-fov)<.1f,tag+" Z restores");
            yield return CastKey(Key.Tab);
            CastExpect(!inspecting&&Mathf.Abs(heading-bearing)<.001f&&Vector2.Distance(start,player)<.01f,tag+" Tab closes without moving");
            CastOccupancy(tag+" closed");
            Debug.Log(FormattableString.Invariant($"AMHERST cast orbit {tag} q={left:F3} e={right:F3} head={projected:F3}"));
        }
        void CastSeat(string tag){
            CastOccupancy(tag);
            Require(!walking&&CastSkins(driver,true)>0,tag+" seated mesh");
            var head=car.InverseTransformPoint(TravelerBone("Bip01 Head").position);
            var pelvis=car.InverseTransformPoint(TravelerBone("Bip01 Pelvis").position);
            float gap=TravelerHeadroom(),wrist=0,knuckle=0;
            foreach(bool left in new[]{true,false}){
                string prefix=left?"Bip01 L ":"Bip01 R ";
                var targetPoint=TravelerGrip(left);
                wrist=Mathf.Max(wrist,Vector3.Distance(TravelerBone(prefix+"Hand").position,targetPoint));
                var finger=TravelerBone(prefix+"Finger2");
                Require(finger!=null,"missing middle finger "+prefix);
                knuckle=Mathf.Max(knuckle,Vector3.Distance(finger.position,targetPoint));
            }
            Debug.Log(FormattableString.Invariant($"AMHERST cast seat {tag} head={head:F3} pelvis={pelvis:F3} clearance={gap:F3} wrist={wrist:F3} knuckle={knuckle:F3}"));
            CastExpect(gap>=0&&gap<.32f,tag+" headroom "+gap);
            CastExpect(wrist<.145f&&knuckle<.09f,tag+" hand clearance");
            CastExpect((touring?head.x<-.12f:Mathf.Abs(head.x)<.18f)&&Mathf.Abs(head.x-pelvis.x)<.20f,tag+" seat side");
            CastExpect(pelvis.y>.12f&&pelvis.y<.71f&&head.y-pelvis.y>.33f,tag+" seated height");
        }
        IEnumerator CastStride(int person,bool sprint,bool shots){
            string tag=(sprint?"run":"walk")+person;
            var start=player;
            castHeld.Add(Key.W);
            if(sprint)castHeld.Add(Key.LeftShift);
            float lift=0,swing=0;
            var left=TravelerBone("Bip01 L Foot");
            var right=TravelerBone("Bip01 R Foot");
            var head=TravelerBone("Bip01 Head");
            var a=walker.InverseTransformPoint(left.position);
            var b=walker.InverseTransformPoint(right.position);
            for(int j=0;j<22;j++){
                yield return null;
                var l=walker.InverseTransformPoint(left.position);
                var r=walker.InverseTransformPoint(right.position);
                lift=Mathf.Max(lift,Mathf.Max(TravelerSole(true),TravelerSole(false)));
                swing=Mathf.Max(swing,Mathf.Max(Vector3.Distance(a,l),Vector3.Distance(b,r)));
                CastExpect(!town.Blocked(player,.24f)&&!BridgeBarrier(player,.24f),tag+" blocked");
                CastExpect(walker.InverseTransformPoint(head.position).y>1.09f,tag+" head height");
            }
            castHeld.Clear();
            float distance=(player-start).magnitude;
            Debug.Log(FormattableString.Invariant($"AMHERST cast stride {tag} distance={distance:F3} movement={swing:F3} lift={lift:F3} blend={runWeight:F3}"));
            CastExpect(distance>(sprint?1f:.35f)&&pace>.8f&&(sprint?runWeight>.75f:runWeight<.25f),tag+" locomotion");
            CastExpect(swing>.12f&&lift>.023f,tag+" animated feet");
            if(shots){
                float side=Mathf.Sign(car.InverseTransformPoint(walker.position).x);
                yield return CastLook(tag,walker,new Vector3(side*3.3f,1.11f,1.36f),Vector3.up*.925f,37);
            }
        }
        IEnumerator CastWalk(string tag,int person,bool shots){
            var seat=player;
            yield return CastKey(Key.F);yield return Settle(9);
            Require(walking,"left car "+tag);
            CastOccupancy(tag+" out");
            CastExpect(Vector2.Distance(parked,seat)<.02f&&(player-parked).magnitude>1.35f,tag+" exit offset");
            CastExpect(CastSkins(walker,true)>0&&!town.Blocked(player,.24f),tag+" exit body");
            var head=walker.InverseTransformPoint(TravelerBone("Bip01 Head").position);
            var soles=Mathf.Max(Mathf.Abs(TravelerSole(false)),Mathf.Abs(TravelerSole(true)));
            Debug.Log(FormattableString.Invariant($"AMHERST cast standing {tag} soles={soles:F3} head={head:F3}"));
            CastExpect(head.y>1.30f&&head.y<2f&&soles<.115f,tag+" idle height or foot support");
            if(shots){
                yield return Shot("follow"+person);
                yield return CastLook("standing"+person,walker,new Vector3(-.61f,1.15f,3.48f),Vector3.up*.92f,35);
                yield return CastLook("face"+person,walker,head+new Vector3(-.32f,.065f,1.31f),head+Vector3.down*.105f,34);
            }
            yield return CastKey(Key.C);
            CastExpect(onFootView,tag+" first person");
            CastOccupancy(tag+" eyes");
            if(shots&&person==0)yield return Shot("eyes");
            if(shots)yield return CastOrbit("foot"+person);
            yield return CastKey(Key.C);
            CastExpect(!onFootView,tag+" third person");
            CastOccupancy(tag+" follow");
            yield return CastStride(person,false,shots);
            yield return CastStride(person,true,shots);
            yield return Settle(13);
            CastExpect((player-parked).magnitude<5,tag+" returns within reach");
            yield return CastKey(Key.F);yield return Settle(6);
            Require(!walking,"reentered "+tag);
            CastExpect((player-seat).sqrMagnitude<.001f&&traveler==person,tag+" retained position and selection");
            CastSeat(tag+"-returned");
        }
        IEnumerator CastDistance(string tag){
            yield return CastKey(Key.F);
            Require(walking,tag+" walking before LOD check");
            var start=player;
            yield return CastKey(Key.Tab);
            var side=car.InverseTransformPoint(walker.position).x;
            castHeld.Add(side<0?Key.D:Key.A);
            for(int j=0;j<39;j++)yield return null;
            castHeld.Clear();
            float stop=Vector2.Distance(player,parked);
            CastExpect(!inspecting&&!InParkedCar(player)&&stop>1.25f&&stop<1.34f,tag+" collision or automatic return to play");
            Debug.Log(FormattableString.Invariant($"AMHERST cast door {tag} stop={stop:F3}"));
            var nearBody=touring?coupe:concept;
            var farBody=touring?parkedModel:parkedGT;
            // Explicit distance probes, separate from the uninterrupted stride tests.
            foreach(float d in new[]{40f,61f,52f,45f}){
                player=parked+WorldData.Direction(heading)*d;
                yield return Settle(3);
                bool far=d>50;
                CastExpect(nearBody.gameObject.activeInHierarchy!=far&&farBody.gameObject.activeInHierarchy==far,tag+" LOD "+d);
                if(d==61){
                    yield return CastKey(Key.F);
                    CastExpect(walking,tag+" cannot reenter from 61 metres");
                    var type=touring;int color=enamel;
                    yield return CastKey(Key.B);yield return CastKey(Key.K);
                    CastExpect(touring==type&&color==enamel,tag+" cannot change car at distance");
                    CastExpect(gtLamps.gameObject.activeInHierarchy==!touring,tag+" lamp LOD");
                    yield return CastLook("parked-"+tag,car,new Vector3(6,14,-55),new Vector3(0,.63f,0),9);
                }
            }
            player=start;yield return Settle(3);yield return CastKey(Key.F);
            Require(!walking,tag+" LOD recovery");
        }
        // Test the imported, rendered parts. Empty pivots alone can be correct
        // while a red caliper is still parented to a rotating wheel.
        Transform[] CastGTBrakes(){
            var parts=new Transform[8];
            var renderers=concept.GetComponentsInChildren<MeshRenderer>(true);
            for(int n=0;n<parts.Length;n++){
                int i=n%4;
                var owner=n<4?gtCarriers[i]:rims[i];
                var name="Roadster "+(100*(i+1)+(n<4?16:17));
                Require(owner&&owner.parent==concept,"GT brake pivot "+name);
                foreach(var r in renderers){
                    var filter=r.GetComponent<MeshFilter>();
                    if(!filter||!filter.sharedMesh||filter.sharedMesh.name!=name)continue;
                    Require(!parts[n]&&r.enabled&&r.gameObject.activeInHierarchy&&
                        r.transform.parent==owner&&filter.sharedMesh.vertexCount>0,"GT brake mounting "+name);
                    parts[n]=r.transform;
                }
                Require(parts[n],"GT brake mesh "+name);
            }
            return parts;
        }
        Transform[] CastCoupeBrakes(){
            var parts=new Transform[8];
            for(int i=0;i<4;i++){
                var carrier=coupeCarriers[i];
                Require(carrier&&carrier.parent==coupe&&carrier.childCount==1,"coupe brake carrier "+i);
                var clamp=carrier.GetChild(0);
                var pad=clamp.GetComponent<MeshRenderer>();
                Require(pad&&pad.enabled&&pad.gameObject.activeInHierarchy&&pad.sharedMaterial==finish[16]&&
                    clamp.GetComponent<MeshFilter>().sharedMesh==coupeBrake&&coupeBrake&&coupeBrake.vertexCount>0,
                    "coupe brake casting "+i);
                parts[i]=clamp;
                var discName="Afterhours/Cars/Coupe "+(100*(i+1)+18);
                foreach(var filter in coupeWheels[i].GetComponentsInChildren<MeshFilter>()){
                    if(!filter.sharedMesh||filter.sharedMesh.name!=discName)continue;
                    Require(!parts[i+4]&&filter.GetComponent<MeshRenderer>().enabled,"coupe rotor "+i);
                    parts[i+4]=filter.transform;
                }
                Require(parts[i+4],"coupe brake disc "+i);
            }
            return parts;
        }
        IEnumerator CastMotor(string tag){
            var brakeParts=touring?CastCoupeBrakes():CastGTBrakes();
            int brakeFrames=0;
            float pivot=0,angle=0,roll=0,disc=0;
            var split=new float[4];
            var sweep=new float[2];
            void CheckBrakes(){
                Require(motoring&&touring==(tag=="coupe"),"physical brake sample");
                brakeFrames++;
                for(int corner=0;corner<4;corner++){
                    var pad=brakeParts[corner];
                    var rotor=brakeParts[corner+4];
                    tires[corner].GetWorldPose(out var center,out var pose);
                    // Original GT mesh positions are body-relative. Both parts
                    // must follow the contact center under suspension travel.
                    var origin=touring?sockets[corner]:Original(corner);
                    var fixedPose=pad.rotation;
                    var pivotPoint=pad.TransformPoint(origin);
                    if(touring){
                        // The casting is mounted in disc space. Remove only
                        // its fixed orientation and axial offset, not its roll.
                        var mount=Quaternion.AngleAxis(corner<2?-78:78,Vector3.right)*
                            Quaternion.Euler(0,corner%2==0?0:180,0);
                        fixedPose*=Quaternion.Inverse(mount);
                        pivotPoint=pad.position-fixedPose*Vector3.right*coupeDiscX[corner];
                    }
                    pivot=Mathf.Max(pivot,Vector3.Distance(pivotPoint,center));
                    pivot=Mathf.Max(pivot,Vector3.Distance(rotor.TransformPoint(origin),center));
                    var rest=Quaternion.Euler(0,!touring&&corner<2?30:0,0);
                    var axle=fixedPose*Quaternion.Inverse(rest)*Vector3.right;
                    angle=Mathf.Max(angle,Vector3.Angle(axle,pose*Vector3.right));
                    roll=Mathf.Max(roll,Vector3.Angle(fixedPose*Vector3.up,chassis.transform.up));
                    disc=Mathf.Max(disc,Quaternion.Angle(rotor.rotation,pose*rest));
                    if(corner<2)sweep[corner]=Mathf.Max(sweep[corner],Vector3.Angle(axle,chassis.transform.right));
                    split[corner]=Mathf.Max(split[corner],Quaternion.Angle(rotor.rotation,fixedPose));
                }
            }
            var hubs=touring?coupeWheels:rims;
            var body=touring?coachwork[14]:finish[11];
            var brake=touring?coachwork[20]:finish[13];
            var back=touring?coachwork[21]:reverse;
            var model=touring?coupe:concept;
            var paint=body.GetColor("_BaseColor");
            var baseBrake=brake.GetColor("_EmissiveColor").r;
            var baseReverse=back.GetColor("_EmissiveColor").g;
            var start=player;
            var previous=new Quaternion[4];
            var rotation=new float[4];
            for(int i=0;i<4;i++){
                previous[i]=hubs[i].localRotation;
                CastExpect(hubs[i].GetComponentsInChildren<MeshRenderer>().Length>0,tag+" wheel mesh "+i);
            }
            bool glass=false;
            foreach(var m in model.GetComponentsInChildren<MeshRenderer>()){
                var mat=m.sharedMaterial;
                CastExpect(mat&&mat.shader&&mat.shader.isSupported&&!mat.shader.name.Contains("InternalErrorShader"),tag+" car shader");
                if(mat==windshield)glass=true;
            }
            CastExpect(glass,tag+" glass");
            int first=enamel;yield return CastKey(Key.K);
            CastExpect(first!=enamel&&paint!=body.GetColor("_BaseColor"),tag+" paint");
            var original=touring;
            var wheelRim=touring?steeringRim:gtRim;
            Require(wheelRim&&wheelRim.GetComponentsInChildren<MeshRenderer>().Length>0,tag+" steering wheel geometry");
            var restingRim=wheelRim.localRotation;
            var leftFinger=TravelerBone("Bip01 L Finger2");
            var rightFinger=TravelerBone("Bip01 R Finger2");
            float rimSweep=0,rimError=0,movingGrip=0;
            castHeld.Add(Key.W);
            float turn=0,maxWheelDelta=0;
            for(int n=0;n<85;n++){
                if(n==37)castHeld.Add(Key.D);
                if(n==46)castHeld.Remove(Key.D);
                yield return null;
                CheckBrakes();
                turn=Mathf.Max(turn,Mathf.Abs(tires[0].steerAngle));
                float delta=Quaternion.Angle(restingRim,wheelRim.localRotation);
                rimSweep=Mathf.Max(rimSweep,delta);
                rimError=Mathf.Max(rimError,Mathf.Abs(Mathf.Abs(CabinSteer)-delta));
                movingGrip=Mathf.Max(movingGrip,Mathf.Max(Vector3.Distance(leftFinger.position,TravelerGrip(true)),
                    Vector3.Distance(rightFinger.position,TravelerGrip(false))));
                for(int i=0;i<4;i++){
                    tires[i].GetWorldPose(out var center,out _);
                    maxWheelDelta=Mathf.Max(maxWheelDelta,(hubs[i].position-center).magnitude);
                    rotation[i]+=Quaternion.Angle(previous[i],hubs[i].localRotation);
                    previous[i]=hubs[i].localRotation;
                }
            }
            castHeld.Clear();
            float maximum=speed,travel=Vector2.Distance(start,player);
            CastExpect(maximum>3.15f&&travel>1,tag+" powered motion");
            int contacts=0;
            foreach(var wheel in tires)if(wheel.isGrounded)contacts++;
            CastExpect(turn>1&&Mathf.Min(rotation)>90&&maxWheelDelta<.055f,tag+" wheel alignment and rotation");
            CastExpect(contacts>=3,tag+" wheel contact count "+contacts);
            CastExpect(rimSweep>10&&rimError<.25f,tag+" cabin steering rotation");
            CastExpect(movingGrip<.09f,tag+" steering hand contact");
            Debug.Log(FormattableString.Invariant($"AMHERST cast steering {tag} sweep={rimSweep:F1} error={rimError:F2} maxKnuckle={movingGrip:F3}"));
            int person=traveler,tone=enamel;
            yield return CastKey(Key.Tab);yield return CastKey(Key.N);yield return CastKey(Key.K);
            CastExpect(!inspecting&&traveler==person&&enamel==tone,tag+" no changes in motion");
            yield return CastKey(Key.B);yield return CastKey(Key.F);
            Require(touring==original&&!walking,"moving car cannot switch or exit");
            yield return Shot("moving-"+tag);
            if(!touring){
                // Keep all existing drive/chase captures. Freeze a real rolling
                // pose at the left front axle, then restore the chase lens.
                var eye=lens.transform.position;
                var aim=lens.transform.rotation;
                float fov=lens.fieldOfView;
                var hub=car.InverseTransformPoint(gtCarriers[1].position);
                yield return CastLook("wheel-gt",car,hub+new Vector3(-1.08f,.11f,.14f),hub,51);
                lens.transform.SetPositionAndRotation(eye,aim);
                lens.fieldOfView=fov;
            }
            castHeld.Add(Key.S);yield return null;yield return null;
            CheckBrakes();
            CastExpect(braking&&brake.GetColor("_EmissiveColor").r>baseBrake,tag+" brake lights");
            yield return Shot("brake-"+tag);
            float minSpeed=speed;
            for(int i=0;i<162&&speed>-.6f;i++){
                yield return null;
                CheckBrakes();
                minSpeed=Mathf.Min(minSpeed,speed);
            }
            castHeld.Clear();
            CastExpect(minSpeed<-.18f&&back.GetColor("_EmissiveColor").g>baseReverse,tag+" reverse lights");
            {
                Debug.Log(FormattableString.Invariant($"AMHERST cast calipers {tag} frames={brakeFrames} pivot={pivot:F6} angle={angle:F3} roll={roll:F3} disc={disc:F3} minTurn={Mathf.Min(sweep):F2} minSplit={Mathf.Min(split):F2}"));
                CastExpect(brakeFrames>=87&&pivot<.0015f,tag+" calipers follow wheel centers into reverse");
                CastExpect(angle<.35f&&roll<.25f&&Mathf.Min(sweep)>1,tag+" calipers steer without spinning");
                CastExpect(disc<.25f&&Mathf.Min(split)>150,tag+" rotors spin independently of calipers");
            }
            yield return Shot("reverse-"+tag);
            castHeld.Add(Key.Space);
            for(int n=0;n<145&&Mathf.Abs(speed)>.12f;n++)yield return null;
            castHeld.Clear();
            CastExpect(Mathf.Abs(speed)<.2f,tag+" braking to rest");
            Debug.Log(FormattableString.Invariant($"AMHERST cast driving {tag} travel={travel:F2} speed={maximum:F2} steer={turn:F1} contacts={contacts} minimumWheelRotation={Mathf.Min(rotation):F1} maxPivotError={maxWheelDelta:F4} reverse={minSpeed:F2} stopped={speed:F3}"));
        }
        // Optional continuous footage. Every displayed frame comes from Update
        // and the normal HUD. Capture time here has no bearing on performance.
        IEnumerator CastFilm(){
            Time.captureFramerate=30;
            mute=true;page=0;clearDay=true;ChangeWeather(0);
            cleanFrame=false;Jump(0);yield return Settle(22);
            Require(touring&&traveler==0&&!walking,"film starts in default coupe");
            var folder=System.IO.Path.Combine(TestFolder,"frames");
            System.IO.Directory.CreateDirectory(folder);
            int frame=0;
            var end=new WaitForEndOfFrame();
            IEnumerator Beat(int count,Key tap=Key.None,Key hold=Key.None,Key other=Key.None){
                if(tap!=Key.None)castTaps.Add(tap);
                if(hold!=Key.None)castHeld.Add(hold);
                if(other!=Key.None)castHeld.Add(other);
                Debug.Log($"AMHERST cast film frame={frame} count={count} tap={tap} held={hold} {other}");
                for(int n=0;n<count;n++){
                    yield return end;
                    castTaps.Clear();
                    var capture=CaptureView();
                    Require(capture&&capture.width==1920&&capture.height==1080,"film resolution");
                    var path=System.IO.Path.Combine(folder,frame.ToString("D4")+".jpg");
                    System.IO.File.WriteAllBytes(path,capture.EncodeToJPG(94));
                    Destroy(capture);
                    frame++;
                }
                castHeld.Clear();
            }
            yield return end;
            yield return Beat(22);
            yield return Beat(19,Key.Tab,Key.Q);
            yield return Beat(19,Key.B);
            Require(inspecting&&!touring,"Tab and B show Valley GT");
            yield return Beat(23,Key.B,Key.E);
            yield return Beat(12,Key.Z,Key.E);
            yield return Beat(16);
            Require(inspecting&&touring&&detail==1,"coupe inside look");
            yield return Beat(19,Key.F);
            Require(walking&&!inspecting,"film exit");
            yield return Beat(16,Key.Tab);
            yield return Beat(7,Key.Z,Key.E);
            yield return Beat(19);
            yield return Beat(24,Key.N);
            yield return Beat(24,Key.N);
            Require(inspecting&&traveler==2,"film traveler change");
            yield return Beat(17,Key.Z,Key.Q);
            yield return Beat(19,Key.None,Key.W);
            yield return Beat(21,Key.None,Key.W,Key.LeftShift);
            Require(!inspecting&&runWeight>.9f&&Vector2.Distance(player,parked)>3.5f,"film running");
            yield return Beat(9);
            yield return Beat(17,Key.F);
            Require(!walking&&traveler==2,"film return");
            var start=player;
            yield return Beat(21,Key.None,Key.W);
            yield return Beat(7,Key.None,Key.W,Key.D);
            yield return Beat(35,Key.None,Key.W);
            Require(speed>4&&Vector2.Distance(start,player)>6,"film underway");
            yield return Beat(20,Key.None,Key.S);
            yield return Beat(29,Key.None,Key.Space);
            Require(Mathf.Abs(speed)<.24f,"film stop");
            Debug.Log($"AMHERST cast film finished {frame} frames 30 Hz fixed step "+(auditTarget==null?"native HUD":"offscreen"));
        }
        IEnumerator CastCheck(){
            Require(testing&&Keys==null&&lens.pixelWidth==1920&&lens.pixelHeight==1080,"isolated 1080p cast player");
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-castFilm")>=0){
                yield return CastFilm();yield break;
            }
            // Fixed simulation step is for repeatable input beats, never a performance sample.
            Time.captureFramerate=60;
            mute=true;page=0;clearDay=true;ChangeWeather(0);
            cleanFrame=false;
            Debug.Log("AMHERST cast target "+(auditTarget==null?"native HUD":"offscreen")+" fixed step 60");
            Debug.Log("AMHERST cast testing orbit controls");
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-castBlink")>=0)Debug.Log("AMHERST cast testing standing idle");
            string ReadPreference(string key)=>PlayerPrefs.HasKey(key)?PlayerPrefs.GetString(key):null;
            var saved=ReadPreference(SaveKey);
            var appearance=ReadPreference(AppearanceKey);
            for(int id=0;id<2;id++){
                Jump(0);yield return Settle(20);
                bool useCoupe=id==0;
                if(touring!=useCoupe)yield return CastKey(Key.B);
                Require(touring==useCoupe,"B changes parked car");
                string name=useCoupe?"coupe":"gt";
                yield return Shot("chase-"+name);
                if(useCoupe)yield return CastLook("wheel-coupe",car,new Vector3(-1.81f,.5f,1.47f),new Vector3(-.84f,.36f,1.325f),52);
                yield return CastLook("front-"+name,car,new Vector3(-3.85f,1.34f,4.9f),new Vector3(0,.63f,.08f),34);
                yield return CastLook("rear-"+name,car,new Vector3(-3.9f,1.42f,-4.88f),new Vector3(0,.65f,.04f),34);
                for(int i=0;i<3;i++){
                    for(int j=0;j<3&&traveler!=i;j++)yield return CastKey(Key.N);
                    Require(traveler==i,"N cycles traveler");
                    yield return Settle(6);
                    string tag=name+i;
                    CastSeat(tag);
                    if(i==0)yield return CastOrbit(name);
                    // Same coordinates and framing as CabinViews/glass in the earlier Mac build.
                    if(i==0)yield return CastLook("glass-"+name,car,new Vector3(-.34f,1.77f,2.69f),new Vector3(0,.76f,.38f),32);
                    var p=car.InverseTransformPoint(TravelerBone("Bip01 Head").position);
                    // The central GT seat is hidden by the door at the coupe's side angle.
                    var eye=useCoupe?new Vector3(-1.91f,.19f,.71f):new Vector3(-.64f,.79f,2.25f);
                    yield return CastLook("seat-"+tag,car,p+eye,p+new Vector3(.08f,-.15f,.04f),useCoupe?36:28);
                    yield return CastWalk(tag,i,useCoupe);
                }
                yield return CastDistance(name);
                yield return CastMotor(name);
            }
            Jump(0);yield return Settle(10);
            yield return CastKey(Key.T);yield return Settle(8);
            CastExpect(!clearDay,"evening selected");
            yield return CastLook("evening",car,new Vector3(-4,1.3f,4.78f),new Vector3(0,.71f,.13f),35);
            yield return CastKey(Key.T);yield return CastKey(Key.Y);yield return Settle(8);
            CastExpect(weather==1,"overcast selected");
            yield return Shot("cloud");
            yield return CastKey(Key.Y);yield return Settle(98);
            CastExpect(weather==2&&rain>.97f,"rain transition");
            yield return Shot("shower");
            yield return CastKey(Key.F);yield return Settle(8);
            CastOccupancy("wet exit");
            yield return CastLook("wet-walk",walker,new Vector3(-.85f,1.33f,3.4f),Vector3.up*.95f,38);
            yield return CastKey(Key.F);
            yield return CastKey(Key.M);CastExpect(page==1,"map opens");
            castTaps.Add(Key.M);yield return null;castTaps.Clear();
            CastExpect(page==0,"map closes");
            yield return CastKey(Key.Escape);
            CastExpect(page==3,"pause opens");
            yield return Shot("controls");
            // Act through the pause menu's own path, as for the map above.
            castTaps.Add(Key.Escape);yield return null;castTaps.Clear();
            CastExpect(page==0,"pause closes");
            CastExpect(saved==ReadPreference(SaveKey)&&appearance==ReadPreference(AppearanceKey),"test isolation preserved progress and appearance");
            castHeld.Clear();castTaps.Clear();
            Require(castFaults.Count==0,"cast faults "+castFaults.Count);
            Debug.Log("AMHERST cast passed 3 adults 2 vehicles 6 pairings 12 gait tests 2 drives");
        }
    }
}
