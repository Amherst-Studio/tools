using System;
using System.Collections;
using System.IO;
using UnityEngine;
using UnityEngine.InputSystem;

namespace Amherst {
    public sealed partial class Homecoming {
        // Scripted keyboard driving, not a human playtest. These are sight lines
        // sampled from the Daybreak Cherry Lane trip. No pose is written here.
        struct ManualStep {
            public int gas,turn,space,contacts;
            public float progress,error,steer,rpm,motor,brake;
        }
        // Optional post-Update wheel measurements. The ordinary trace still
        // records the largest absolute RPM and torques across the four tires.
        struct WheelObservation {
            public int grounded,hit;
            public float speed,radius,rpm,steer,motor,brake,load,road,forwardSlip,sideSlip;
        }
        WheelObservation ObserveWheel(WheelCollider tire){
            bool hit=tire.GetGroundHit(out var contact);
            return new WheelObservation{
                speed=speed,grounded=tire.isGrounded?1:0,hit=hit?1:0,
                radius=tire.radius,rpm=tire.rpm,steer=tire.steerAngle,
                motor=tire.motorTorque,brake=tire.brakeTorque,
                load=hit?contact.force:float.NaN,
                road=hit?Vector3.Dot(chassis.GetPointVelocity(contact.point),contact.forwardDir):float.NaN,
                forwardSlip=hit?contact.forwardSlip:float.NaN,sideSlip=hit?contact.sidewaysSlip:float.NaN
            };
        }
        void SaveWheelObservations(WheelObservation[] rows,int count){
            // No per-update text formatting, file writes or heap allocations.
            using var f=new StreamWriter(Path.Combine(TestFolder,"wheels.csv"));
            f.WriteLine("update,wheel,speed_mps,grounded,hit,radius_m,rpm,steer_deg,motor_nm,brake_nm,load_n,road_mps,forward_slip,side_slip");
            for(int i=0;i<count*4;i++){
                var r=rows[i];
                f.WriteLine(FormattableString.Invariant($"{1+i/4},{i%4},{r.speed:R},{r.grounded},{r.hit},{r.radius:R},{r.rpm:R},{r.steer:R},{r.motor:R},{r.brake:R},{r.load:R},{r.road:R},{r.forwardSlip:R},{r.sideSlip:R}"));
            }
            Debug.Log($"AMHERST wheel details {count*4} samples FR FL RR RL (diagnostic run)");
        }
        // Drive a continuous stretch of East Pleasant in either direction.
        // Build the sight line from the live routed centreline, with the
        // same right-lane placement as traffic. Only the departure sets pose.
        Vector2[] ParkLane(bool north){
            const int road=943;
            Require(data.roads[road].name=="East Pleasant Street","Village Park road identity");
            var path=data.roads[road].points;
            var line=new Vector2[76];
            for(int i=0;i<line.Length;i++){
                float z=north?-452-2*i:-602+2*i;
                int j=1;
                while(j<path.Length&&path[j].y>z)j++;
                Require(j<path.Length&&path[j-1].y>=z,"Park approach bounds");
                Vector2 a=path[j-1],b=path[j];
                Vector2 p=Vector2.Lerp(a,b,(z-a.y)/(b.y-a.y));
                line[i]=data.LanePoint(road,p,(north?b-a:a-b).normalized);
            }
            return line;
        }
        IEnumerator ManualRide(bool replay){
            if(replay){
                Require(testing&&auditTarget!=null&&!paceDisplay,"wheel replay target");
                // A repeatable simulation step only. No timing claim on this path.
                Time.captureFramerate=60;
            }else Require(testing&&auditTarget==null&&paceDisplay&&QualitySettings.vSyncCount==driveSync,"manual paced window");
            Require(!testThrottle&&!walking&&!cruise&&!motoring&&page==0&&!cleanFrame&&castHeld.Count==0,"manual start");
            mute=true;
            bool north=Array.IndexOf(Environment.GetCommandLineArgs(),"-parkNorth")>=0;
            bool park=north||Array.IndexOf(Environment.GetCommandLineArgs(),"-parkSouth")>=0;
            bool ridge=Array.IndexOf(Environment.GetCommandLineArgs(),"-ridgeDrive")>=0;
            bool east=Array.IndexOf(Environment.GetCommandLineArgs(),"-eastDrive")>=0;
            DriveClock clock=null;
            var clockArgs=Environment.GetCommandLineArgs();
            if(Array.IndexOf(clockArgs,"-driveClock")>=0){
                Require(testing&&replay&&east&&!park&&!ridge&&QualitySettings.vSyncCount==0,"drive clock mode");
                clock=gameObject.AddComponent<DriveClock>();
                clock.Begin(lens,clockArgs);
            }
            int frontage=0;
            Vector2[] line;
            if(east){
                Require(!park&&!ridge,"one drive location");
                line=EastLoopLine();
                Navigate(-1);clearDay=true;LightingPreset();
                Debug.Log($"AMHERST Eastbank 4571 clockwise HUD={!replay}");
            }else if(ridge){
                Require(!park,"one drive location");
                line=RidgeLane();
                Place(line[0],WorldData.Heading(line[1]-line[0]));
                clearDay=true;LightingPreset();
                Debug.Log($"AMHERST Ridge site 63 northbound HUD={!replay}");
            }else if(park){
                line=ParkLane(north);
                Place(line[0],WorldData.Heading(line[1]-line[0]));
                clearDay=true;LightingPreset();
            }else{
                var rows=File.ReadAllLines(Environment.GetEnvironmentVariable("AMHERST_DRIVER_LINE"));
                line=new Vector2[rows.Length];
                var culture=System.Globalization.CultureInfo.InvariantCulture;
                for(int j=0;j<line.Length;j++){
                    var point=rows[j].Split(',');
                    line[j]=new Vector2(float.Parse(point[0],culture),float.Parse(point[1],culture));
                }
                Require(line.Length==26,"Cherry test path");
            }
            var arc=new float[line.Length];
            for(int i=1;i<line.Length;i++)arc[i]=arc[i-1]+Vector2.Distance(line[i-1],line[i]);
            Vector2 Ahead(float meters){
                int i=1;
                while(i<line.Length-1&&arc[i]<meters)i++;
                return Vector2.Lerp(line[i-1],line[i],Mathf.InverseLerp(arc[i-1],arc[i],meters));
            }
            void Locate(out float along,out float error){
                float best=float.PositiveInfinity;
                along=error=0;
                for(int i=1;i<line.Length;i++){
                    Vector2 d=line[i]-line[i-1],p=player-line[i-1];
                    float t=Mathf.Clamp01(Vector2.Dot(p,d)/d.sqrMagnitude);
                    float gap=(p-t*d).sqrMagnitude;
                    if(gap>=best)continue;
                    best=gap;along=Mathf.Lerp(arc[i-1],arc[i],t);
                    error=(d.x*p.y-d.y*p.x)/d.magnitude;
                }
            }
            var trace=new ManualStep[7200];
            bool details=Array.IndexOf(clockArgs,"-wheelDetails")>=0;
            if(details)Require(testing&&replay&&tires.Length==4,"wheel details require four-tire replay");
            var probes=details?new WheelObservation[4*trace.Length]:null;
            bool crawl=Array.IndexOf(clockArgs,"-wheelCrawl")>=0;
            if(crawl)Require(east&&details,"wheel crawl requires Eastbank wheel details");
            float crawlEntry=0;
            // Reserve hash-set storage outside the measurement, without yielding.
            castHeld.Add(Key.W);castHeld.Add(Key.D);castHeld.Clear();
            yield return Settle(50);
            if(clock!=null&&clock.warm){
                double until=Time.realtimeSinceStartupAsDouble+4;
                do {for(int k=0;k<6;k++)yield return null;}
                while(Time.realtimeSinceStartupAsDouble<until);
            }
            if(north){
                ParkFootCheck();
                yield return Settle(8);
            }
            Require(lens.pixelWidth==1920&&lens.pixelHeight==1080&&(replay||Application.isFocused),"1920x1080 driving target and window focus");
            Require(Vector2.Distance(player,line[0])<1&&street.name==(park?"East Pleasant Street":"Cherry Lane"),"test departure position");
            float peakRise=0,peakSlopeChange=0;
            int tireChecks=0;
            bool passedCrossing=false;
            if(park){
                foreach(float offset in new[]{-.82f,.82f}){
                    float previous=0,slope=0;
                    for(int k=0;k<=720;k++){
                        float distance=k*.2f;
                        Vector2 dir=(Ahead(distance+1)-Ahead(distance)).normalized;
                        Vector2 p=Ahead(distance)+new Vector2(-dir.y,dir.x)*offset;
                        float y=data.Height(p);
                        if(k>0)peakRise=Mathf.Max(peakRise,Mathf.Abs(y-previous));
                        if(k>1)peakSlopeChange=Mathf.Max(peakSlopeChange,Mathf.Abs((y-previous)/.2f-slope));
                        slope=(y-previous)/.2f;previous=y;
                    }
                }
                Debug.Log($"AMHERST Village Park {(north?"north":"south")} 1442 height probes, max rise per 20 cm {peakRise:F5}m, max grade change {peakSlopeChange:F5}");
                Require(peakRise<.03f&&peakSlopeChange<.055f,"grade spike on East Pleasant");
            }
            if(replay)Debug.Log("AMHERST offscreen physics replay 60 Hz fixed step, no frame-rate measurement");
            else Debug.Log("AMHERST window departure 1920x1080 HUD=True focused=True");
            float[] checkpoints=east?new float[]{42,116,150,158,165,171,176,189}:ridge?new float[]{36,53,65,73,79,95}:park?(north?new float[]{24,43,67,78,95,115}:new float[]{24,43,54,72,87,104}):new float[]{6,36,47,57,84,124};
            if(clock!=null&&clock.clean)checkpoints=Array.Empty<float>();
            int shot=0;
            Debug.Log("AMHERST scripted W A S D Space via Update and Motor, no guided ride");
            int count=0,still=0,moving=0,grounded=0;
            float progress=0,travel=0,maxError=0,top=0,peakSteer=0,peakRpm=0,minEdge=float.PositiveInfinity;
            bool stop=false,powered=false,braked=false;
            string fault=null;
            double start=Time.realtimeSinceStartupAsDouble;
            StartMetrics();
            while(count<trace.Length&&Time.realtimeSinceStartupAsDouble-start<(replay?180:48)&&still<24){
                // Rear-axle pursuit with a small in-lane correction on the straight.
                Vector2 rear=player-WorldData.Direction(heading)*1.38f;
                float preview=Mathf.Clamp(1.6f+.42f*speed,3.3f,6.2f);
                Vector2 aim=Ahead(progress+preview),tangent=(Ahead(progress+preview+1)-aim).normalized;
                if(ridge)RidgeGlance(progress);
                if(east)EastGlance(progress);
                float correction=(east||ridge||park)?0:.46f*Mathf.SmoothStep(0,1,1-Mathf.Abs(progress-87)/15);
                Vector2 ray=aim+new Vector2(tangent.y,-tangent.x)*correction-rear;
                float desired=Mathf.Atan2(5.598f*Mathf.Sin(Angle(heading,WorldData.Heading(ray))),ray.magnitude)*Mathf.Rad2Deg;
                int turn=desired>.4f&&steerDegrees<desired+.35f?1:desired<-.4f&&steerDegrees>desired-.35f?-1:0;
                float limit=east?7.7f:ridge?9.2f:park?11.2f:progress<40?Mathf.Lerp(9.2f,4.3f,Mathf.InverseLerp(27,40,progress)):progress<53?4.3f:9.2f;
                // A separate low-speed approach after the frontage check.
                // Keep the normal W/S controller, brake trigger and Space hold.
                if(crawl)limit=Mathf.Lerp(limit,2.25f,Mathf.InverseLerp(180,188,progress));
                if(progress>=(east?195:park?145:137)-speed*speed/14){
                    if(crawl&&!stop)crawlEntry=speed;
                    stop=true;
                }
                bool hold=stop&&speed<.55f;
                int gas=stop?(hold?0:-1):speed<limit-.15f?1:speed>limit+1?-1:0;
                if(stop)turn=0;
                castHeld.Clear();
                if(gas!=0)castHeld.Add(gas>0?Key.W:Key.S);
                if(turn!=0)castHeld.Add(turn>0?Key.D:Key.A);
                if(hold)castHeld.Add(Key.Space);
                var last=player;
                yield return null;
                Locate(out progress,out var error);
                if(clock!=null)clock.Resume(count+1,updateStart,shot<checkpoints.Length&&progress>=checkpoints[shot]);
                var row=new ManualStep{gas=gas,turn=turn,space=hold?1:0,progress=progress,error=error,steer=tires[0].steerAngle};
                int slot=count*4;
                foreach(var wheel in tires){
                    if(probes!=null)probes[slot++]=ObserveWheel(wheel);
                    if(wheel.isGrounded)row.contacts++;
                    if(park){
                        var world=wheel.transform.position;
                        var tire=new Vector2(world.x,-world.z);
                        var patch=town.Tile(tire);
                        Color32 color=patch?.At(tire)??default;
                        if(patch==null||color.a!=2&&(color.g>color.b*1.35f||color.r>color.b*1.46f))fault="loose tire at "+tire;
                        tireChecks++;
                    }
                    row.rpm=Mathf.Max(row.rpm,Mathf.Abs(wheel.rpm));
                    row.motor=Mathf.Max(row.motor,Mathf.Abs(wheel.motorTorque));
                    row.brake=Mathf.Max(row.brake,wheel.brakeTorque);
                }
                trace[count++]=row;
                float step=Vector2.Distance(last,player);
                travel+=step;top=Mathf.Max(top,speed);maxError=Mathf.Max(maxError,Vector2.Distance(player,Ahead(progress)));
                peakSteer=Mathf.Max(peakSteer,Mathf.Abs(row.steer));peakRpm=Mathf.Max(peakRpm,row.rpm);
                minEdge=Mathf.Min(minEdge,street.width-street.distance);
                if(speed>1){moving++;if(row.contacts>=3)grounded++;}
                powered|=gas>0&&row.motor>100&&speed>1;
                braked|=stop&&gas<0&&braking&&row.brake>1500&&speed>1;
                still=hold&&Mathf.Abs(speed)<.25f?still+1:0;
                if(cruise||walking||testThrottle||!motoring||chassis.isKinematic||step>1.8f)fault="physics interrupted";
                if(page!=0||cleanFrame||(!replay&&!Application.isFocused)||lens.pixelWidth!=1920||lens.pixelHeight!=1080)fault="focus or HUD lost";
                if(town.Tile(player)==null||maxError>3||minEdge<0)fault="off roadway";
                if(ridge&&row.contacts==4&&RidgeInView())frontage++;
                if(east&&row.contacts==4&&EastInView(progress))frontage++;
                if(park&&Mathf.Abs(player.y+538.3f)<.3f&&speed>7&&row.contacts==4)passedCrossing=true;
                if(fault!=null)break;
                if(replay&&shot<checkpoints.Length&&progress>=checkpoints[shot]){
                    var image=CaptureView();
                    File.WriteAllBytes(Path.Combine(TestFolder,"drive-"+checkpoints[shot++]+".png"),image.EncodeToPNG());
                    Destroy(image);
                }
            }
            castHeld.Clear();
            double elapsed=Time.realtimeSinceStartupAsDouble-start;
            if(clock!=null){
                recording=false;
                yield return new WaitForEndOfFrame();
                clock.SaveTrace(TestFolder);
            }
            EndMetrics(replay?"replay":"trip");
            if(probes!=null)SaveWheelObservations(probes,count);
            using(var f=new StreamWriter(Path.Combine(TestFolder,"controls.csv"))){
                f.WriteLine("update,gas_key,steer_key,space,contacts,progress_m,cross_track_m,front_deg,max_rpm,max_motor_nm,max_brake_nm");
                for(int i=0;i<count;i++){
                    var r=trace[i];
                    f.WriteLine(FormattableString.Invariant($"{i+1},{r.gas},{r.turn},{r.space},{r.contacts},{r.progress:F3},{r.error:F3},{r.steer:F3},{r.rpm:F2},{r.motor:F2},{r.brake:F2}"));
                }
            }
            Debug.Log(FormattableString.Invariant($"AMHERST keyboard {count} updates travel={travel:F2} progress={progress:F2} peakMps={top:F2} maxError={maxError:F2} minEdge={minEdge:F2} steer={peakSteer:F1} rpm={peakRpm:F1} grounded={grounded}/{moving} brake={braked} stop={still}"));
            Require(fault==null,"manual "+fault);
            if(crawl){
                Require(crawlEntry>=1.75f&&crawlEntry<=3.5f,"low speed approach");
                Debug.Log(FormattableString.Invariant($"AMHERST wheel crawl entry {crawlEntry:F4} m/s"));
            }
            Require(samples.Count==count&&moving>0&&grounded>=.9f*moving,"manual trace and wheel contact");
            if(east){
                Require(powered&&braked&&peakSteer>2&&peakRpm>50&&maxError<1,"Eastbank tracking");
                Require(progress>189&&progress<201&&travel>189&&still>=24,"Eastbank brake and held stop");
                Require(frontage>=20&&grounded>=.98f*moving,"Eastbank projection and four tires");
                Debug.Log($"AMHERST Eastbank frontage {frontage} projected updates at or above 6.7 m/s");
            }else if(ridge){
                Require(powered&&braked&&peakSteer>2&&peakRpm>50&&maxError<1,"Ridge tracking");
                Require(progress>128&&progress<147&&travel>128&&still>=24,"Ridge brake and held stop");
                Require(frontage>=12&&grounded>=.98f*moving,"Ridge at speed with four grounded tires");
                Debug.Log($"AMHERST Ridge frontage {frontage} projected updates above 8 m/s");
            }else if(park){
                Require(passedCrossing&&tireChecks==4*count&&grounded==moving,"crossing, paved tires and ground contact");
                Require(powered&&braked&&peakRpm>50&&top>10&&maxError<.65f,"through lane tracking");
                Require(progress>138&&progress<150&&travel>138&&still>=24,"East Pleasant brake and held stop");
                Debug.Log($"AMHERST Village Park drive passed {(north?"north":"south")} {tireChecks} tire samples");
            }else{
                Require(powered&&braked&&peakSteer>8&&peakRpm>50&&top>6,"manual engine, steering and braking");
                Require(progress>128&&progress<147&&travel>128&&still>=24,"manual drive and held stop");
            }
            if(clock==null||!clock.clean)yield return Shot("arrival");
            if(replay){
                Require(shot==checkpoints.Length,"wheel camera coverage");
                Debug.Log("AMHERST wheel replay passed");
            }else Debug.Log($"AMHERST window ride passed 1920x1080 in {elapsed:F1}s. Scripted keyboard physics.");
        }
    }
}
