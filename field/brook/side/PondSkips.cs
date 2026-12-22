using System.Collections;
using UnityEngine;
using UnityEngine.InputSystem;

namespace Amherst {
    public sealed partial class Homecoming {
        // Optional beach game. The two records never consume a chapter, route,
        // postcard or map flag. Test players never read or write this slot.
        const string SkipKey="amherst.puffers.skips.v1";
        const float PondY=-28.96f; // Neighborhood's Puffer's Pond surface
        enum SkipPhase { Idle, Aim, Flight, Result }
        struct SkipRound {
            public SkipPhase phase;
            public float time;
            public int count;
            public float Mark=>Mathf.PingPong(time*.94f,1);
            public static int Score(float mark){
                float miss=Mathf.Abs(mark-.67f);
                return miss<=.031f?7:miss<=.067f?6:miss<=.11f?5:miss<=.16f?4:
                       miss<=.22f?3:miss<=.31f?2:miss<=.42f?1:0;
            }
            public void TapStone(){
                if(phase==SkipPhase.Flight)return;
                if(phase==SkipPhase.Aim){count=Score(Mark);phase=SkipPhase.Flight;}
                else {count=0;phase=SkipPhase.Aim;}
                time=0;
            }
            public static float Hit(int i)=>.60f+2.8f*(1-Mathf.Pow(.84f,i));
            public bool Tick(float dt){
                time+=dt;
                if(phase==SkipPhase.Flight&&time>=Hit(count)+.45f){
                    phase=SkipPhase.Result;time=0;return true;
                }
                if(phase==SkipPhase.Aim&&time>10||phase==SkipPhase.Result&&time>6)this=default;
                return false;
            }
        }
        SkipRound stone;
        int shoreSide,skipRecords=-1;
        bool newSkipBest;
        Vector2 throwFrom,stoneDir;
        // Shared with the traveler pose. A release is recorded once from the
        // visible fingers. First person has no rendered skeleton.
        const float StoneRelease=.12f;
        bool PondAiming=>stone.phase==SkipPhase.Aim;
        float PondAimTime=>PondAiming?stone.time:-1f;
        float PondThrowTime=>stone.phase==SkipPhase.Flight?stone.time:-1f;
        Vector2 PondThrowDirection=>stoneDir;
        bool handLaunched;
        float castHeight,firstTouch,releaseTime;
        Vector2 releaseFrom;
        Vector3 wristAtRelease;
        Vector3 StoneGrip(){
            var finger=activePerson.right.digits;
            return (finger[1,2].position+finger[2,2].position)*.5f;
        }
        void CapturePondRelease(Vector3 hand){
            // A later camera switch must not relocate a stone in flight.
            if(handLaunched||PondThrowTime<StoneRelease||PondThrowTime-Mathf.Min(.066f,Time.deltaTime)>=StoneRelease||onFootView)return;
            wristAtRelease=hand;
            var grip=StoneGrip();
            releaseFrom=new Vector2(grip.x,-grip.z);
            castHeight=grip.y;
            releaseTime=PondThrowTime;
            handLaunched=true;
        }
        bool BothBeaches=>RecordAt(skipRecords,0)>=5&&RecordAt(skipRecords,1)>=5;
        static int RecordAt(int records,int shore)=>(records>>(shore*4))&7;
        static int KeepRecord(int records,int shore,int score){
            int shift=shore*4;
            return (records&~(7<<shift))|(Mathf.Max(RecordAt(records,shore),score)<<shift);
        }
        void ReadSkips(){
            if(skipRecords<0)skipRecords=testing?0:PlayerPrefs.GetInt(SkipKey,0)&0x77;
        }
        int SkipBeach(){
            if(!walking||inspecting||player.x< -400||player.x> -140||player.y< -3040||player.y> -2878)return 0;
            if(!town.OnSand(player))return 0;
            return player.x< -300?2:1;
        }
        static float SkipRange(int i)=>17.5f*(1-Mathf.Pow(.78f,i));
        // Pick a clear line across the actual pond polygon, including every
        // possible impact. The control mesh at these beaches uses Streets.
        bool FindSkipLine(Vector2 origin,int beach,out Vector2 direction,out int distance){
            var axis=beach==2?Vector2.right:new Vector2(-.43f,-.903f).normalized;
            for(int n=0;n<7;n++){
                var dir=WorldData.Direction(WorldData.Heading(axis)+((n+1)/2)*(n%2==0?1:-1)*.24f);
                for(int d=5;d<=9;d++){
                    if(!data.controls.Pond(origin+dir*d)||data.controls.WaterDepth(origin+dir*d)<1.1f)continue;
                    bool wet=true;
                    for(int i=1;i<=7;i++)if(!data.controls.Pond(origin+dir*(d+SkipRange(i)))){wet=false;break;}
                    if(!wet)continue;
                    direction=dir;distance=d;return true;
                }
            }
            direction=default;distance=0;return false;
        }
        bool LineUpStone(int beach){
            if(!FindSkipLine(player,beach,out var dir,out int d))return false;
            stoneDir=dir;firstTouch=d;throwFrom=player;
            releaseFrom=player+new Vector2(-dir.y,dir.x)*.36f+dir*.33f;
            castHeight=data.Height(player)+town.WalkLift(player)+1.21f;
            handLaunched=false;releaseTime=StoneRelease;
            heading=WorldData.Heading(dir);pitch=onFootView?-.52f:.12f;
            return true;
        }
        void TickPondSkips(){
            bool inThrow=PondAiming||PondThrowTime>=0;
            AdvancePondSkips();
            // Give the right hand and splashes a clear line beside the player.
            // Normal camera smoothing also eases the return to walking.
            if(PondAiming||PondThrowTime>=0)gaze=onFootView?0:-.26f;
            else if(inThrow&&walking)gaze=0;
            if(PondAiming&&pace<.01f)
                bodyAngle+=Angle(bodyAngle,WorldData.Heading(stoneDir))*Mathf.Clamp01(Time.deltaTime*18);
        }
        void AdvancePondSkips(){
            int beach=SkipBeach();
            if(beach!=shoreSide){stone=default;shoreSide=beach;}
            if(beach==0)return;
            ReadSkips();
            if(stone.phase==SkipPhase.Aim&&((player-throwFrom).sqrMagnitude>.16f||
               Vector2.Dot(WorldData.Direction(heading),stoneDir)<.78f))stone=default;
            if(stone.phase!=SkipPhase.Idle&&stone.Tick(Mathf.Min(.066f,Time.deltaTime))){
                int old=skipRecords;
                skipRecords=KeepRecord(old,beach-1,stone.count);
                newSkipBest=old!=skipRecords;
                if(newSkipBest&&!testing){PlayerPrefs.SetInt(SkipKey,skipRecords);PlayerPrefs.Save();}
            }
            if(!Tap(Key.U)||stone.phase==SkipPhase.Flight)return;
            if(stone.phase!=SkipPhase.Aim&&!LineUpStone(beach)){
                Tell("Walk closer to the water, then press U");return;
            }
            stone.TapStone();
        }
        void DrawSkipJournal(float left,float top){
            ReadSkips();
            string goal=BothBeaches?"Both beaches done":RecordAt(skipRecords,0)>=5?"Skip 5 at North Beach":
                RecordAt(skipRecords,1)>=5?"Skip 5 at South Beach":"Skip 5 at both beaches";
            Center("PUFFER’S POND     /     U on the sand     /     "+goal+"       South "+RecordAt(skipRecords,0)+"       North "+RecordAt(skipRecords,1),
                left+40,top+496,646,25,14,Mint,bold);
        }
        Vector2 SkipPixel(Vector2 pos,float y){
            var screen=lens.WorldToViewportPoint(new Vector3(pos.x,y,-pos.y));
            return screen.z<=0?new Vector2(-100,-100):new Vector2(screen.x*W,(1-screen.y)*H);
        }
        // Project the trajectory through the active game camera. The little
        // splash marks are HUD effects. They never change the water material.
        int DrawStoneFlight(){
            float t=stone.time;
            if(t<releaseTime)return 0;
            int contacts=0;
            var across=new Vector2(-stoneDir.y,stoneDir.x);
            for(int i=0;i<=stone.count;i++){
                float age=t-SkipRound.Hit(i);
                if(age<0){
                    float start=i==0?releaseTime:SkipRound.Hit(i-1),span=SkipRound.Hit(i)-start;
                    float u=(t-start)/span;
                    var from=i==0?releaseFrom:throwFrom+stoneDir*(firstTouch+SkipRange(i-1));
                    float h=Mathf.Lerp(i==0?castHeight:PondY,PondY,u)+4.905f*span*span*u*(1-u);
                    var pos=Vector2.Lerp(from,throwFrom+stoneDir*(firstTouch+SkipRange(i)),u);
                    var at=SkipPixel(pos,h);
                    Circle(at,4,Ink,dot);Circle(at,2.6f,Gold,dot);
                    break;
                }
                if(i<stone.count)contacts++;
                if(age>.86f)continue;
                var origin=throwFrom+stoneDir*(firstTouch+SkipRange(i));
                var c=Milk;c.a=.89f*(1-age/.86f);
                for(int k=0;k<26;k++){
                    float a=k*(2*Mathf.PI/26);
                    var p=origin+(across*Mathf.Cos(a)+stoneDir*Mathf.Sin(a))*(.07f+.63f*age);
                    Circle(SkipPixel(p,PondY+.014f),1.48f,c,dot);
                }
                if(age<.32f)for(int j=-2;j<=2;j++){
                    var d=origin+across*(j*.33f*age);
                    float h=age*(1.92f-.19f*Mathf.Abs(j)-4.905f*age);
                    if(h>0)Circle(SkipPixel(d,PondY+h),1.7f,c,dot);
                }
            }
            return contacts;
        }
        void DrawPondSkips(){
            if(shoreSide==0||!walking||inspecting||Event.current.type!=EventType.Repaint)return;
            int best=RecordAt(skipRecords,shoreSide-1);
            float x=(W-364)*.5f,y=H-135;
            string side=shoreSide==1?"SOUTH BEACH":"NORTH BEACH";
            bool aim=stone.phase==SkipPhase.Aim;
            Fill(x,y,364,aim?84:64,Ink);Fill(x,y,3,aim?84:64,Gold);
            Text(side+"   /   SKIPPING STONES",x+15,y+4,256,25,14,Mint,bold);
            Right("BEST    "+best,x+263,y+4,85,25,14,Gold,bold);
            string caption;
            if(aim){
                caption="Press U when the marker hits green";
                Fill(x+16,y+63,332,6,Muted);Fill(x+16+.56f*332,y+61,.22f*332,10,Mint);
                Fill(x+14+stone.Mark*332,y+57,4,18,Gold);
            }else if(stone.phase==SkipPhase.Flight){
                int n=DrawStoneFlight();
                caption=n==0?"Watch the water":n==1?"1 skip":n+" skips";
            }else if(stone.phase==SkipPhase.Result){
                caption=(stone.count==0?"Splash":stone.count==1?"1 skip":stone.count+" skips")+
                    (BothBeaches?"  /  Both beaches done":newSkipBest?"  /  New best":"")+"  /  U retry";
            }else caption=best>=5?"U   Skip again    /    J   See both scores":"U   Line up a stone    /    Try for 5 skips";
            Text(caption,x+15,y+27,336,31,18,Milk,bold);
        }
        void CheckPondSkips(){
            for(int beach=1;beach<=2;beach++){
                var sand=beach==1?new Vector2(-179,-2922):new Vector2(-369,-3014);
                Require(town.OnSand(sand),"mapped sand "+beach);
                Require(FindSkipLine(sand,beach,out var dir,out int d),"water line "+beach);
                for(int i=0;i<=7;i++)
                    Require(data.controls.Pond(sand+dir*(d+SkipRange(i))),"dry splash "+beach+" / "+i);
            }
            var trial=new SkipRound();
            trial.TapStone();trial.Tick(.67f/.94f);trial.TapStone();
            Require(trial.phase==SkipPhase.Flight&&trial.count==7,"stone perfect timing");
            trial.TapStone();Require(!trial.Tick(.4f)&&trial.Tick(4)&&trial.phase==SkipPhase.Result,"stone flight");
            int a=KeepRecord(0,0,7),b=KeepRecord(a,1,5);
            Require(KeepRecord(b,0,1)==b&&RecordAt(b,0)==7&&RecordAt(b,1)==5,"beach records");
            trial.TapStone();trial.TapStone();
            Require(trial.count==0&&trial.Tick(2),"stone miss");
            trial.TapStone();trial.Tick(11);
            Require(trial.phase==SkipPhase.Idle,"stone timeout");
            Debug.Log("AMHERST skip timing, retry, timeout and records passed");
        }
        // Test only. Walk round the parked car in its true map-pin orientation.
        // Replay the exact cardinal steps of a short local flood fill through
        // Walk. The beach path beyond State Street keeps its surveyed bends.
        IEnumerator SkipApproach(Vector2 goal){
            const float dt=.1f;
            float stride=FootSpeed(false)*dt;
            const int pad=30;
            int dx=Mathf.RoundToInt((goal.x-player.x)/stride),dz=Mathf.RoundToInt((goal.y-player.y)/stride);
            Require(Mathf.Abs(dx)<140&&Mathf.Abs(dz)<140,"local beach approach bounds");
            int width=Mathf.Abs(dx)+2*pad+1,size=width*(Mathf.Abs(dz)+2*pad+1);
            int start=pad-Mathf.Min(0,dx)+(pad-Mathf.Min(0,dz))*width;
            var queue=new int[size];var parent=new int[size];var position=new Vector2[size];
            var offset=new[]{-width,1,-1,width};
            var yaw=new[]{0f,Mathf.PI*.5f,-Mathf.PI*.5f,Mathf.PI};
            int count=1,end=-1;
            parent[start]=-1;queue[0]=start;position[start]=player;
            for(int n=0;n<count;n++){
                int at=queue[n];
                if((position[at]-goal).sqrMagnitude<=.10f){end=at;break;}
                if(at<width||at>=size-width||at%width==0||at%width==width-1)continue;
                for(int k=0;k<4;k++){
                    int to=at+offset[k];if(parent[to]!=0)continue;
                    parent[to]=at+1;
                    var p=position[at]+WorldData.Direction(yaw[k]).normalized*stride;
                    if(InParkedCar(p)||BridgeBarrier(p,.24f)||town.Blocked(p,.24f)||GroveLedge(p))continue;
                    position[to]=p;queue[count++]=to;
                }
                if(n%256==255)yield return null;
            }
            Require(end>=0,"no walking route from "+player+" around car "+parked+" to "+goal);
            int steps=0;
            for(int at=end;at!=start;at=parent[at]-1)queue[steps++]=at;
            Debug.Log("AMHERST beach approach "+steps+" steps around "+parked+" at "+parkedHeading);
            for(int i=steps-1;i>=0;i--){
                var next=position[queue[i]];
                heading=WorldData.Heading(next-player);Walk(dt,1,0);yield return null;
                Require((next-player).sqrMagnitude<.0001f,"beach detour blocked at "+player+" to "+next);
            }
        }
        IEnumerator ThirdPersonSkip(){
            int before=skipRecords;
            yield return CastKey(Key.C);
            Require(!onFootView&&walker.gameObject.activeSelf,"third person stone camera");
            yield return CastKey(Key.U);
            for(int i=0;i<150&&PondAimTime<.5f;i++)yield return null;
            Require(PondAiming&&PondAimTime>=.5f,"third person windup");
            Require(SkipPoseProbe(out var back,out float readyWeight)&&readyWeight>.92f,"right hand windup");
            yield return Shot("skip-windup");
            // Score below the earlier five so this throw also tests retention.
            for(int i=0;i<60&&PondAimTime<.51f;i++)yield return null;
            yield return CastKey(Key.U);
            Require(stone.phase==SkipPhase.Flight&&stone.count>0&&stone.count<5,"third person cast");
            for(int i=0;i<90&&PondThrowTime<StoneRelease;i++)yield return null;
            Require(handLaunched&&PondThrowTime>=StoneRelease&&PondThrowTime<.19f,"stone left the wrist");
            Require(SkipPoseProbe(out var hand,out float releaseWeight)&&releaseWeight>.92f,"right hand release");
            float sweep=Vector3.Dot(hand-back,new Vector3(stoneDir.x,0,-stoneDir.y));
            Require(sweep>.35f,"forward wrist sweep "+sweep);
            Require(Vector3.Distance(hand,wristAtRelease)<.08f,"wrist sample gap");
            var origin=new Vector3(releaseFrom.x,castHeight,-releaseFrom.y);
            float gap=Vector3.Distance(hand,origin);
            Require(gap>.10f&&gap<.20f&&Vector3.Distance(StoneGrip(),origin)<.002f,"stone finger gap");
            Require(Mathf.Abs(releaseTime-PondThrowTime)<.001f,"stone release frame");
            Debug.Log($"AMHERST stone finger release wristGap={gap:F3} m screen={lens.WorldToScreenPoint(origin)}");
            yield return Shot("skip-throw");
            for(int i=0;i<120&&PondThrowTime<1.21f;i++)yield return null;
            Require(PondThrowTime>=1.21f&&!onFootView,"third person flight");
            yield return Shot("skip-follow");
            for(int j=0;j<400&&stone.phase==SkipPhase.Flight;j++)yield return null;
            Require(stone.phase==SkipPhase.Result&&skipRecords==before,"third person best retained");
            SkipPoseProbe(out _,out float rest);
            Require(rest<.001f&&gaze==0,"throw recovery");
            Debug.Log($"AMHERST third person stone passed sweep={sweep:F3} m weight={readyWeight:F3}/{releaseWeight:F3}/{rest:F3}");
            yield return CastKey(Key.C);
            Require(onFootView&&!walker.gameObject.activeSelf,"first person restored");
        }
        IEnumerator PondSkipTour(){
            Require(testing&&auditTarget==null,"pond gameplay needs a window for the HUD");
            Time.captureFramerate=60;
            mute=true;
            Jump(1);yield return Settle(8);
            yield return CastKey(Key.F);
            Require(walking,"pond car exit");
            yield return SkipApproach(new Vector2(-177,-2844));
            var path=new[]{new Vector2(-169,-2847),new Vector2(-167.8f,-2852),
                new Vector2(-167.7f,-2859.8f),new Vector2(-171.1f,-2869.8f),new Vector2(-179.7f,-2882.9f),
                new Vector2(-173.7f,-2890),new Vector2(-175,-2904),new Vector2(-179,-2911.6f),new Vector2(-179,-2922)};
            foreach(var p in path){
                for(int j=0;j<165&&(player-p).sqrMagnitude>.16f;j++){
                    var before=player;
                    heading=WorldData.Heading(p-player);Walk(.1f,1,0);yield return null;
                    if((player-before).sqrMagnitude<.0001f){yield return SkipApproach(p);break;}
                }
                Require((player-p).sqrMagnitude<=.17f,"pond skip path "+player+" to "+p);
            }
            heading=WorldData.Heading(new Vector2(-.43f,-.903f));yield return Settle(14);
            Require(shoreSide==1,"South Beach prompt");yield return Shot("skip-south");
            int chapterBefore=chapter,routeBefore=target,visitedBefore=visited,photosBefore=photos;
            yield return CastKey(Key.C);yield return CastKey(Key.U);
            Require(stone.phase==SkipPhase.Aim,"stone aiming");
            Require(onFootView&&!walker.gameObject.activeSelf,"first person stone camera");
            for(int i=0;i<400&&stone.time<.32f;i++)yield return null;
            Require(stone.phase==SkipPhase.Aim&&stone.time>=.32f,"stone aim clock");
            yield return Shot("skip-aim");
            for(int i=0;i<400&&stone.time<.615f;i++)yield return null;
            Require(stone.phase==SkipPhase.Aim&&stone.time>=.615f,"stone release clock");
            yield return CastKey(Key.U);
            Require(stone.phase==SkipPhase.Flight&&stone.count>=5,"stone release");
            for(int i=0;i<900&&stone.time<1.21f;i++)yield return null;
            Require(stone.phase==SkipPhase.Flight&&stone.time>=1.21f,"stone trajectory clock");
            yield return Shot("skip-flight");
            for(int j=0;j<900&&stone.phase==SkipPhase.Flight;j++)yield return null;
            Require(stone.phase==SkipPhase.Result&&RecordAt(skipRecords,0)>=5,"stone record");
            Require(chapterBefore==chapter&&target==routeBefore&&visited==visitedBefore&&photos==photosBefore,"stone changed journey");
            yield return Shot("skip-score");
            yield return CastKey(Key.J);yield return null;
            Require(page==2,"open journal");
            yield return Shot("skip-journal");
            castTaps.Add(Key.J);yield return null;castTaps.Remove(Key.J);
            Require(page==0,"close journal");
            yield return CastKey(Key.U);yield return CastKey(Key.U);
            Require(stone.phase==SkipPhase.Flight&&stone.count==0,"quick cast splash");
            for(int j=0;j<550&&stone.phase==SkipPhase.Flight;j++)yield return null;
            Require(stone.phase==SkipPhase.Result&&RecordAt(skipRecords,0)>=5,"stone best retained");
            yield return ThirdPersonSkip();
            Require(chapterBefore==chapter&&target==routeBefore&&visitedBefore==visited&&photosBefore==photos,"third person changed journey");
            Debug.Log("AMHERST pond skip tour passed at "+player+" south record "+RecordAt(skipRecords,0));
            // Exercise the second beach independently of the trail walk.
            // Keep the parked car at its original road stop and retain both scores.
            player=new Vector2(-369,-3014);
            floor=null;heading=bodyAngle=Mathf.PI*.5f;gaze=pitch=0;
            town.Stream(player,true);Pose(1);
            yield return Settle(25);
            Require(shoreSide==2&&!town.Blocked(player,.24f),"North Beach playable sand");
            yield return CastKey(Key.U);
            Require(stone.phase==SkipPhase.Aim,"North Beach timing");
            for(int i=0;i<100&&stone.time<.69f;i++)yield return null;
            yield return CastKey(Key.U);
            Require(stone.phase==SkipPhase.Flight&&stone.count>=5,"North Beach release");
            for(int j=0;j<400&&stone.phase==SkipPhase.Flight;j++)yield return null;
            Require(stone.phase==SkipPhase.Result&&RecordAt(skipRecords,1)>=5&&RecordAt(skipRecords,0)>=5,"both beach bests");
            yield return Shot("skip-north");
            yield return CastKey(Key.J);yield return null;
            Require(page==2&&BothBeaches,"journal beach completion");
            yield return Shot("skip-complete");
            Debug.Log("AMHERST both skips passed "+RecordAt(skipRecords,0)+" and "+RecordAt(skipRecords,1));
        }
    }
}
