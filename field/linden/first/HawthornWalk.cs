using System.Collections;
using System.IO;
using UnityEngine;
using UnityEngine.InputSystem;

namespace Amherst {
    public sealed partial class Homecoming {
        // Replay two round trips through normal Update. Only the first
        // point of each run is placed. Reverse steps undo each heading
        // change one tick later, retracing the same surveyed centerline.
        IEnumerator HawthornWalk(){
            Require(testing&&Keys==null&&auditTarget!=null&&lens.targetTexture==auditTarget&&
                lens.pixelWidth==1920&&lens.pixelHeight==1080&&page==0&&!cleanFrame&&!testThrottle&&
                castHeld.Count==0&&castTaps.Count==0,"Hawthorn isolated 1080p");
            int Turn(int n)=>n switch {
                27 or 35 or 42 or 50 or 58 or 66=>1,
                76 or 80 or 82 or 84 or 85 or 87 or 89 or 91 or 92 or 94 or 96 or 100=>-1,
                _=>0
            };
            float Shoe(BodySide side){
                float At(Vector3 p,float d)=>lens.WorldToViewportPoint(p-d*Vector3.up).y;
                return Mathf.Min(At(side.ankle.position,side.heelHeight),At(side.toe.position,side.toeHeight));
            }
            float saved=Time.captureDeltaTime,peak=0,minArm=4,minShoe=1,maxHead=0,low=1,high=-1;
            int shots=0,frames=0,framing=0,contact=0,soleShots=0;
            var end=new WaitForEndOfFrame();
            using var csv=new StreamWriter(Path.Combine(TestFolder,"hawthorn-walk.csv"));
            csv.WriteLine("route,tick,station,key,east,south,grade,lift,feet,advance,stepY,eyeEast,eyeSouth,eyeY,arm,shoe,head,heelToeL,heelToeR,heading,yaw,shot");
            try{
                Time.captureFramerate=30;mute=true;clearDay=true;ChangeWeather(0);Navigate(-1);
                foreach(bool rear in new[]{false,true}){
                    string name=rear?"rear":"front";
                    int count=rear?56:110;
                    var start=rear?new Vector2(731.408105f,-1131.362481f):new Vector2(717.547396f,-1115.242891f);
                    var door=rear?new Vector2(733.763349f,-1129.436177f):new Vector2(722.830214f,-1117.663066f);
                    Place(start,rear?2.25634416f:1.07206225f);
                    parked=data.stops[4].position;walking=true;Pose(1);
                    yield return Settle(32);yield return end;
                    if(!rear){
                        var post=new Vector2(720.737028f,-1113.825064f);
                        for(int j=0;j<4;j++){
                            float a=.67206225f+j*Mathf.PI*.5f;
                            var d=new Vector2(Mathf.Cos(a),Mathf.Sin(a));
                            Require(town.Blocked(post+d*.27f,.24f)&&!town.Blocked(post+d*.49f,.24f),
                                "Hawthorn post 4700 "+j);
                        }
                    }
                    var last=player;
                    float prior=walker.position.y;
                    int up=0,down=0;
                    for(int i=0;i<=2*count;i++){
                        bool back=i>count;
                        int n=back?2*count-i:i;
                        int turn=rear?0:back?-Turn(n+2):Turn(n);
                        string key=i==0?"-":(back?"S":"W")+(turn>0?"E":turn<0?"Q":"");
                        if(i!=0){
                            castHeld.Add(back?Key.S:Key.W);
                            if(turn!=0)castHeld.Add(turn>0?Key.E:Key.Q);
                            yield return end;castHeld.Clear();
                        }
                        float g=data.Height(player),lift=town.WalkLift(player),y=g+lift;
                        float moved=Vector2.Distance(last,player),dy=walker.position.y-prior;
                        var eye=lens.transform.position;
                        var cam=new Vector2(eye.x,-eye.z);
                        float arm=Vector2.Distance(cam,player);
                        float shoe=Mathf.Min(Shoe(activePerson.left),Shoe(activePerson.right));
                        float head=lens.WorldToViewportPoint(walker.position+1.92f*Vector3.up).y;
                        float left=TravelerSole(true),right=TravelerSole(false),support=Mathf.Min(left,right);
                        if(support<-.025f||support>.10f)contact++;
                        if(arm<1.5f||arm>3.122f||shoe<=.005f||head<.30f||head>=.995f)framing++;
                        minArm=Mathf.Min(minArm,arm);minShoe=Mathf.Min(minShoe,shoe);
                        maxHead=Mathf.Max(maxHead,head);peak=Mathf.Max(peak,Mathf.Abs(dy));
                        low=Mathf.Min(low,support);high=Mathf.Max(high,support);
                        string shot=(rear?i is 0 or 14 or 31 or 43 or 56 or 78 or 99 or 112:
                            i is 0 or 14 or 50 or 79 or 102 or 110 or 118 or 161 or 220)?name+"-"+i.ToString("D3"):"";
                        csv.WriteLine(System.FormattableString.Invariant($"{name},{i},{n},{key},{(double)player.x:F6},{(double)player.y:F6},{g:F6},{lift:F6},{y:F6},{moved:F6},{dy:F6},{(double)eye.x:F6},{-(double)eye.z:F6},{eye.y:F6},{arm:F5},{shoe:F5},{head:F5},{left:F5},{right:F5},{heading:F6},{yaw:F6},{shot}"));
                        // Additional sole evidence from the original contact warnings.
                        // Keep the original 17 captures and trace labels unchanged.
                        bool probe=rear&&(i is 10 or 20 or 36 or 37 or 85 or 93);
                        if(shot.Length!=0||probe){
                            string view=probe?"sole-"+i.ToString("D3"):shot;
                            var image=CaptureView();
                            Require(image&&image.width==1920&&image.height==1080,"Hawthorn capture "+view);
                            File.WriteAllBytes(Path.Combine(TestFolder,"hawthorn-"+view+".png"),image.EncodeToPNG());
                            Destroy(image);if(probe)soleShots++;else shots++;csv.Flush();
                        }
                        Require(walking&&page==0&&!inspecting&&!onFootView&&floor==null&&walker.gameObject.activeInHierarchy&&
                            !town.InBuilding(player)&&!town.Blocked(player,.24f)&&!town.InBuilding(cam)&&
                            !InParkedCar(player)&&!InParkedCar(cam)&&Mathf.Abs(lens.fieldOfView-58)<.01f,
                            $"Hawthorn collision {name} {i} at {player:F5}, eye {cam:F5}");
                        Require(Mathf.Abs(moved-(i==0?0:FootSpeed(false)/30))<.00035f&&
                            Mathf.Abs(dy)<.084f&&Mathf.Abs(walker.position.y-y-.009f)<.002f,
                            $"Hawthorn step {name} {i} at {player:F5} moved={moved:F5} change={dy:F5}");
                        if(rear){
                            // Nine individual tread centers, then the upper landing.
                            int k=n switch {14=>0,18=>1,22=>2,26=>3,31=>4,35=>5,39=>6,43=>7,47=>8,55=>9,_=>-1};
                            if(k>=0){
                                Require(Mathf.Abs(y-(-21.304f+.186f*k))<.002f,$"7741 tread {k} {i} y={y:F5}");
                                if(back)down|=1<<k;else up|=1<<k;
                            }
                            if(n<=10)Require(lift<.002f,"7741 toe "+i);
                        }else if(n<=12||n>=15&&n<=102){
                            Require(Mathf.Abs(lift-(n<=12?.026f:.036f))<.0015f,$"Hawthorn path {i} lift={lift:F5}");
                        }else if(n>=106)Require(Mathf.Abs(y+19.57f)<.002f,"Hawthorn stoop "+i);
                        else Require(lift>.024f,"Hawthorn join "+i);
                        if(n==count)Require(Vector2.Distance(player,door)<.015f&&Mathf.Abs(y+(rear?19.63f:19.57f))<.002f,
                            $"Hawthorn door {name} {player:F6} y={y:F5}");
                        last=player;prior=walker.position.y;frames++;
                    }
                    Require(Vector2.Distance(player,start)<.01f&&(!rear||up==1023&&down==1023),"Hawthorn return "+name);
                }
                csv.Flush();
                string result=$"samples={frames} shots={shots} peakStep={peak:F5} arm={minArm:F4} shoe={minShoe:F4} head={maxHead:F4} support=[{low:F4},{high:F4}] framing={framing} contactFlags={contact}";
                Debug.Log("AMHERST Hawthorn walk measurements "+result);
                Require(frames==334&&shots==17&&framing==0,"Hawthorn framing "+result);
                Require(soleShots==6,"Hawthorn supplemental sole captures "+soleShots);
                Debug.Log("AMHERST Hawthorn walk passed "+result+" soleShots="+soleShots);
            }finally{castHeld.Clear();castTaps.Clear();Time.captureDeltaTime=saved;}
        }
    }
}
