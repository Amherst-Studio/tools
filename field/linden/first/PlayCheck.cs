using System;
using System.IO;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Profiling;

namespace Amherst
{
    public sealed partial class Homecoming
    {
        RenderTexture auditTarget;
        readonly FrameTiming[] timing=new FrameTiming[1];
        // Record raw values only while driving. Formatting and CSV allocation
        // on the hot path can introduce the very hitches we want to measure.
        struct FrameSample {
            public Vector2 at;
            public float yawDegrees,velocity,clearance;
            public double ms,stream,draw,gpu,main,present,render,wall,simulation,motion;
            public int queued,focused,collections,rendered,reads,tiles,pages,events,hits,speculation,houses,closeHomes,lightHomes,insideHomes,homeFaces,refFaces;
            public string Csv()=>FormattableString.Invariant($"{at.x:F2},{at.y:F2},{ms:F3},{stream:F3},{draw:F3},{gpu:F3},{main:F3},{queued},{present:F3},{render:F3},{wall:F4},{simulation:F3},{focused},{collections},{rendered},{yawDegrees:F3},{velocity:F3},{clearance:F3},{motion:F5},{reads},{tiles},{pages},{events},{hits},{speculation},{houses},{closeHomes},{lightHomes},{insideHomes},{homeFaces},{refFaces}");
        }
        List<FrameSample> samples;
        bool recording;
        void RecordFrame(double stream,double draw,float dt){
            if(!recording)return;
            double end=Time.realtimeSinceStartupAsDouble;
            FrameTimingManager.CaptureFrameTimings();
            var t=FrameTimingManager.GetLatestTimings(1,timing)>0?timing[0]:default;
            samples.Add(new FrameSample{at=player,ms=Time.unscaledDeltaTime*1000,motion=dt*1000,
                yawDegrees=heading*Mathf.Rad2Deg,velocity=speed,clearance=street.width-street.distance,
                stream=(draw-stream)*1000,draw=(end-draw)*1000,gpu=t.gpuFrameTime,
                main=t.cpuMainThreadFrameTime,queued=town.Queued,
                reads=town.ReadCount,tiles=town.LiveCount,pages=town.DetailPages,events=town.StreamEvents,
                hits=town.SpeculativeHits,speculation=town.SpeculativeReads,houses=town.HouseFaces(),
                closeHomes=town.FullHomes,lightHomes=town.LightHomes,insideHomes=town.InsideHomes,
                homeFaces=town.ResidentialFaces,refFaces=town.ReferenceFaces,present=t.cpuMainThreadPresentWaitTime,
                render=t.cpuRenderThreadFrameTime,wall=(updateStart-lastUpdate)*1000,
                simulation=(stream-updateStart)*1000,focused=Application.isFocused?1:0,
                collections=GC.CollectionCount(0),rendered=Time.renderedFrameCount});
        }
        void StartMetrics(){
            if(samples==null)samples=new List<FrameSample>(48000);
            samples.Clear();recording=true;
        }
        void EndMetrics(string path){
            recording=false;
            Debug.Log($"AMHERST reused since startup {town.ReusedPixels} pixel pages {town.ReusedPackets} read buffers {town.ReusedGroves} groves");
            Debug.Log($"AMHERST terrain pages {town.WalkPages} curb and walk reads, {town.ReusedFields} recycled, {town.FieldAllocations} allocated including aprons");
            Debug.Log($"AMHERST road markings {town.PaintReused}/{town.PaintReads} reused, {town.PaintAvoided} payload bytes avoided since startup");
            Debug.Log($"AMHERST tile mesh staging {town.MeshReused}/{town.MeshRequests} reused, {town.MeshBytesSaved} payload bytes avoided since startup");
            Debug.Log($"AMHERST large geometry {town.LargeLoans} loans, {town.LargeBypasses} bypassed");
            using(var output=new StreamWriter(Path.Combine(TestFolder,path+".csv"))){
                output.WriteLine("east,south,ms,stream,draw,gpu,main,queue,present,render,wall,simulation,focused,collections,rendered,yaw_deg,speed_mps,edge_m,motion_ms,reads,tiles,detail_pages,stream_events,prefetch_hits,prefetch_requests,loop_faces,full_homes,distance_homes,distance_inside,home_faces,reference_faces");
                foreach(var s in samples)output.WriteLine(s.Csv());
            }
        }
        bool testThrottle;
        List<Vector2> testLine;
        int testVertex;
        // Supply ordinary throttle and steering to Drive(), including its
        // acceleration, collision checks and steering lag. Never set the pose.
        void FollowTestLine(ref float gas,ref float turn){
            while(testVertex+1<testLine.Count && Vector2.Distance(player,testLine[testVertex])<8) testVertex++;
            Vector2 aim=testLine[testVertex];
            if(testVertex>0){
                var prev=testLine[testVertex-1];
                var span=aim-prev;
                float t=Vector2.Dot(player-prev,span)/Mathf.Max(.01f,span.sqrMagnitude);
                aim=prev+span*Mathf.Clamp01(t+8/Mathf.Max(.1f,span.magnitude));
            }
            turn=Mathf.Clamp(Angle(heading,WorldData.Heading(aim-player))*2.5f,-1,1);
            float targetMps=Mathf.Lerp(14.5f,8,Mathf.Abs(turn));
            gas=Mathf.Clamp((targetMps-speed)*.3f+.06f,-1,1);
        }
        // Keep diagnostic frames off the display. Measure mean luminance and
        // the fraction of each frame that jumps brighter or darker at once.
        IEnumerator CheckLight(){
            Directory.CreateDirectory(TestFolder);
            yield return Settle(65);
            bool manual=Array.IndexOf(Environment.GetCommandLineArgs(),"-manualDrive")>=0;
            testLine=new List<Vector2>(route);
            float meters=remaining,travel=0,furthest=0;
            var previous=player;
            var small=new RenderTexture(160,90,0,RenderTextureFormat.ARGB32);
            var buf=new Texture2D(160,90,TextureFormat.RGBA32,false);
            // A static contact sheet every 2 m lets us distinguish an occluded
            // camera from exposure changes without replaying flashes onscreen.
            var sheet=new Texture2D(1600,1800,TextureFormat.RGBA32,false);
            int sample=0;
            var old=new int[160*90];
            using(var log=new StreamWriter(Path.Combine(TestFolder,"brightness.csv"))){
                log.WriteLine("frame,meters,mean,bright,dark,car,road,sky");
                for(int f=0;f<7600&&(f<1180||travel<405);f++){
                    if(f==130){
                        if(manual)testThrottle=true;
                        else GuidedRide();
                    }
                    yield return new WaitForEndOfFrame();
                    travel+=Vector2.Distance(previous,player);previous=player;
                    furthest=Mathf.Max(furthest,street.distance);
                    var restore=RenderTexture.active;
                    Graphics.Blit(auditTarget,small);
                    RenderTexture.active=small;
                    buf.ReadPixels(new Rect(0,0,160,90),0,0,false);
                    RenderTexture.active=restore;
                    if(sample<200&&travel>=sample*2){
                        sheet.SetPixels32(sample%10*160,(19-sample/10)*90,160,90,buf.GetPixels32());
                        sample++;
                    }
                    var rgb=buf.GetRawTextureData<Color32>();
                    int sum=0,brighter=0,darker=0,road=0,sky=0,car=0;
                    for(int i=0;i<rgb.Length;i++){
                        int y=(rgb[i].r*54+rgb[i].g*183+rgb[i].b*19)>>8;
                        if(y-old[i]>35)brighter++;
                        if(y-old[i]< -35)darker++;
                        sum+=y;old[i]=y;
                        int v=i/160,u=i%160;
                        if(v>=12&&v<34&&u>=67&&u<93)car+=y;
                        if(v>=35&&v<46&&u>=61&&u<99)road+=y;
                        if(v>=70)sky+=y;
                    }
                    log.WriteLine(FormattableString.Invariant($"{f},{meters-travel:F2},{sum/14400f:F2},{brighter},{darker},{car/572f:F2},{road/418f:F2},{sky/3200f:F2}"));
                }
            }
            File.WriteAllBytes(Path.Combine(TestFolder,"drive-sheet.png"),sheet.EncodeToPNG());
            Debug.Log($"AMHERST offscreen lighting sample complete manual={manual} travel={travel:F1}m maxOffset={furthest:F2}m");
            Require(travel>=400&&(!manual||!cruise),"incomplete light test drive");
            Application.Quit();
        }
        // Opt-in local acceptance run. Never change the player's save or photo library.
        string TestFolder=>Environment.GetEnvironmentVariable("AMHERST_OUTPUT")??Path.Combine(Application.temporaryCachePath,"AmherstPlayCheck");
        Texture2D CaptureView(){
            if(auditTarget==null)return ScreenCapture.CaptureScreenshotAsTexture();
            var restore=RenderTexture.active;
            var image=new Texture2D(auditTarget.width,auditTarget.height,TextureFormat.RGB24,false);
            RenderTexture.active=auditTarget;
            image.ReadPixels(new Rect(0,0,auditTarget.width,auditTarget.height),0,0,false);
            RenderTexture.active=restore;
            return image;
        }
        IEnumerator Shot(string id){
            yield return new WaitForEndOfFrame();
            var image=CaptureView();
            // A headless player can report a real device and a full-size
            // render target even when the camera never draws a single pixel.
            if(auditTarget!=null){
                float lo=1,hi=0;
                for(int y=8;y<image.height;y+=24)for(int x=8;x<image.width;x+=24){
                    float l=image.GetPixel(x,y).grayscale;
                    lo=Mathf.Min(lo,l);hi=Mathf.Max(hi,l);
                }
                Require(hi-lo>.03f,"empty camera capture "+id);
            }
            File.WriteAllBytes(Path.Combine(TestFolder,id+".png"),image.EncodeToPNG());
            Destroy(image);
        }
        IEnumerator Settle(int min=15){
            for(int i=0;i<min||town.Queued>0;i++)yield return null;
        }
        IEnumerator Sample(string name,int count){
            for(int warm=0;warm<10;warm++)yield return null;
            var times=new List<float>();
            float duration=0;
            for(int i=0;i<count;i++){
                yield return null;
                times.Add(Time.unscaledDeltaTime*1000);duration+=Time.unscaledDeltaTime;
            }
            times.Sort();
            Debug.Log($"AMHERST sample {name} frames={count} avg={count/duration:F1}fps p95={times[(int)(count*.95f)]:F1}ms max={times[count-1]:F1}ms unityAllocated={Profiler.GetTotalAllocatedMemoryLong()/1048576}MiB liveTiles={town.LiveCount}");
        }
        void Require(bool condition,string message){
            if(condition)return;
            Debug.LogError("AMHERST failed "+message);Application.Quit(3);
            throw new InvalidOperationException(message);
        }
        IEnumerator WeatherViews(){
            clearDay=true;LightingPreset();yield return Settle(48);
            yield return Shot("fall");
            Place(new Vector2(-49.58f,-909.92f),-.098f);yield return Settle(40);
            yield return Shot("clear");
            ChangeWeather(1);yield return Settle(32);yield return Shot("cloud");
            ChangeWeather(2);yield return Settle(38);
            while(rain<1)yield return null;
            yield return Shot("rain");yield return Sample("rain",100);
            ChangeWeather(3);while(rain>0)yield return null;
            yield return Settle(25);yield return Shot("fog");
            ChangeWeather(0);
            Place(new Vector2(-401.25f,1419f),-.015f);yield return Settle(35);yield return Shot("shops");
            Place(new Vector2(-343.1f,1589.9f),2.11f);pitch=-3.08f;Pose(1);
            yield return Settle(32);yield return Shot("main");
            Place(new Vector2(-353f,1615f),1.55f);pitch=-2.7f;Pose(1);
            yield return Settle(35);yield return Shot("town-hall");
            Jump(2);yield return Settle();yield return Shot("wildwood");
            Place(new Vector2(-61.78f,-1004f),3.078f);gaze=-.884f;pitch=-.33f;Pose(1);
            yield return Settle(32);yield return Shot("north-fire");
            Place(new Vector2(-49.51f,-909.06f),-.11f);gaze=2.059f;pitch=-1.3f;Pose(1);
            yield return Settle(32);yield return Shot("umass-east");
            Place(new Vector2(-61.09f,-992.5f),3.054f);yield return Settle(28);yield return Shot("eastman-south");
            Place(new Vector2(-124.42f,193.25f),1.699f);yield return Settle(28);yield return Shot("strong-east");
            Place(new Vector2(-287.6f,-2806.91f),1.024f);yield return Settle(28);yield return Shot("state-east");
            yield return SchoolViews();
            Debug.Log("AMHERST art views complete");
        }
        IEnumerator SchoolViews(){
            Jump(3);yield return Settle(32);yield return Shot("middle-arrival");
            Require(!town.Blocked(player,.88f)&&street.distance<.5f,"middle school arrival");
            ToggleCar();Require(walking,"middle school car door");
            onFootView=true;heading=.096f;pitch=.39f;Pose(1);
            yield return Settle(30);yield return Shot("middle-walk");
            Place(new Vector2(338.51f,659.402f),2.6866f);gaze=-.77f;pitch=-1.05f;Pose(1);
            yield return Settle(30);yield return Shot("middle-west");
            Place(new Vector2(347.719f,680.501f),-.455f);gaze=.77f;pitch=-1.07f;Pose(1);
            yield return Settle(30);yield return Shot("middle-entrance");
            Place(new Vector2(394.023f,704.605f),1.115f);gaze=-1.82f;pitch=-1.24f;Pose(1);
            yield return Settle(30);yield return Shot("district");
            Jump(4);yield return Settle(32);yield return Shot("high-arrival");
            Place(new Vector2(215.297f,1124.144f),1.7445f);gaze=-1.16f;pitch=-1.23f;Pose(1);
            yield return Settle(30);yield return Shot("high-entrance");
            Place(new Vector2(250.13f,1130.118f),1.7445f);gaze=-2.2f;pitch=-1.21f;Pose(1);
            yield return Settle(30);yield return Shot("high-hall");
            Jump(4);Require(!town.Blocked(player,.88f)&&street.distance<.5f,"high school arrival");
            ToggleCar();Require(walking,"high school car door");
            onFootView=true;heading=.496f;pitch=.413f;Pose(1);
            yield return Settle(30);yield return Shot("high-walk");
            Debug.Log("AMHERST school visits passed");
        }
        // Measure the actual guided routes at the time scale used by players.
        // No screenshots or position resets occur inside a measurement.
        IEnumerator SchoolDrive(){
            Jump(2);yield return Settle(42);
            for(int stop=3;stop<=4;stop++){
                Navigate(stop);GuidedRide();
                Require(cruise,"no guided trip to school "+stop);
                var start=Time.realtimeSinceStartupAsDouble;
                var intervals=new List<float>();
                float planned=remaining,maxError=0;
                int late=0;
                StartMetrics();
                while(cruise&&Time.realtimeSinceStartupAsDouble-start<210){
                    yield return null;
                    float delta=Time.unscaledDeltaTime*1000;
                    intervals.Add(delta);
                    if(delta>1000f/30)late++;
                    maxError=Mathf.Max(maxError,street.distance);
                }
                double duration=Time.realtimeSinceStartupAsDouble-start;
                EndMetrics("ride-"+stop);
                Require(intervals.Count>0&&Near(stop,1)&&!cruise&&speed==0,"guided school arrival "+stop);
                intervals.Sort();
                Debug.Log($"AMHERST campus ride {stop} route={planned:F1}m elapsed={duration:F1}s frames={intervals.Count} avg={intervals.Count/duration:F1}fps p95={intervals[(int)(intervals.Count*.95f)]:F1}ms max={intervals[intervals.Count-1]:F1}ms late={late} maxOffset={maxError:F2}m");
                yield return Settle(25);yield return Shot("ride-"+stop);
            }
        }
        IEnumerator CabinViews(){
            Jump(0);yield return Settle(65);yield return Shot("evening");
            clearDay=true;LightingPreset();yield return Settle(42);yield return Shot("day");
            IEnumerator Look(string label,float x,float y,float z,float Y,float Z,float fov){
                page=3;
                lens.transform.position=car.TransformPoint(new Vector3(x,y,z));
                lens.transform.LookAt(car.TransformPoint(new Vector3(0,Y,Z)));
                lens.fieldOfView=fov;
                yield return Settle(30);yield return Shot(label);
            }
            yield return Look("rear",1.85f,2,-4.3f,.85f,-.41f,34);
            yield return Look("nose",-2.65f,1.47f,4.36f,.66f,.49f,35);
            yield return Look("glass",-.34f,1.77f,2.69f,.76f,.38f,32);
            yield return Look("profile",-4.79f,1.18f,-.68f,.58f,.12f,31);
            page=0;
            ChangeWeather(1);yield return Settle(40);yield return Shot("grey");
            ChangeWeather(2);while(rain<1)yield return null;
            yield return Settle(42);yield return Shot("drizzle");
            yield return Look("droplets",1.85f,2,-4.3f,.85f,-.41f,34);
            page=0;ChangeWeather(3);yield return Settle(55);yield return Shot("valley-fog");
            ChangeWeather(0);yield return Settle(62);
            ToggleCar();yield return Settle(22);
            yield return Look("empty",-.34f,1.77f,2.69f,.76f,.38f,32);
            Debug.Log("AMHERST cabin views complete");
        }
        IEnumerator BusViews(){
            clearDay=true;LightingPreset();
            IEnumerator View(string name,float x,float z,float X,float Z,float y=1.62f,float fov=59){
                var p=new Vector2(x,z);
                Place(p,WorldData.Heading(new Vector2(X,Z)-p));walking=onFootView=true;
                parked=data.stops[3].position;Pose(1);page=3;
                lens.transform.position=data.World(p,y);
                lens.transform.LookAt(data.World(new Vector2(X,Z),1.58f));lens.fieldOfView=fov;
                yield return Settle(30);yield return Shot("bus-"+name);page=0;
                Require(!town.Blocked(p,.24f),"bus view "+name);
            }
            yield return View("yard",237,589,272,572,3.45f,48);
            yield return View("line",251.5f,588,260,580,1.59f,55);
            yield return View("canopy",293,553,256,575,2.8f,46);
            yield return View("turn",271,594,262,568,2.64f,53);
            yield return View("high",227,603,267,570,41,57);
            yield return View("return",220,515,253,580,2,43);
            clearDay=false;LightingPreset();
            yield return View("after",280,582,264,571,1.57f,49);
            ChangeWeather(2);while(rain<1)yield return null;
            yield return View("rain",251.5f,588,260,580,1.59f,55);
            Debug.Log("AMHERST school lot complete");
        }
        IEnumerator FieldWalk(){
            clearDay=true;LightingPreset();
            foreach(var f in grounds){
                Jump(0);OpenMap();typing=true;foreach(char c in f.alias)Listen(c);
                Require(results.Count>0&&results[0].name==f.name,"find "+f.alias);
                FindStreet(results[0]);
                Debug.Log($"AMHERST route {f.name} {tripLength:F1}m to {previewPin.position}");
                Require(selection==PinId&&tripLength>2000&&tripLength<7000&&previewPin.area==f.street,"route to "+f.name);
                pin=previewPin;Jump(selection);
                yield return Settle(29);yield return Shot("visit-"+Array.IndexOf(grounds,f));
                Debug.Log($"AMHERST visit {f.name} {street.name} {player} blocked={town.Blocked(player,.9f)}");
                Require(!town.Blocked(player,.9f)&&Vector2.Distance(player,f.lane)<6,"school grounds arrival "+f.name);
                Require(Vector2.Dot(WorldData.Direction(heading+gaze),(f.door-player).normalized)>.999f,"view "+f.name);
            }
            Require(town.Blocked(new Vector2(256.12f,577.34f),.24f)&&
                !town.Blocked(new Vector2(258,577.34f),.24f)&&!town.Blocked(new Vector2(292.02f,562.95f),.94f),"bus aisle clearance");
            cleanFrame=true;parked=data.stops[4].position;
            Vector2 Local(float x,float z,float a,float u,float v)=>new(x+u*Mathf.Cos(a)-v*Mathf.Sin(a),z+u*Mathf.Sin(a)+v*Mathf.Cos(a));
            Vector2 TrackAt(float u,float v)=>Local(-50.95f,1047.02f,-.2134f,u,v);
            Vector2 CourtAt(float u,float v)=>Local(199.43f,467.5f,.1415f,u,v);
            int steps=0;float rise=0,total=0;
            IEnumerator Go(Vector2 to){
                while(Vector2.Distance(player,to)>.09f){
                    var start=player;
                    heading=WorldData.Heading(to-player);Walk(.05f,1,0);
                    var d=Vector2.Distance(start,player);
                    Require(d>.13f&&steps<5200,"grounds walk blocked at "+start+" toward "+to);
                    total+=d;rise=Mathf.Max(rise,Mathf.Abs(data.Height(start)-data.Height(player)));
                    if(++steps%30==0){town.Stream(player);Pose(1);yield return null;}
                }
            }
            const float l=46.74f,r=33.88f;
            var begin=TrackAt(-l,-r);
            Place(begin,0);walking=true;parked=data.stops[4].position;
            foreach(int s in new[]{1,-1}){
                yield return Go(TrackAt(s*l,-s*r));
                for(int k=1;k<=80;k++){
                    float a=k*Mathf.PI/80;
                    yield return Go(TrackAt(s*(l+r*Mathf.Sin(a)),-s*r*Mathf.Cos(a)));
                }
            }
            Debug.Log($"AMHERST complete inside lap {total:F2}m worst rise {rise:F4}m");
            Require(total>399&&total<401&&Vector2.Distance(player,begin)<.1f&&rise<.04f,"oval lap");
            Place(CourtAt(19.6f,43),0);walking=true;parked=data.stops[3].position;
            for(int i=1;i>=-1;i--){
                float v=i*36.55f;
                yield return Go(CourtAt(19.6f,v));
                Require(town.Blocked(CourtAt(16.7f,v-5),.24f)&&town.Blocked(CourtAt(7.27f,v),.24f),"court fence and net");
                yield return Go(CourtAt(15.21f,v));
                yield return Go(CourtAt(15.21f,v-9));
                yield return Go(CourtAt(-7.27f,v-9));
                yield return Go(CourtAt(15.21f,v-9));
                yield return Go(CourtAt(15.21f,v));
                yield return Go(CourtAt(19.6f,v));
            }
            Debug.Log($"AMHERST three gates passed, all fields walk {total:F1}m worst rise {rise:F4}m");
            Require(rise<.05f,"field footpath continuity");
        }
        IEnumerator FieldViews(){
            clearDay=true;LightingPreset();
            IEnumerator See(string name,float x,float z,float X,float Z,float lift=1.65f,float target=1.3f,float fov=59){
                var p=new Vector2(x,z);
                Place(p,WorldData.Heading(new Vector2(X,Z)-p));walking=onFootView=true;
                parked=data.stops[4].position;Pose(1);page=3;
                lens.transform.position=data.World(p,lift);
                lens.transform.LookAt(data.World(new Vector2(X,Z),target));lens.fieldOfView=fov;
                yield return Settle(35);yield return Shot("field-"+name);
                page=0;
                Debug.Log("AMHERST field view "+name+" blocked="+town.Blocked(p,.24f));
                Require(!town.Blocked(p,.24f),"obstructed field camera "+name);
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-bendCheck")>=0){
                yield return See("approach",281.8f,1054,282,1092,2.25f,1.3f,54);
                yield return See("ladder",274,1058,284,1066,1.7f,0,56);
                yield return See("entrance",281.6f,1081,280,1118,2.35f,1,52);
                yield return See("bend",307,1144,280,1091,53,0,53);
                yield return See("return",264,1127,284,1117,2.6f,1,55);
                Require(town.WalkLift(new Vector2(274.6f,1074))>.11f&&
                    town.WalkLift(new Vector2(274.6f,1064.5f))<.06f,"lowered high school crossing");
                Debug.Log("AMHERST school east bend complete");
                yield break;
            }
            yield return See("oval",-28,1161,-51,1045,99,0,54);
            yield return See("turn",-133,1054,-96,1024);
            yield return See("straight",-107,1095,-38,1081);
            yield return See("stand",-57,1095,-13,1072,2.4f,1,48);
            yield return See("finish",10,1067,-66,1082);
            yield return See("goal",-12,1032,-76,1056);
            yield return See("drive",-71,1112,-54,1071,2.6f,3,47);
            yield return See("green",81,1014,27,915,7,1,49);
            yield return See("infield",117,1342,76,1279,47,0,52);
            yield return See("home",88,1316,81,1293);
            yield return See("mound",80,1289,84,1311);
            yield return See("softball",84,1178,64,1152);
            yield return See("lot",155,1189,71,1162,2.3f,2,41);
            yield return See("six",265,543,196,466,78,0,51);
            yield return See("tennis",182,514,189,497);
            yield return See("service",205,456,206,470);
            yield return See("walk",217,503,221,460);
            yield return See("middle",248,513,254,499);
            yield return See("backstop",266,529,243,512,2,1.6f,49);
            yield return See("path",221,402,189,505,6,1,51);
            ChangeWeather(2);while(rain<1)yield return null;
            yield return See("cloud",194,481,191,461);
            yield return See("wet",-100,1094,-55,1083);
            ChangeWeather(0);while(rain>.001f)yield return null;
            clearDay=false;LightingPreset();
            yield return See("dusk",-25,1079,-87,1091);
            yield return See("twilight",234,517,196,492,2,1,49);
            Debug.Log("AMHERST school grounds complete");
        }
        IEnumerator CollegeWalk(){
            Jump(8);yield return Settle(35);
            ToggleCar();Require(walking,"UMass car door");
            Require(town.Blocked(new Vector2(-1090,18),.24f)&&town.Blocked(new Vector2(-1067,113),.24f),"UMass interiors");
            Require(town.Blocked(new Vector2(-1079,59),.24f)&&town.Blocked(new Vector2(-950,44),.24f),"UMass court and lake");
            var walk=new Vector2[]{new(-1149.3f,80.7f),new(-1142.2f,77.9f),new(-1118.7f,71.3f),
                new(-1112.1f,73.8f),new(-1098,69),new(-1093,84),new(-1069,78.5f),new(-1066.4f,87),
                new(-1047.3f,74.7f),new(-1034.6f,113.3f),new(-1032.4f,119.7f),new(-1021,111.6f),
                new(-1006.4f,98.1f),new(-997.2f,88.4f),new(-995.3f,74)};
            float length=0,maxRise=0;
            int steps=0;
            float Top()=>data.Height(player)+town.WalkLift(player);
            foreach(var point in walk){
                while(Vector2.Distance(player,point)>.154f){
                    Vector2 before=player;
                    float y=Top();
                    heading=WorldData.Heading(point-player);
                    Walk(.05f,1,0);
                    float distance=Vector2.Distance(player,before);
                    Require(distance>.13f&&steps<2600,"campus walk blocked at "+before+" toward "+point);
                    maxRise=Mathf.Max(maxRise,Mathf.Abs(Top()-y));length+=distance;
                    if(++steps%40==0){town.Stream(player);Pose(1);yield return null;}
                }
            }
            Debug.Log($"AMHERST continuous UMass walk {steps} steps, {length:F1}m max height change {maxRise:F3}m");
            Require(length>185&&maxRise<.05f,"footpath continuity");
            var path=new Vector2[]{new(-969.3f,166.4f),new(-963.8f,170.8f),new(-954,171.5f),
                new(-951.8f,172),new(-950.1f,173.2f),new(-942.5f,175.5f),new(-940.5f,175.1f),
                new(-939.2f,174.2f),new(-937.3f,174),new(-926.1f,170.4f),new(-923.1f,170.3f)};
            for(int direction=0;direction<2;direction++){
                if(direction==1)Array.Reverse(path);
                Place(path[0],0);walking=true;parked=data.stops[8].position;
                maxRise=length=0;steps=0;
                foreach(var point in path){
                    while(Vector2.Distance(player,point)>.085f){
                        Vector2 before=player;
                        float y=Top();
                        heading=WorldData.Heading(point-player);Walk(.028f,1,0);
                        float distance=Vector2.Distance(player,before);
                        Require(distance>.075f&&steps<900,"bridge blocked at "+before+" toward "+point);
                        maxRise=Mathf.Max(maxRise,Mathf.Abs(Top()-y));length+=distance;
                        if(++steps%24==0){town.Stream(player);Pose(1);yield return null;}
                    }
                }
                Debug.Log($"AMHERST island crossing direction={direction} length={length:F1}m max step={maxRise:F3}m");
                Require(length>45&&maxRise<.137f,"south crossing continuity");
            }
            // Follow the central opening from the plaza to the inner wall.
            Vector2 entry=new(-879.39f,229.98f),inside=new(-883.29f,217.58f);
            Place(entry,WorldData.Heading(inside-entry));walking=true;parked=data.stops[8].position;
            for(int i=0;i<91;i++)Walk(.05f,1,0);
            Require(Vector2.Distance(player,inside)<.15f,"studio colonnade passage");
            Require(town.Blocked(new Vector2(-882.0f,211.5f),.24f),"concert hall footprint");
            Debug.Log("AMHERST walked under the elevated studios");
            Require(town.Blocked(new Vector2(-959,172.15f),.24f),"bridge rail");
            Require(town.Blocked(new Vector2(-959,171.14f),.91f),"bridge vehicle restriction");

        }
        IEnumerator CollegeViews(){
            clearDay=true;LightingPreset();Jump(8);
            yield return Settle(58);yield return Shot("college-arrival");
            Require(!town.Blocked(player,.88f)&&street.distance<.8f,"UMass arrival");
            IEnumerator See(string name,float x,float z,float X,float Z,float tilt){
                var p=new Vector2(x,z);float angle=WorldData.Heading(new Vector2(X,Z)-p);
                Place(p,angle);walking=onFootView=true;parked=data.stops[8].position;
                pitch=tilt;Pose(1);yield return Settle(42);yield return Shot("college-"+name);
                Require(!town.Blocked(p,.24f),"campus camera obstructed "+name);
                Debug.Log($"AMHERST college {name} clear=True");
            }
            yield return See("common",-1032,146,-1071,96,1.68f);
            yield return See("west",-1103,151,-1067,114,1.41f);
            yield return See("door",-1032,111,-1064,114,2.1f);
            yield return See("glass",-1077,140,-1062,118,1.54f);
            yield return See("clock",-1017,113,-1060,116,1.61f);
            yield return See("library",-1066,93,-1087,17,2.4f);
            yield return See("court",-1095,75,-1072,41,.56f);
            yield return See("plaza",-1105,48,-1079,16,2.8f);
            yield return See("bank",-913,104,-1065,67,1.15f);
            yield return See("south",-924,160,-1067,76,1.06f);
            yield return See("shore",-980,-8,-1063,73,1.42f);
            yield return See("pond",-1021,113,-933,42,.22f);
            yield return See("approach",-847,-24,-1081,40,.91f);
            yield return See("north",-932,-69,-1074,57,.84f);
            yield return See("far",-693,-282,-1080,41,.68f);
            yield return See("walk",-1029,66,-1072,111,1.26f);
            yield return See("portico",-1087,125,-1070,117,1.26f);
            yield return See("tower",-1022,108,-1086,24,2.13f);
            yield return See("bridge",-962,170.93f,-932,173,-.53f);
            yield return See("island",-946,173.7f,-997,-12,.85f);
            yield return See("bridgewest",-929,171.31f,-956,173,-.18f);
            yield return See("arts",-904,279,-892,215,1.04f);
            yield return See("span",-882.93f,218.73f,-875,244,1.28f);
            yield return See("studio",-957,298,-898,197,.77f);
            yield return See("channel",-951,168,-885,171,.51f);
            yield return See("chimes",-1045,134,-1057,119,3.27f);
            ChangeWeather(2);while(rain<1)yield return null;
            yield return See("rain",-1032,146,-1071,96,1.68f);
            ChangeWeather(0);clearDay=false;LightingPreset();yield return Settle(80);
            yield return See("evening",-913,104,-1065,67,1.15f);
            yield return CollegeWalk();
            Debug.Log("AMHERST college views complete");
        }
        IEnumerator NorthViews(){
            clearDay=true;LightingPreset();
            IEnumerator See(string name,float x,float z,float X,float Z,bool walk=false,float tilt=0){
                var p=new Vector2(x,z);float angle=WorldData.Heading(new Vector2(X,Z)-p);
                if(name=="east"||name=="pine")PlaceOnLane(name=="east"?4853:4863,x,z,X-x,Z-z);
                else Place(p,angle);
                if(walk){walking=onFootView=true;parked=p-WorldData.Direction(angle)*22;}
                pitch=tilt;Pose(1);yield return Settle(35);yield return Shot("north-"+name);
                Debug.Log($"AMHERST north {name} clear={!town.Blocked(p,.24f)}");
            }
            yield return See("exit",38,-1631,11,-1629);
            yield return See("harlow",22,-1699,35,-1800);
            yield return See("grantwood",36,-1806,44,-1870);
            yield return See("ridge",55,-1970,65,-2050);
            yield return See("edge",57,-2032,101,-2010,true,.09f);
            yield return See("entry",61,-2067,150,-2055,true,.06f);
            yield return See("field",87,-2064,165,-2011,true,.03f);
            yield return See("return",105,-2107,65,-2060,true,.03f);
            yield return See("stones",81,-2046,80,-2012,true,0);
            yield return See("northbound",72,-2097,87,-2184);
            yield return See("southbound",81,-2170,69,-2094);
            yield return See("owen",102,-2263,118,-2358);
            yield return See("pine",146,-2509,150,-2547);
            yield return See("east",82,-2532,158,-2551);
            yield return See("corner",166,-2553,117,-2537,true);
            yield return See("crossing",109,-2541,84,-2546,true);
            yield return See("hill",62,-2552,-14,-2583);
            yield return See("puffer",-61,-2604,-136,-2612);
            yield return See("bend",-191,-2631,-258,-2678);
            yield return See("state",-309,-2740,-331,-2767);
            yield return See("junction",-354,-2733,-328,-2765);
            yield return See("mill",-366,-2779,-330,-2765);
            yield return See("oneway",-316,-2786,-275,-2813);
            clearDay=false;LightingPreset();
            yield return See("sunset",58,-2029,150,-2082,true,.09f);
            yield return See("dusk",42,-1860,57,-1989);
            ChangeWeather(2);while(rain<1)yield return null;
            yield return See("rain",142,-2488,151,-2546);
            yield return See("wet",-266,-2691,-336,-2776);
            ChangeWeather(3);yield return Settle(38);
            yield return See("fog",95,-2059,204,-2040,true);
            Debug.Log("AMHERST north views complete");
        }
        IEnumerator GreenViews(){
            clearDay=true;LightingPreset();
            IEnumerator See(string name,float x,float z,float X,float Z,float tilt=-.03f,bool drive=false){
                var p=new Vector2(x,z);
                float angle=WorldData.Heading(new Vector2(X,Z)-p);
                Place(p,angle);
                if(!drive){walking=onFootView=true;parked=p-WorldData.Direction(angle)*15;pitch=tilt;}
                Pose(1);yield return Settle(32);yield return Shot("green-"+name);
                Debug.Log($"AMHERST loop {name} elevation {data.Height(p):F2} clear={!town.Blocked(p,.24f)}");
            }
            Jump(0);yield return Settle(55);yield return Shot("green-start");
            yield return See("home",659,-1044,662,-1016,.38f);
            yield return See("porch",662,-1033,659.5f,-1019,.56f);
            yield return See("drive",678,-1039,670,-1014,.61f);
            yield return See("south",691,-1040,705,-1017,.26f);
            yield return See("east",716,-1074,742.5f,-1069,.23f);
            yield return See("northeast",709,-1095,723.7f,-1126,.45f);
            yield return See("north",683,-1108,687,-1134,.54f);
            yield return See("poolside",662,-1101,651,-1132,.43f);
            yield return See("bend",611,-1104,610,-1137,.45f);
            yield return See("cape",585,-1117,586,-1083,.32f);
            yield return See("west",642,-1086,616,-1051,.18f);
            yield return See("island",653,-1052,687,-1081,.47f);
            yield return See("entrance",623,-1099,650,-1088,0,true);
            yield return See("circle",716,-1073,714,-1095,0,true);
            yield return See("leaving",653,-1052,646,-1073,0,true);
            yield return Sample("Cherry Lane daylight",128);
            yield return See("gallery",663.8f,-1028.5f,659.1f,-1020.3f,.28f);
            yield return See("hoop",674.75f,-1028.6f,672,-1016,.63f);
            yield return See("garden",668.9f,-1024.1f,660,-1023,.16f);
            yield return See("mail",670,-1039,673,-1032,.19f);
            yield return See("across",648.78f,-1036.1f,663,-1016,.68f);
            yield return See("deck",656.52f,-996.43f,659.8f,-1018,.73f);
            yield return See("lane",674,-1039,658,-1047,.18f,true);
            clearDay=false;LightingPreset();Jump(0);yield return Settle(42);yield return Shot("green-evening");
            gaze=Angle(heading,WorldData.Heading(new Vector2(662,-1016)-player));pitch=.59f;Pose(1);
            yield return Settle(30);yield return Shot("green-back");
            ChangeWeather(2);while(rain<1)yield return null;
            yield return See("rain",659,-1044,662,-1016,.38f);
            yield return See("wet",666,-1105,644,-1091,0,true);
            yield return Sample("Cherry Lane rain",128);
            ChangeWeather(3);yield return Settle(46);
            yield return See("mist",679,-1040,660,-1018,.7f);
            yield return Sample("Cherry Lane fog",128);
            Debug.Log("AMHERST loop views complete");
        }
        IEnumerator NeighborhoodViews(){
            clearDay=true;LightingPreset();
            IEnumerator View(string title,float x,float z,float bearing,float look=0){
                Place(new Vector2(x,z),bearing);
                if(look!=0){gaze=look;pitch=-1.4f;Pose(1);}
                yield return Settle(32);
                Require(street.distance<.6f&&!town.Blocked(player,.95f),title+" street obstructed");
                yield return Shot(title);
            }
            yield return View("orchard",92.28f,-1613.07f,1.93f,1.54f);
            yield return View("slope",149.02f,-1513.97f,-3.02f,1.56f);
            yield return View("green",152.8f,-1457.9f,.04f,1.39f);
            yield return View("west",204.4f,-1428.98f,-1.42f);
            yield return View("bend",175.3f,-1433.71f,1.72f,1.60f);
            yield return View("weaver",284.4f,-1535.94f,.16f,1.56f);
            yield return View("common",288.51f,-1563.52f,-2.98f,1.56f);
            yield return View("sheerman",175.35f,-1310.53f,1.73f,1.56f);
            yield return View("emily",271.31f,-1189.23f,2.75f,-1.57f);
            yield return View("woods",435.82f,-1379.81f,2.36f,1.48f);
            yield return View("ridge",458.87f,-1339.66f,-.17f,1.54f);
            yield return View("north",459.24f,-1310.51f,-.08f);
            ChangeWeather(2);while(rain<1)yield return null;
            yield return View("showers",149.02f,-1513.97f,-.12f);
            Debug.Log("AMHERST neighborhood views complete");
        }
        // Use the surveyed westbound half of Chestnut. A saved world pose
        // from the older, wider road put the right wheels on the curb.
        void ChestnutView(){
            Place(new Vector2(367,780),-1.4f);
            Require(street.name=="Chestnut Street","Chestnut reference road");
            var dir=WorldData.Direction(street.heading);
            if(dir.x>0)dir=-dir;
            float offset=data.RightLane(street.id,street.point);
            Place(street.point+new Vector2(-dir.y,dir.x)*offset,WorldData.Heading(dir));
            float margin=street.width-street.distance-1.06f;
            Require(margin>.5f&&Mathf.Abs(street.distance-offset)<.012f,"Chestnut lane clearance");
            Debug.Log($"AMHERST Chestnut position {player.x:F2},{player.y:F2} estimated right clearance {margin:F2}m");
        }
        IEnumerator MillViews(){
            clearDay=true;LightingPreset();
            IEnumerator See(string name,float x,float z,float X,float Z,float pitchDown=-.35f,bool drive=false){
                var p=new Vector2(x,z);
                float angle=WorldData.Heading(new Vector2(X,Z)-p);
                Place(p,angle);
                if(!drive){
                    walking=onFootView=true;
                    parked=p-WorldData.Direction(angle)*14;
                    pitch=pitchDown;
                }
                Pose(1);yield return Settle(32);yield return Shot("mill-"+name);
                Debug.Log($"AMHERST mill {name} {street.name} width {street.width} blocked={town.Blocked(p,.25f)}");
            }
            OpenMap();typing=true;foreach(char c in "waterfall")Listen(c);
            Require(results.Count>0&&results[0].name==Waterfall,"Mill River search");
            FindStreet(results[0]);
            Require(preview.Count>2&&previewPin.approach,"Mill Street bridge routing");
            Debug.Log($"AMHERST waterfall route {tripLength:F0}m from home");
            pin=previewPin;Jump(selection);yield return Settle(42);yield return Shot("mill-jump");
            Require(street.name=="Mill Street"&&WorldData.Direction(heading).y<-.95f,"lookout facing north");
            for(int j=0;j<=54;j++){
                var pos=Vector2.Lerp(new Vector2(-391.6f,-2859.7f),new Vector2(-388.3f,-2833.5f),j/54f);
                Require(!town.Blocked(pos,1.08f)&&town.WalkLift(pos)==0,"clear bridge deck");
                Require(town.Blocked(pos+Vector2.right*4.27f,.22f)&&town.Blocked(pos-Vector2.right*2.33f,.22f),"bridge rails");
            }
            Require(town.Blocked(new Vector2(-369,-2850),.25f),"Mill River water");
            yield return See("north",-388,-2824,-391,-2851,0,true);
            yield return See("deck",-389,-2846,-393,-2874,-.48f);
            yield return See("bridge",-387.45f,-2850,-351,-2851,-.17f);
            yield return See("rocks",-388.45f,-2857,-350,-2846,-.35f);
            yield return See("downstream",-392.32f,-2851,-410,-2842,-.53f);
            yield return See("south",-395,-2868,-390,-2843,0,true);
            yield return See("state",-207,-2835,-171,-2839,0,true);
            yield return See("arrival",-177,-2840,-177,-2860,0,true);
            yield return See("gate",-169.6f,-2845,-168,-2856,-.61f);
            yield return See("sign",-174,-2844.5f,-174.4f,-2850.85f,-.39f);
            yield return See("trail",-167.8f,-2859,-171.1f,-2869.8f,-.49f);
            yield return See("foot",-178,-2843,-179,-2866,-.58f);
            yield return See("path",-177,-2854,-181,-2890,-.55f);
            yield return See("return",-177,-2866,-177,-2845,-.12f);
            yield return See("shore",-186,-2887,-242,-2909,-.4f);
            clearDay=false;LightingPreset();
            yield return See("evening",-387.45f,-2850,-351,-2851,-.17f);
            clearDay=true;ChangeWeather(3);
            yield return See("fog",-387.45f,-2850,-351,-2851,-.17f);
            ChangeWeather(2);while(rain<1)yield return null;
            yield return See("rain",-387.45f,-2850,-351,-2851,-.17f);
            yield return Sample("wet waterfall",125);
            yield return See("showers",-177,-2840,-177,-2860,0,true);
            Debug.Log("AMHERST mill tour complete");
        }
        IEnumerator AvenueViews(){
            clearDay=true;LightingPreset();
            IEnumerator See(string label,float x,float z,float xx,float zz,float tilt=-.43f,bool car=false){
                var p=new Vector2(x,z);
                var a=WorldData.Heading(new Vector2(xx,zz)-p);
                Place(p,a);
                if(!car){walking=onFootView=true;parked=p-WorldData.Direction(a)*15;pitch=tilt;}
                Pose(1);yield return Settle(32);yield return Shot(label);
                Debug.Log($"AMHERST avenue {label} {street.name} walk {town.WalkLift(p):F3}m clear={!town.Blocked(p,.23f)}");
            }
            yield return See("strong",-162.5f,225,-159.68f,193,0,true);
            yield return See("south",-167.92f,196.8f,-154.95f,198.41f,-.99f);
            yield return See("west",-133.32f,188.58f,-160.3f,185.51f,0,true);
            yield return See("landing",-152.71f,194.16f,-151.51f,178.31f,-.71f);
            yield return See("corner",-151.64f,177.97f,-154.47f,194,-1.42f);
            yield return See("wildwood",-124.42f,193.25f,-98.38f,196.62f,0,true);
            yield return See("eastman",-49.58f,-909.92f,-51.28f,-929,0,true);
            yield return See("crossing",-60.77f,-930.12f,-47,-931.73f,-.85f);
            yield return See("north-fire",-48.3f,-931.25f,-18.3f,-981.2f,.19f);
            yield return See("path",-50.68f,-931.13f,-26.7f,-921,.04f);
            yield return See("east",-30.84f,-946.69f,-72,-940.7f,0,true);
            yield return See("station",-62.31f,-976.79f,-29,-983,.53f);
            yield return See("school-road",-36.16f,-741.54f,-34.1f,-716,0,true);
            yield return See("cherry",35.6f,-1626.22f,11,-1629,0,true);
            clearDay=false;LightingPreset();
            yield return See("evening",-162.5f,225,-159.68f,193,0,true);
            ChangeWeather(2);while(rain<1)yield return null;
            yield return See("rain",-124.42f,193.25f,-98.38f,196.62f,0,true);
            yield return See("wet",-168.12f,197,-154.95f,198.41f,-1.05f);
            yield return See("lights",-49.58f,-909.92f,-51.28f,-929,0,true);
            ChangeWeather(0);while(rain>0)yield return null;
            void Footpath(string label,params Vector2[] points){
                Place(points[0],0);
                walking=true;parked=player-Vector2.one*15;
                float length=0,step=0;int n=0;
                Vector2 at=player;
                float Top()=>data.Height(player)+town.WalkLift(player);
                foreach(var q in points){
                    while(Vector2.Distance(player,q)>.084f){
                        float h=Top();var prev=player;
                        heading=WorldData.Heading(q-player);Walk(.025f,1,0);
                        float delta=Vector2.Distance(player,prev),rise=Mathf.Abs(h-Top());
                        if(rise>step){at=player;step=rise;}
                        length+=delta;
                        Require(delta>.064f&&++n<2400,"pedestrian blocked on "+label+" at "+prev);
                    }
                }
                Debug.Log($"AMHERST walked {label} {length:F1}m in {n} steps, largest rise or drop {step:F3}m near {at}");
                Require(step<.055f,"landing continuity "+label);
            }
            Footpath("Strong and East Pleasant",new(-151.16f,171.17f),new(-151.69f,178.53f),
                new(-151.77f,180.09f),new(-152.31f,192.21f),new(-152.63f,194.25f),
                new(-154.32f,195.56f),new(-155.98f,198.52f),new(-156.86f,198.56f),
                new(-166.22f,196.93f),new(-168.14f,197.1f),new(-168.58f,200.2f),new(-170.74f,204.57f));
            Footpath("Eastman",new(-62.9f,-929.54f),new(-59.36f,-930.17f),new(-48.41f,-931.53f),
                new(-46.66f,-931.68f),new(-44.17f,-930.12f),new(-15.73f,-911.21f),new(-13.47f,-909.54f));
            Debug.Log("AMHERST avenue tour complete");
        }
        IEnumerator CurbViews(){
            clearDay=true;LightingPreset();
            IEnumerator See(string name,float x,float z,float X,float Z,float pitchDown=-.53f,bool drive=false){
                var p=new Vector2(x,z);
                float angle=WorldData.Heading(new Vector2(X,Z)-p);
                Place(p,angle);
                if(!drive){
                    walking=onFootView=true;
                    parked=new Vector2(x,z)-WorldData.Direction(angle)*14;
                    pitch=pitchDown;
                }
                Pose(1);yield return Settle(36);yield return Shot("curb-"+name);
                Debug.Log($"AMHERST curb {name} {town.FleetStats}");
                if(name=="lot"||name=="north")Require(town.VisibleCars>=3,"parked models missing");
                if(name=="lot"||name=="north"||name=="rain")yield return Sample(name,180);
            }
            yield return See("north",-401.25f,1419,-401.7f,1389,0,true);
            yield return See("sedan",-400.46f,1416.5f,-396.88f,1420.65f);
            yield return See("rear",-400.36f,1423.64f,-396.88f,1420.27f);
            yield return See("estate",-408.84f,1418.86f,-412.28f,1414.64f);
            yield return See("hatch",-407.19f,1405.22f,-412.26f,1407.94f);
            yield return See("utility",-401.24f,1411.93f,-396.96f,1414.5f);
            yield return See("shops",-394.7f,1426.39f,-394.84f,1406,-.28f);
            float high=0;
            for(int k=0;k<32;k++)high=Mathf.Max(high,town.WalkLift(new Vector2(-397+k*.2f,1426.39f)));
            Debug.Log($"AMHERST sidewalk {high:F3}m above grade");
            Require(high>.12f&&high<.15f&&town.WalkLift(new Vector2(-401.25f,1419))==0,"walk and lane heights");
            yield return See("pickup",-2684.4f,3500.89f,-2681.82f,3506.21f);
            yield return See("saloon",-2678.8f,3511.5f,-2684.6f,3511.32f);
            yield return See("lot",-2675.24f,3500.1f,-2690,3513,-.3f);
            // Place one real traffic agent on North Pleasant. Let it advance
            // into the normal following-distance check with a waiting car.
            Place(new Vector2(-401.3f,1416.6f),0);
            var north=data.roads[street.id];
            Require(north.name=="North Pleasant Street","northbound traffic fixture");
            ResetTraffic();nextTraffic=Time.time+15;
            var lead=new Neighbor{road=north,to=north.points.Length-1,step=1,type=1,color=5,
                position=new Vector2(-404.68f,1428.6f),speed=5};
            traffic.Add(lead);
            var begin=Time.time;
            while(Time.time-begin<4&&lead.speed>.01f)yield return null;
            Require(lead.traveled>2&&lead.speed<=.01f&&town.passing.Count==1&&town.passing[0].braking,"traffic braking");
            Debug.Log($"AMHERST traffic travel={lead.traveled:F2}m speed={lead.speed:F2} braking={town.passing[0].braking}");
            walking=onFootView=true;parked=player;
            player=new Vector2(-404.2f,1429.8f);
            yaw=heading=.49f;pitch=-.45f;
            // Freeze simulation for the photo after checking the real stop.
            cleanFrame=true;Pose(1);yield return Settle(12);yield return Shot("curb-brake");cleanFrame=false;
            yield return See("eastman",-49.51f,-909.06f,-50.4f,-933.8f,0,true);
            yield return See("strong",-124.42f,193.25f,-98.38f,196.62f,0,true);
            ChestnutView();yield return Settle(36);yield return Shot("curb-chestnut");
            yield return See("crossing",356.4f,769.92f,351.6f,774.95f,-1.42f);
            yield return See("school-drive",334.1f,797.1f,335.9f,780.1f,-.8f,true);
            yield return See("north-ramp",349.3f,763.6f,351.2f,773.2f,-1.69f);
            yield return See("walk",-50.17f,-910.6f,-49.83f,-930.6f,-.73f);
            yield return See("school",114.9f,242.1f,130.11f,240.97f,-.14f);
            clearDay=false;LightingPreset();
            yield return See("evening",-400.67f,1424.03f,-396.96f,1414.5f,-.33f);
            ChangeWeather(2);while(rain<1)yield return null;
            yield return See("rain",-401.25f,1419,-401.7f,1389,0,true);
            yield return See("damp",-408.84f,1418.86f,-412.28f,1414.64f);
            Debug.Log("AMHERST curbside tour complete");
        }
        IEnumerator WildwoodViews(){
            clearDay=true;LightingPreset();Jump(2);
            const float a=-.675f;
            Vector2 Site(float u,float v)=>new Vector2(155.9f+u*Mathf.Cos(a)-v*Mathf.Sin(a),253.65f+v*Mathf.Cos(a)+u*Mathf.Sin(a));
            Require(!town.Blocked(player,.95f)&&street.distance<.6f,"Wildwood arrival");
            yield return Settle(40);yield return Shot("wild-arrival");
            IEnumerator View(string name,float u,float v,float targetU,float targetV,bool eyes=false){
                var p=Site(u,v);
                var look=WorldData.Heading(Site(targetU,targetV)-p);
                if(eyes){
                    Jump(2);ToggleCar();player=p;onFootView=true;
                    heading=yaw=look;pitch=.163f;
                }else{
                    Place(p,look);
                    pitch=-1;
                }
                Pose(1);yield return Settle(33);yield return Shot("wild-"+name);
            }
            yield return View("strong",-60,-96,-103,-40);
            yield return View("drive",-86,-14,-39,-8);
            yield return View("school",-43,-44,-38,0);
            yield return View("gate",-42.95f,-14.69f,-42.61f,0);
            yield return View("doors",-42,-7.85f,-43,.1f,true);
            yield return View("side",2,-15.2f,-34,-2);
            yield return View("windows",14,-8,-23,-.9f,true);
            yield return View("walk",-67,-8,-39,-4,true);
            yield return View("court",35,-1,29,29,true);
            yield return View("gym",43,47,25,32,true);
            yield return View("rear",-38,104,-41,75,true);
            yield return View("swings",20,102,-3,90,true);
            yield return View("yard",-92,103,-72,88,true);
            yield return View("west",-125,47,-91,26);
            yield return View("turn",-67,-88,-48,-108);
            yield return View("ladder",-112,-40,-128,-21);
            yield return View("sign",-34,-66,-34,-55,true);
            yield return View("play",-77,101,-75,91,true);
            yield return View("path",-9,-6,-7,0,true);
            Require(!town.Blocked(Site(-42.6f,1),.15f)&&town.Blocked(Site(-42.6f,1.9f),.15f),"Wildwood recessed entry collision");
            Require(town.Blocked(Site(-72.6f,91.93f),.15f)&&town.Blocked(Site(9.25f,91.87f),.15f),"Wildwood yard collisions");
            ChangeWeather(3);yield return View("mist",-43,-44,-38,0);
            yield return View("mist-stalls",-60.25f,-39.58f,-44.38f,-51.57f);
            ChangeWeather(2);while(rain<1)yield return null;
            yield return View("rain",-50,-14.6f,-39,-2);
            yield return View("wet-stalls",-60.25f,-39.58f,-44.38f,-51.57f);
            Debug.Log("AMHERST Wildwood views complete");
        }
        IEnumerator HadleyViews(){
            clearDay=true;LightingPreset();
            IEnumerator View(string title,float u,float v,float bearing=0){
                const float a=-.595f;
                Place(new Vector2(-2739+u*Mathf.Cos(a)-v*Mathf.Sin(a),3668+v*Mathf.Cos(a)+u*Mathf.Sin(a)),Mathf.PI+a+bearing);
                pitch=-1.45f;Pose(1);
                yield return Settle(35);yield return Shot(title);
            }
            Jump(9);yield return Settle(42);yield return Shot("arrival");
            Require(!town.Blocked(player,.88f)&&street.distance<.6f,"mall arrival");
            yield return View("avenue",104,-190,-1.47f);
            yield return View("approach",140,-186.2f,-1.56f);
            var area=data.controls.Get(WorldData.Cell(new Vector2(-2706.78f,3419.54f)));
            var east=area.bars.Find(b=>b.source==61791367&&b.road==3482);
            Require(east!=null,"Russell Street eastbound control");
            var right=new Vector2(-east.forward.y,east.forward.x);
            var lane=east.point+right*1.74f;
            var go=Mathf.Repeat(3-east.group*4.71f+east.phase*19,38);
            Place(lane-east.forward*25,WorldData.Heading(east.forward));
            town.TickRoads(Mathf.Repeat(go+22-town.RoadTime,38));
            route=new List<Vector2>{lane,lane+east.forward*55};
            next=0;cruise=true;speed=10;remaining=80;guide.Reset();
            for(int i=0;i<128;i++)Drive(.05f,0,0);
            float gap=Vector2.Dot(east.point-player,east.forward);
            Require(gap>2.5f&&gap<4&&speed<.3f,"red light before mall entrance");
            Pose(1);yield return Settle(30);yield return Shot("signal");
            town.TickRoads(Mathf.Repeat(go-town.RoadTime,38));
            for(int i=0;i<40;i++)Drive(.05f,0,0);
            Require(Vector2.Dot(player-east.point,east.forward)>1,"advance on Russell Street green");
            Debug.Log($"AMHERST Route 9 car center stopped {gap:F2} m before stripe and advanced on green");
            cruise=false;Navigate(-1);
            yield return View("entrance",187.8f,-164);
            yield return View("exit",197.6f,-147,3.263f);
            yield return View("panorama",-15,-72,.08f);
            yield return View("west",-163,-19,-.22f);
            yield return View("arcade",-90,-5,-.13f);
            yield return View("sports",-53,-38,-.22f);
            yield return View("east",22,-35,-.15f);
            yield return View("arch",103,-22,.21f);
            yield return View("market",10,-89,2.44f);
            yield return View("cinema",-5,224,3.14f);
            ChangeWeather(2);while(rain<1)yield return null;
            yield return View("rain",85,-46,-.14f);
            Debug.Log("AMHERST Hadley views complete");
        }
        IEnumerator FinderTest(){
            mute=true;clearDay=true;LightingPreset();
            yield return Settle(50);
            void Enter(string s){
                CloseSearch();typing=true;
                foreach(char c in s)Listen(c);
            }
            OpenMap();
            Enter("Garage");
            Require(results.Count>0&&results[0].name==GarageName,"campus garage search");
            FindStreet(results[0]);
            Require(preview.Count>2&&previewPin.laneStop&&previewPin.area=="Campus Center Way"&&
                WorldData.Direction(previewPin.heading).x>.9f&&tripLength>1600&&tripLength<9000,"garage approach "+tripLength);
            Debug.Log($"AMHERST {GarageName} from Cherry Lane {tripLength:F0}m");
            yield return Settle(10);yield return Shot("garage-route");
            foreach(string word in new[]{UnderDeck,RockyDeck,HadleyDeck}){
                Enter(word);Require(results.Count>0&&results[0].name==word,"overpass search "+word);
                FindStreet(results[0]);
                Require(preview.Count>2&&previewPin.laneStop&&tripLength>2600&&tripLength<15000,"overpass preview "+word+" "+tripLength);
                Debug.Log($"AMHERST {word} from Cherry Lane {tripLength:F0}m");
                yield return Settle(10);yield return Shot(word==UnderDeck?"under-route":word==RockyDeck?"rocky-route":"bridge-route");
            }
            foreach(string word in new[]{"57 East Pleasant","Kendrick Place","Rotary","Triangle roundabout"}){
                bool circle=word=="Rotary"||word=="Triangle roundabout";
                Enter(word);Require(results.Count>0&&results[0].name==(circle?RotaryName:KendrickName),"circle search "+word);
                FindStreet(results[0]);
                Require(preview.Count>2&&previewPin.laneStop&&previewPin.area=="East Pleasant Street"&&
                    WorldData.Direction(previewPin.heading).y>.89f,"side of East Pleasant "+word);
                Debug.Log($"AMHERST {word} from Cherry Lane {tripLength:F0}m");
            }
            yield return Settle(12);yield return Shot("triangle-route");
            foreach(string word in new[]{"Cushman Market","491 Pine","Cushman Market & Café"}){
                Enter(word);Require(results.Count>0&&results[0].name==MarketName,"market search "+word);
            }
            FindStreet(results[0]);
            Require(preview.Count>2&&previewPin.laneStop&&previewPin.area=="491 Pine Street","market route from Cherry Lane");
            Debug.Log($"AMHERST market search from Cherry Lane {tripLength:F0}m");
            yield return Settle(12);yield return Shot("market-route");
            Enter("Chestnut Street");
            Require(results.Count>0&&results[0].point.x> -300&&results[0].point.x<520,"local Chestnut");
            Debug.Log($"AMHERST search local Chestnut {results[0].point}");
            Enter("Cherry & Kellogg");Require(results.Count==0,"false crossing");
            Enter("Regional @ Chestnut");
            Require(results.Count==1&&results[0].point.y>790,"school approach");
            Enter("Chestnut & Regional");
            Require(results.Count==1&&results[0].point.x>354,"Chestnut approach");
            yield return Settle(8);yield return Shot("lookup");
            FindStreet(results[0]);
            Require(selection==PinId&&preview.Count>2&&previewPin.approach,"junction preview route");
            Debug.Log($"AMHERST preview {previewPin.name} from home {tripLength:F0}m");
            yield return Settle(8);yield return Shot("route");
            pin=previewPin;Jump(selection);
            yield return Settle(40);yield return Shot("arrival");
            Require(street.name=="Chestnut Street"&&street.width-street.distance>1.58f&&
                    WorldData.Direction(heading).x<-.88f&&player.x>354&&player.x<370,"junction arrival");
            OpenMap();Enter("North Pleasant & Kellogg");
            Require(results.Count>=1&&Vector2.Distance(results[0].point,new Vector2(-405,1382))<32,"North Pleasant and Kellogg");
            FindStreet(results[0]);pin=previewPin;Jump(selection);
            yield return Settle(40);yield return Shot("kellogg");
            Require(street.name=="North Pleasant Street","downtown arrival");
            Debug.Log("AMHERST street finder passed both directions, duplicate name, unmatched pair, route and arrivals");
        }
#if DEVELOPMENT_BUILD
        UnityEngine.Rendering.GraphicsStateCollection routeTrace;
        IEnumerator CaptureRouteStates(){
            Require(auditTarget!=null&&testing,"trace only in the offscreen player");
            mute=true;
            // Native camera positions from the Cherry Lane to Puffer's Pond
            // frame log, including the two first-use shader stalls.
            foreach(var (east,south,degrees) in new[]{
                (660f,-1045f,-30f),(646.51f,-1090.99f,-66.19f),(538f,-1149f,-48f),
                (462f,-1328f,-7f),(309f,-1414f,-81f),(155f,-1444f,4f),
                (108f,-1608f,-62f),(17f,-1661f,7f),(53f,-1962f,7f),
                (83.14f,-2164.71f,10.12f),(100.37f,-2258.45f,10.79f),
                (150f,-2526f,5f),(43f,-2560f,-71f),(-178f,-2623f,-58f),
                (-327f,-2764f,-57f),(-177f,-2839f,85f)}){
                Place(new Vector2(east,south),degrees*Mathf.Deg2Rad);
                yield return Settle(10);
            }
            ToggleCar();yield return Settle(12);
            for(int i=1;i<=3;i++){ChangeWeather(i);yield return Settle(24);}
            ChangeWeather(0);clearDay=true;LightingPreset();
            foreach(int stop in new[]{0,2,3,4,6,7}){
                Jump(stop);yield return Settle(12);
            }
            OpenMap();yield return Settle(12);page=0;
            routeTrace.EndTrace();
            Require(routeTrace.totalGraphicsStateCount>0,"empty graphics trace");
            Require(routeTrace.SaveToFile(Path.Combine(TestFolder,"ValleyDrive.graphicsstate")),"could not save graphics trace");
            Debug.Log($"AMHERST Metal captured {routeTrace.totalGraphicsStateCount} states {routeTrace.variantCount} variants");
        }
#endif
        IEnumerator DriveTest(){
            Directory.CreateDirectory(TestFolder);
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-gpuStudy")>=0){
                yield return GpuStudy();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-groundSurvey")>=0){
                Require(testing&&auditTarget!=null,"Ground survey requires offline rendering");
                mute=true;
                yield return Settle();
                yield return town.WriteGroundSurvey(TestFolder);
                Application.Quit();yield break;
            }
#if DEVELOPMENT_BUILD
            if(routeTrace!=null){yield return CaptureRouteStates();Application.Quit();yield break;}
#endif
            Debug.Log($"AMHERST device {SystemInfo.graphicsDeviceName} {SystemInfo.graphicsDeviceType} {lens.pixelWidth}x{lens.pixelHeight} offscreen={auditTarget!=null} vsync={QualitySettings.vSyncCount} pipeline={UnityEngine.Rendering.GraphicsSettings.currentRenderPipeline}");
            Require(Mathf.Abs(data.Survey(new Vector2(660,-1045))+14.67f)<.06f,"Cherry Lane elevation");
            Require(Mathf.Abs(data.Survey(new Vector2(712,-1060))+18.62f)<.06f,"east side of loop");
            Require(Mathf.Abs(data.Survey(new Vector2(-177,-2886))+24.22f)<.06f,"pond elevation");
            Debug.Log($"AMHERST checked {data.controls.CheckShoreNodes()} shore nodes against pond polygon");
            Require(Mathf.Abs(data.Height(new Vector2(660,-1045))+14.74f)<.025f,"graded Cherry Lane");
            for(int i=1;i<data.stops.Length;i++)Require(data.Route(player,i).Count>=2,"no path to "+i);
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-lindenTraffic")>=0){
                yield return LindenTraffic();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-pondSkipTour")>=0){
                CheckPondSkips();
                yield return PondSkipTour();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-walkDesk")>=0){
                yield return WalkDesk();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-walkCheck")>=0){
                yield return WalkCheck();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-manualRide")>=0){
                yield return ManualRide(false);Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-wheelReplay")>=0){
                yield return ManualRide(true);Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-loopReturn")>=0){
                yield return ReturnCheck();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-schoolPath")>=0){
                yield return SchoolPath();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-laneWalk")>=0){
                yield return LaneWalk();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-quadCheck")>=0){
                yield return CheckQuadrangle();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-parkingCheck")>=0){
                yield return CheckParking();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-apronCheck")>=0){
                yield return CheckAprons();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-shoreCheck")>=0){
                yield return CheckReservoirs();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-branchCheck")>=0){
                yield return BranchVisit();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-roadbedCheck")>=0){
                yield return CheckRoadbed();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-pleasantDrive")>=0){
                yield return PondRoutes("pleasant",true);Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-garageDrive")>=0){
                yield return PondRoutes("garage",true);Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-checkBridges")>=0){
                yield return CheckOverpasses();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-southeastDrive")>=0){
                yield return PondRoutes("southeast",true);Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-bridgeDrive")>=0){
                yield return PondRoutes("bridge",true);Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-rotaryDrive")>=0){
                yield return PondRoutes("rotary",true);Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-marketDrive")>=0){
                yield return PondRoutes("market",true);Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-henryDrive")>=0){
                yield return PondRoutes("henry",true);Application.Quit();yield break;
            }
            foreach(string routeName in new[]{"pond","pine","state","henry","market","rotary","bridge","tunnel","rocky","garage","pleasant"}){
                if(Array.IndexOf(Environment.GetCommandLineArgs(),"-verify-"+routeName)>=0){
                    yield return PondRoutes(routeName);Application.Quit();yield break;
                }
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-hearthWeather")>=0){
                yield return HearthWeather();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-ridgeWeather")>=0){
                yield return RidgeWeather();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-ridgeRear")>=0){
                yield return RidgeRear();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-eastWalk")>=0){
                yield return EastWalk();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-eastRear")>=0){
                yield return EastRear();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-eastWeather")>=0){
                yield return EastWeather();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-ridgeWalk")>=0){
                yield return RidgeWalk();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-hawthornWalk")>=0){
                yield return HawthornWalk();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-strollWalk")>=0){
                yield return StrollWalk();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-hearthWalk")>=0){
                yield return HearthWalk();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-junctionWalk")>=0){
                yield return JunctionWalk();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-junctionDrive")>=0){
                yield return JunctionDrive();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-whitneyWalk")>=0){
                yield return WhitneyWalk();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-whitneyDrive")>=0){
                yield return WhitneyDrive();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-strongWalk")>=0){
                yield return StrongWalk();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-strongDrive")>=0){
                yield return StrongDrive();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-rampWalk")>=0){
                yield return WildwoodRampWalk();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-rampDrive")>=0){
                yield return RampDrive();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-westWalk")>=0){
                yield return WildwoodWestWalk();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-wildWalk")>=0){
                yield return WildwoodWalk();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-wildDrive")>=0){
                yield return WildwoodDrive();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-groveFilm")>=0){
                yield return GroveFilm();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-castCheck")>=0){
                yield return CastCheck();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-gableTour")>=0){
                yield return GableTour();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-pineTour")>=0){
                yield return PineTour();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-chestnutTour")>=0){
                yield return ChestnutTour();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-asphaltTour")>=0){
                yield return AsphaltTour();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-signalTour")>=0){
                yield return SignalTour();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-finderTest")>=0){
                yield return FinderTest();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-cabinTour")>=0){
                yield return CabinViews();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-collegeTour")>=0){
                yield return CollegeViews();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-northTour")>=0){
                yield return NorthViews();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-fieldBus")>=0){
                yield return BusViews();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-fieldWalk")>=0){
                yield return FieldWalk();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-fieldTour")>=0){
                yield return FieldViews();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-greenTour")>=0){
                yield return GreenViews();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-millTour")>=0){
                yield return MillViews();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-bankTour")>=0){
                yield return BankTour();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-bankWalk")>=0){
                yield return WalkBanks();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-centerTour")>=0){
                yield return CenterViews();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-commonTour")>=0){
                yield return CommonViews();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-avenueTour")>=0){
                yield return AvenueViews();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-curbTour")>=0){
                yield return CurbViews();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-wildwoodTour")>=0){
                yield return WildwoodViews();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-hadleyTour")>=0){
                yield return HadleyViews();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-hadleyDrive")>=0){
                mute=true;
                var start=new Vector2(-3307f,3814.6f);
                Place(start,.95f);
                Place(start+WorldData.Direction(.95f+Mathf.PI*.5f)*data.RightLane(street.id,start),.95f);
                yield return Settle(60);yield return Shot("departure");
                yield return Settle(40);Navigate(9);GuidedRide();
                Require(cruise&&remaining>600,"Hadley drive");
                bool window=auditTarget==null;
                if(window)Debug.Log($"AMHERST window departure {lens.pixelWidth}x{lens.pixelHeight} HUD={page==0&&!cleanFrame}");
                Debug.Log($"AMHERST Hadley route {remaining:F0} m");
                double begin=Time.realtimeSinceStartupAsDouble;
                StartMetrics();
                while(cruise&&Time.realtimeSinceStartupAsDouble-begin<210){
                    yield return null;
                    if(window)Require(lens.pixelWidth==1920&&lens.pixelHeight==1080&&page==0&&!cleanFrame,"window or HUD changed");
                }
                EndMetrics("trip");Require(!cruise&&Near(9,1)&&speed==0,"mall drive arrival");
                yield return Settle(40);yield return Shot("arrival");
                Debug.Log("AMHERST Route 9 drive complete");
                if(window)Debug.Log($"AMHERST window ride passed {lens.pixelWidth}x{lens.pixelHeight} in {Time.realtimeSinceStartupAsDouble-begin:F1}s");
                Application.Quit();yield break;
            }
            bool bankApproach=Array.IndexOf(Environment.GetCommandLineArgs(),"-parkAtPond")>=0;
            bool beachDrive=Array.IndexOf(Environment.GetCommandLineArgs(),"-bankDrive")>=0;
            bool trackDrive=Array.IndexOf(Environment.GetCommandLineArgs(),"-trackDrive")>=0;
            bool middleDrive=Array.IndexOf(Environment.GetCommandLineArgs(),"-middleDrive")>=0;
            bool pineDrive=Array.IndexOf(Environment.GetCommandLineArgs(),"-pineDrive")>=0;
            bool stateDrive=Array.IndexOf(Environment.GetCommandLineArgs(),"-stateDrive")>=0;
            bool chestnutDrive=Array.IndexOf(Environment.GetCommandLineArgs(),"-chestnutDrive")>=0;
            bool highDrive=Array.IndexOf(Environment.GetCommandLineArgs(),"-highDrive")>=0;
            bool quadDrive=Array.IndexOf(Environment.GetCommandLineArgs(),"-quadDrive")>=0;
            bool springDrive=Array.IndexOf(Environment.GetCommandLineArgs(),"-springDrive")>=0;
            bool apronDrive=Array.IndexOf(Environment.GetCommandLineArgs(),"-apronDrive")>=0;
            bool crestDrive=Array.IndexOf(Environment.GetCommandLineArgs(),"-crestDrive")>=0;
            bool wildDrive=Array.IndexOf(Environment.GetCommandLineArgs(),"-wildwoodDrive")>=0;
            bool branchDrive=Array.IndexOf(Environment.GetCommandLineArgs(),"-branchDrive")>=0;
            bool booksDrive=Array.IndexOf(Environment.GetCommandLineArgs(),"-booksDrive")>=0;
            bool jonesDrive=Array.IndexOf(Environment.GetCommandLineArgs(),"-jonesDrive")>=0;
            bool hallDrive=booksDrive||jonesDrive||Array.IndexOf(Environment.GetCommandLineArgs(),"-hallDrive")>=0;
            bool waterfallDrive=Array.IndexOf(Environment.GetCommandLineArgs(),"-millDrive")>=0;
            bool campusDrive=Array.IndexOf(Environment.GetCommandLineArgs(),"-collegeDrive")>=0;
            bool mainDrive=Array.IndexOf(Environment.GetCommandLineArgs(),"-mainDrive")>=0;
            if(mainDrive||bankApproach||branchDrive||quadDrive||springDrive||apronDrive||crestDrive||pineDrive||stateDrive||middleDrive||chestnutDrive||beachDrive||trackDrive||highDrive||hallDrive||campusDrive||wildDrive||waterfallDrive||Array.IndexOf(Environment.GetCommandLineArgs(),"-windowRide")>=0){
                // Native window with the ordinary HUD, v-sync and chase camera.
                // No scene jumps, screenshot readbacks or lighting switches
                // while the route is being timed. Never read or write saves.
                Require(auditTarget==null&&QualitySettings.vSyncCount==(paceDisplay?driveSync:1),"use the native game window");
                mute=true;
                if(mainDrive){
                    PlaceOnLane(4878,-175,1575,-1,0);
                    pin=data.Pin(new Vector2(-398,1650),"South Pleasant Street");
                    pin.laneStop=true;
                }
                if(bankApproach)PlaceOnLane(2797,-306,-2795,1,-.5f);
                if(quadDrive)PlaceOnLane(600,-398,1722,0,1);
                if(springDrive)PlaceOnLane(962,44,1695,-1,-.01f);
                if(apronDrive){
                    PlaceOnLane(Aprons.Jeffrey,-507.9f,3259.7f,-1,.13f);
                    Tell("On Jeffrey Lane",1.5f);
                }
                if(crestDrive)PlaceOnLane(Winsor.Road,13960,12076,1,-1);
                if(pineDrive||stateDrive){
                    if(pineDrive)PlaceOnLane(2528,434,-2561,-1,0);
                    else PlaceOnLane(723,-798,-2286,1,-.14f);
                    pin=pineDrive?data.Pin(new Vector2(-1180,-2230),"Pine Street"):data.Pin(new Vector2(-385,-2820),"Mill Street");
                    pin.laneStop=true;
                }
                if(chestnutDrive){
                    // Same driving controller and public map pin API. Start before
                    // the split and traverse both ends of Chestnut at normal speed.
                    var startAt=new Vector2(-263.675f,646.3f);
                    var axis=new Vector2(-13.1f,28.8f).normalized;
                    Place(startAt+new Vector2(-axis.y,axis.x)*data.RightLane(2388,startAt),WorldData.Heading(axis));
                    pin=data.Pin(new Vector2(495,996),"High Street");
                    pin.laneStop=true;
                }
                yield return Settle(65);yield return Shot("departure");
                if(apronDrive||springDrive){
                    OpenMap();typing=true;foreach(char c in springDrive?SpringLot:JeffreyName)Listen(c);
                    Require(results.Count==1&&results[0].name==(springDrive?SpringLot:JeffreyName),"street lookup");
                    yield return Settle(8);yield return Shot("lookup");
                    FindStreet(results[0]);pin=previewPin;
                    Require(selection==PinId&&(springDrive?tripLength>395&&tripLength<432:tripLength>293&&tripLength<350),"street preview");
                    yield return Settle(8);yield return Shot("route");
                    page=0;
                }
                if(branchDrive){
                    FindBranch("8 Montague Rd");
                    yield return Settle(8);yield return Shot("route");page=0;
                }
                if(hallDrive){
                    string place=jonesDrive?JonesName:booksDrive?BooksName:"Town Hall";
                    OpenMap();typing=true;foreach(char c in place)Listen(c);
                    Require(results.Count>0&&results[0].name==(jonesDrive?JonesName:booksDrive?BooksName:HallName),"downtown search");
                    yield return Settle(8);yield return Shot("lookup");
                    FindStreet(results[0]);pin=previewPin;
                    Require(selection==PinId&&tripLength>2700&&tripLength<6000,"North Common preview");
                    yield return Settle(8);yield return Shot("route");
                    page=0;
                }
                if(beachDrive){
                    OpenMap();typing=true;foreach(char c in "north beach")Listen(c);
                    Require(results.Count>0&&results[0].name==BeachNorth,"North Beach search");
                    yield return Settle(8);yield return Shot("lookup");
                    FindStreet(results[0]);pin=previewPin;
                    Require(selection==PinId&&tripLength>2400&&tripLength<4300,"North Beach route");
                    yield return Settle(8);yield return Shot("route");page=0;
                }
                if(trackDrive){
                    OpenMap();typing=true;foreach(char c in "track")Listen(c);
                    Require(results.Count>0&&results[0].name==grounds[0].name,"running track search");
                    yield return Settle(8);yield return Shot("lookup");
                    FindStreet(results[0]);pin=previewPin;
                    Require(selection==PinId&&tripLength>4000&&tripLength<4600,"track route");
                    yield return Settle(8);yield return Shot("route");
                    page=0;
                }
                if(waterfallDrive){
                    OpenMap();typing=true;foreach(char c in "waterfall")Listen(c);
                    Require(results.Count>0&&results[0].name==Waterfall,"waterfall search");
                    yield return Settle(8);yield return Shot("lookup");
                    FindStreet(results[0]);pin=previewPin;
                    Require(selection==PinId&&tripLength>2500&&tripLength<2800,"bridge preview");
                    yield return Settle(8);yield return Shot("route");
                    page=0;
                }
                yield return Settle(50);
                int width=lens.pixelWidth,height=lens.pixelHeight;
                Debug.Log($"AMHERST window departure {width}x{height} HUD={page==0&&!cleanFrame} focused={Application.isFocused}");
                int goal=mainDrive?PinId:quadDrive?7:springDrive||apronDrive?PinId:crestDrive?15:(pineDrive||stateDrive||chestnutDrive||trackDrive||beachDrive)?PinId:middleDrive?3:highDrive?4:campusDrive?8:(hallDrive||branchDrive||waterfallDrive)?PinId:wildDrive?2:1;Navigate(goal);GuidedRide();
                Debug.Log($"AMHERST driving to {Destination(goal).name}, {remaining:F0}m");
                Require(cruise&&(mainDrive?remaining>250&&remaining<310:bankApproach?remaining>122&&remaining<154:quadDrive?remaining>450&&remaining<850:springDrive?remaining>395&&remaining<432:apronDrive?remaining>292&&remaining<350:crestDrive?remaining>640&&remaining<810:pineDrive?remaining>1590&&remaining<1720:stateDrive?remaining>750&&remaining<856:chestnutDrive?remaining>949&&remaining<1010:remaining>1500),"no guided trip to destination");
                var begin=Time.realtimeSinceStartupAsDouble;
                var expectedEnd=route[route.Count-1];
                if(pineDrive||stateDrive){
                    Require(route.Exists(p=>Vector2.Distance(p,new Vector2(-720,-2297))<11),"State Street junction");
                    if(pineDrive)Require(route.Exists(p=>Vector2.Distance(p,new Vector2(150,-2547))<11),"Pine Street junction");
                    else Require(route.Exists(p=>Vector2.Distance(p,new Vector2(-330,-2765))<13),"Sand Hill junction");
                }
                if(chestnutDrive)Require(route.Exists(p=>Vector2.Distance(p,new Vector2(-115.443f,714.822f))<5)&&
                    route.Exists(p=>Vector2.Distance(p,new Vector2(337,775.5f))<12),"route must cover Cottage and school approaches");
                bool pocket=false;
                StartMetrics();
                while(cruise&&Time.realtimeSinceStartupAsDouble-begin<(mainDrive?95:middleDrive||trackDrive||highDrive||hallDrive||branchDrive||campusDrive?580:360)){
                    yield return null;
                    if(mainDrive&&player.x< -368&&player.x> -375){
                        Require(player.y>1591&&player.y<1592.6f,"missed westbound left pocket");
                        pocket=true;
                    }
                    Require(lens.pixelWidth==width&&lens.pixelHeight==height&&page==0&&!cleanFrame,"window or HUD changed");
                }
                EndMetrics("trip");
                if(mainDrive)Require(pocket&&street.id==600&&Vector2.Distance(expectedEnd,player)<.1f&&!town.Blocked(player,.95f),"Main Street to South Pleasant");
                Require(!cruise&&Near(goal,mainDrive||springDrive||apronDrive||pineDrive||stateDrive||booksDrive||jonesDrive||branchDrive||chestnutDrive?2.1f:1f)&&speed==0,"windowed arrival");
                if(quadDrive)Require(street.id==2191&&!town.Blocked(player,1.1f)&&Vector2.Distance(expectedEnd,player)<.08f,"Quad arrival on the chapel side");
                if(springDrive)Require(street.id==962&&!town.Blocked(player,1f)&&WorldData.Direction(heading).x<-.92f,"Spring arrival");
                if(apronDrive)Require(!town.Blocked(player,.95f)&&street.id==Aprons.Jeffrey&&WorldData.Direction(heading).x<-.85f,"Jeffrey arrival");
                if(branchDrive)Require(!town.Blocked(player,.95f)&&street.name==libraries[0].street&&
                    Vector2.Distance(player,expectedEnd)<.09f,"library arrival on Montague Road");
                if(crestDrive)Require(!town.Blocked(player,.95f)&&street.name=="Winsor Dam Road","Winsor turnaround");
                if(pineDrive||stateDrive)Require(Vector2.Distance(expectedEnd,player)<.08f&&street.name==(pineDrive?"Pine Street":"Mill Street"),"pond approach lane");
                if(chestnutDrive)Require(Vector2.Distance(expectedEnd,player)<.08f&&street.name=="High Street","High Street travel lane");
                if(booksDrive){
                    var right=WorldData.Direction(heading+Mathf.PI*.5f);
                    float offset=Vector2.Dot(right,player-pin.position);
                    float laneWidth=Vector2.Dot(right,data.LanePoint(street.id,pin.position,WorldData.Direction(heading))-pin.position);
                    Debug.Log($"AMHERST Main Street arrival {player} lane {offset:F3}m right, target {laneWidth:F3}m");
                    Require(street.name=="Main Street"&&!town.Blocked(player,.95f)&&
                        WorldData.Direction(heading).x>.96f&&laneWidth>1&&Mathf.Abs(offset-laneWidth)<.07f,
                        "bookstore and eastbound travel lane");
                }
                else if(jonesDrive)Require(street.name=="Amity Street"&&!town.Blocked(player,.95f)&&
                    WorldData.Direction(heading).x<-.94f,"Jones Library westbound approach");
                else if(hallDrive)Require(street.name=="Boltwood Avenue"&&!town.Blocked(player,.95f)&&
                    WorldData.Direction(heading).y>.9f,"Town Hall destination and southbound approach");
                if(beachDrive)Require(!town.Blocked(player,.95f)&&Vector2.Distance(player,waterside[0].lane)<1,"North Beach arrival");
                if(trackDrive)Require(street.name=="Regional High School Drive"&&!town.Blocked(player,.95f),"track approach");
                if(waterfallDrive)Require(street.name=="Mill Street"&&!town.Blocked(player,.95f),"Mill Street destination");
                yield return Settle(waterfallDrive?90:40);yield return Shot("arrival");
                Debug.Log($"AMHERST window ride passed {width}x{height} in {Time.realtimeSinceStartupAsDouble-begin:F1}s");
                Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-neighborhoodTour")>=0){
                yield return NeighborhoodViews();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-schoolTour")>=0){
                clearDay=true;LightingPreset();yield return SchoolViews();Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-stateDrive")>=0){
                Place(new Vector2(-287.6f,-2806.91f),1.024f);
                yield return Settle(65);
                Navigate(1);GuidedRide();
                Require(cruise&&remaining>95&&remaining<145,"State Street route");
                var begin=Time.realtimeSinceStartupAsDouble;
                StartMetrics();
                while(cruise&&Time.realtimeSinceStartupAsDouble-begin<40)yield return null;
                EndMetrics("approach");
                Require(!cruise&&Near(1,1)&&speed==0,"State Street stop");
                heading=0;Pose(1);yield return Settle(32);yield return Shot("state-street");
                Debug.Log("AMHERST State Street approach passed");
                if(Array.IndexOf(Environment.GetCommandLineArgs(),"-shoreTour")<0){
                    Application.Quit();yield break;
                }
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-shoreTour")>=0){
                Jump(1);ToggleCar();
                player=new Vector2(-178.8f,-2920.8f);heading=0;Pose(1);
                yield return Settle(55);yield return Shot("beach");
                onFootView=true;heading=-.72f;Pose(1);
                yield return Settle(30);yield return Shot("water");
                clearDay=true;LightingPreset();yield return Settle(40);yield return Shot("noon");
                ChangeWeather(2);while(rain<1)yield return null;
                yield return Settle(30);yield return Shot("rain");
                Debug.Log("AMHERST shore views complete");Application.Quit();yield break;
            }
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-artTour")>=0){
                yield return WeatherViews();
                if(Array.IndexOf(Environment.GetCommandLineArgs(),"-driveCampuses")>=0)yield return SchoolDrive();
                Application.Quit();yield break;
            }
            yield return Settle(55);
            toastUntil=0;
            yield return Shot("cherry");
            yield return Sample("cherry",100);
            gaze=Angle(heading,WorldData.Heading(new Vector2(662,-1016)-player));pitch=.59f;Pose(1);
            yield return Settle(28);yield return Shot("home");
            gaze=pitch=0;Pose(1);yield return Settle();
            Vector2 Local(float u,float v){
                return new Vector2(662,-1016)+u*new Vector2(Mathf.Cos(-2.851f),Mathf.Sin(-2.851f))+v*new Vector2(-Mathf.Sin(-2.851f),Mathf.Cos(-2.851f));
            }
            CheckHomeDrive();
            Debug.Log("AMHERST checked full garage throat, new end rail, rear steps and deck");
            var initial=player;float initialHeading=heading;
            ToggleCar();player=Local(2.7f,9.5f);heading=Mathf.PI+.29059f;
            for(int i=0;i<13;i++)Walk(.1f,1,0);
            Require(FrontDeck(player)>.3f,"front steps");
            heading=.29059f;Pose(1);yield return Settle();yield return Shot("porch");
            Place(initial,initialHeading);Navigate(1);
            OpenMap();yield return null;if(auditTarget==null)yield return Shot("atlas");page=0;
            var startPoint=player;
            float startHeading=heading;
            for(int i=0;i<40;i++)Drive(.05f,1,i<22?0:.43f);
            int contacts=0;
            foreach(var wheel in tires)if(wheel.isGrounded)contacts++;
            float achieved=speed,angleNose=Angle(startHeading,heading)*Mathf.Rad2Deg;
            Debug.Log($"AMHERST wheel test {contacts} tires touching, {achieved:F2}m/s after 2s, heading change {angleNose:F2} deg, travel={Vector2.Distance(startPoint,player):F2}m");
            Require(motoring&&contacts>=3&&achieved>4&&angleNose>3,"wheel contact and steering");
            var before=player;
            for(int i=0;i<80&&speed>.5f;i++)Drive(.05f,-1,0);
            float stopping=Vector2.Distance(before,player);
            Debug.Log($"AMHERST stop {stopping:F2}m, {speed:F2}m/s");
            Require(Mathf.Abs(speed)<1&&stopping>1,"brake");
            for(int i=0;i<25;i++)Drive(.05f,-1,0);
            Require(speed<-.5f,"reverse");
            Place(startPoint,startHeading);Navigate(1);
            GuidedRide();Require(cruise,"guided ride");
            StartMetrics();yield return Sample("driving",210);EndMetrics("start");
            // A synchronous PNG at the start of the timing loop contaminated
            // the first frame of trip.csv. Keep it for the shorter scene tour.
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-realtimeRide")<0)yield return Shot("drive");
            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-realtimeRide")<0){
                // Advance in meter-scale increments for the rest of the tour.
                for(int frame=0;cruise&&frame<1400;frame++){
                    speed=14;Advance(.34f);yield return null;
                }
            }else {
                var frames=new List<float>();
                StartMetrics();double start=Time.realtimeSinceStartupAsDouble;
                while(cruise&&Time.realtimeSinceStartupAsDouble-start<360){
                    yield return null;
                    frames.Add(Time.unscaledDeltaTime*1000);
                }
                double duration=Time.realtimeSinceStartupAsDouble-start;
                EndMetrics("trip");Require(frames.Count>0,"guided route still active");
                frames.Sort();
                Debug.Log($"AMHERST remaining ride {duration:F1}s frames={frames.Count} avg={frames.Count/duration:F1}fps p95={frames[(int)(frames.Count*.95f)]:F1}ms max={frames[frames.Count-1]:F1}ms");
            }
            Require(Near(1,1)&&speed==0,$"South Beach arrival, guided={cruise} remaining={remaining:F1}m segment={next}/{route.Count} speed={speed:F1}");
            yield return Settle();
            heading=0;Pose(1);yield return Settle();yield return Shot("state-street");
            ToggleCar();Require(walking,"car exit");
            // Walk the mapped bend from State Street. Use the same input step
            // and collision checks as free play, including on the way back.
            IEnumerator To(Vector2 p){
                for(int j=0;j<150&&(p-player).sqrMagnitude>.16f;j++){
                    heading=WorldData.Heading(p-player);
                    Walk(.1f,1,0);yield return null;
                }
                Require((p-player).sqrMagnitude<.17f,"beach path "+p+" reached "+player);
            }
            var startWalk=player;
            var trail=new[]{new Vector2(-177,-2844),new Vector2(-169,-2847),new Vector2(-167.8f,-2852),
                new Vector2(-167.7f,-2859.8f),new Vector2(-171.1f,-2869.8f),new Vector2(-179.7f,-2882.9f),
                new Vector2(-173.7f,-2890),new Vector2(-175,-2904),new Vector2(-179,-2911.6f)};
            foreach(var wp in trail)yield return To(wp);
            heading=0;
            Require(AtBeach,"walk to beach");
            for(int i=0;i<34;i++){Walk(.1f,1,0);yield return null;}
            yield return Settle();yield return Shot("beach");
            onFootView=true;heading=-.72f;Pose(1);
            yield return Settle();yield return Shot("water");
            yield return StartCoroutine(Postcard());
            onFootView=false;heading=0;Pose(1);
            Require(chapter==1&&target==2&&(photos&2)!=0,"first mission");
            StartMetrics();yield return Sample("shore",100);EndMetrics("beach");
            page=2;yield return null;if(auditTarget==null)yield return Shot("journal");page=0;
            for(int i=trail.Length-1;i>=0;i--)yield return To(trail[i]);
            yield return To(startWalk);
            ToggleCar();Require(!walking,"car re-entry");
            for(int i=2;i<=4;i++){
                Jump(i);yield return Settle();yield return Shot("school-"+i);
            }
            Require(chapter==4,"school tour");
            clearDay=true;LightingPreset();
            var node=data.controls.Get(WorldData.Cell(new Vector2(-54,-944)));
            var bar=node.bars.Find(b=>b.source==66764005&&b.forward.y<-.9f);
            Require(bar!=null,"Eastman Lane lights");
            float greenClock=Mathf.Repeat(3-bar.group*4.71f+bar.phase*19,38);
            Require(bar.Aspect(greenClock+12)==1&&bar.Aspect(greenClock+15.5f)==0,"amber and clearance phase");
            Require(data.controls.Speed(bar.road,bar.point,bar.forward)==40,"East Pleasant speed");
            var stopTest=new Streets.Driver();
            Require(stopTest.Limit(data.controls,bar.point-bar.forward*3,bar.forward,0,greenClock+22,.02f)==0,"stop at red");
            Require(stopTest.Limit(data.controls,bar.point-bar.forward*3,bar.forward,0,greenClock,.02f)>10,"release at green");
            Place(new Vector2(-54.1f,-943.9f),0);
            var through=new Neighbor{road=data.roads[bar.road],position=new Vector2(-54.1f,-943.9f)};
            Require(ContinueRoad(through,bar.forward)&&through.road.name=="East Pleasant Street","traffic continues through split way");
            var south=new Vector2(-49.58f,-909.92f);
            var rightLane=data.LanePoint(bar.road,bar.point,bar.forward);
            Place(south,WorldData.Heading(rightLane-south));yield return Settle();
            town.TickRoads(Mathf.Repeat(greenClock+22-town.RoadTime,38));
            yield return Settle();yield return Shot("eastman-red");
            // Exercise the moving driver at the actual control in addition to
            // checking the standalone red and green cases above.
            route=new List<Vector2>{rightLane,rightLane+bar.forward*30};
            next=0;cruise=true;speed=8;remaining=48;guide.Reset();
            for(int i=0;i<105;i++)Drive(.05f,0,0);
            float gap=Vector2.Dot(bar.point-player,bar.forward);
            Require(gap>2.5f&&gap<4&&speed<.3f,"brake before Eastman line");
            Pose(1);yield return Settle();yield return Shot("stop-line");
            town.TickRoads(Mathf.Repeat(greenClock-town.RoadTime,38));
            for(int i=0;i<40;i++)Drive(.05f,0,0);
            Require(Vector2.Dot(player-bar.point,bar.forward)>1,"depart when green");
            Debug.Log($"AMHERST moving signal test, car center stopped {gap:F2}m before line, then crossed on green.");
            Place(south,WorldData.Heading(rightLane-south));
            yield return Settle();yield return Shot("eastman-green");
            Place(new Vector2(-60.1f,-1061),-.003f);
            yield return Settle();yield return Shot("east-pleasant");
            Place(new Vector2(35.6f,-1626.22f),-1.38f);yield return Settle();yield return Shot("cherry-exit");
            ChestnutView();yield return Settle();yield return Shot("chestnut");
            var chestnut=new Streets.Driver();
            var gate=data.controls.Get(WorldData.Cell(new Vector2(354,778))).bars.Find(b=>b.allWay&&b.forward.x<-.94f);
            Require(gate!=null,"Chestnut stop plate");
            float stopSpeed=0;
            for(int step=0;step<34;step++){
                stopSpeed=chestnut.Limit(data.controls,gate.point-gate.forward*3,gate.forward,0,0,.05f);
                if(step<27)Require(stopSpeed==0,"wait at all way stop");
            }
            Require(stopSpeed>10,"depart after stop");
            Debug.Log("AMHERST verified speed zones, stop dwell, amber, clearance and through traffic");
            Place(new Vector2(-401.25f,1419f),-.015f);yield return Settle();yield return Shot("downtown-road");
            Place(new Vector2(-2721.2f,3430.95f),.986f);yield return Settle();yield return Shot("russell");
            Place(new Vector2(-417.96f,1169.6f),3.053f);yield return Settle();yield return Shot("hallock");
            Place(new Vector2(-162.5f,225),.09f);yield return Settle();yield return Shot("strong");
            Debug.Log("AMHERST verified Eastman approach, red hold and green release");
            foreach(int id in new int[]{5,9,10,11,12,13,14,15,0,6,7,8}){
                Jump(id);yield return Settle(18);
                if(id==5||id==10||id==15||id==0)yield return Shot("day-"+id);
            }
            Require(chapter==tour.Length&&Count(visited)==16,"journal progress");
            Debug.Log("AMHERST passed driving, 16 stops, pond walk, postcard, return to car and all chapters");
            Application.Quit();
        }
    }
}
