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
        float castHeight,firstTouch;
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
        bool LineUpStone(int beach){
            var axis=beach==2?Vector2.right:new Vector2(-.43f,-.903f).normalized;
            for(int n=0;n<7;n++){
                var dir=WorldData.Direction(WorldData.Heading(axis)+((n+1)/2)*(n%2==0?1:-1)*.24f);
                for(int d=5;d<=9;d++){
                    if(!data.controls.Pond(player+dir*d)||data.controls.WaterDepth(player+dir*d)<1.1f)continue;
                    bool wet=true;
                    for(int i=1;i<=7;i++)if(!data.controls.Pond(player+dir*(d+SkipRange(i)))){wet=false;break;}
                    if(!wet)continue;
                    stoneDir=dir;firstTouch=d;throwFrom=player;
                    castHeight=data.Height(player)+town.WalkLift(player)+1.21f;
                    heading=WorldData.Heading(dir);gaze=0;pitch=onFootView?-.52f:.12f;
                    return true;
                }
            }
            return false;
        }
        void TickPondSkips(){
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
            Center("PUFFER’S POND     /     U on the sand     /     Skip 5 at both beaches       South "+RecordAt(skipRecords,0)+"       North "+RecordAt(skipRecords,1),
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
            int contacts=0;
            var across=new Vector2(-stoneDir.y,stoneDir.x);
            for(int i=0;i<=stone.count;i++){
                float age=t-SkipRound.Hit(i);
                if(age<0){
                    float start=i==0?0:SkipRound.Hit(i-1),span=SkipRound.Hit(i)-start;
                    float u=(t-start)/span;
                    float a=i==0?0:firstTouch+SkipRange(i-1);
                    float h=Mathf.Lerp(i==0?castHeight:PondY,PondY,u)+4.905f*span*span*u*(1-u);
                    var pos=throwFrom+stoneDir*Mathf.Lerp(a,firstTouch+SkipRange(i),u);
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
                bool both=RecordAt(skipRecords,0)>=5&&RecordAt(skipRecords,1)>=5;
                caption=(stone.count==0?"Splash":stone.count==1?"1 skip":stone.count+" skips")+
                    (both?"   /   Both beaches complete":newSkipBest?"   /   New best":"")+"   /   U retry";
            }else caption=best>=5?"U   Skip again    /    J   See both scores":"U   Line up a stone    /    Try for 5 skips";
            Text(caption,x+15,y+27,336,31,18,Milk,bold);
        }
        void CheckPondSkips(){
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
        IEnumerator PondSkipTour(){
            Require(testing&&auditTarget==null,"pond gameplay needs a window for the HUD");
            Time.captureFramerate=60;
            mute=true;
            Jump(1);yield return Settle(8);
            yield return CastKey(Key.F);
            Require(walking,"pond car exit");
            var path=new[]{new Vector2(-177,-2844),new Vector2(-169,-2847),new Vector2(-167.8f,-2852),
                new Vector2(-167.7f,-2859.8f),new Vector2(-171.1f,-2869.8f),new Vector2(-179.7f,-2882.9f),
                new Vector2(-173.7f,-2890),new Vector2(-175,-2904),new Vector2(-179,-2911.6f),new Vector2(-179,-2922)};
            foreach(var p in path){
                for(int j=0;j<165&&(player-p).sqrMagnitude>.16f;j++){
                    heading=WorldData.Heading(p-player);Walk(.1f,1,0);yield return null;
                }
                Require((player-p).sqrMagnitude<=.17f,"pond skip path "+player+" to "+p);
            }
            heading=WorldData.Heading(new Vector2(-.43f,-.903f));yield return Settle(14);
            Require(shoreSide==1,"South Beach prompt");yield return Shot("skip-south");
            int chapterBefore=chapter,routeBefore=target,visitedBefore=visited;
            yield return CastKey(Key.C);yield return CastKey(Key.U);
            Require(stone.phase==SkipPhase.Aim,"stone aiming");
            while(stone.time<.32f)yield return null;
            yield return Shot("skip-aim");
            while(stone.time<.615f)yield return null;
            yield return CastKey(Key.U);
            Require(stone.phase==SkipPhase.Flight&&stone.count>=5,"stone release");
            while(stone.time<1.21f)yield return null;
            yield return Shot("skip-flight");
            for(int j=0;j<900&&stone.phase==SkipPhase.Flight;j++)yield return null;
            Require(stone.phase==SkipPhase.Result&&RecordAt(skipRecords,0)>=5,"stone record");
            Require(chapterBefore==chapter&&target==routeBefore&&visited==visitedBefore,"stone changed journey");
            yield return Shot("skip-score");
            yield return CastKey(Key.J);yield return null;yield return Shot("skip-journal");yield return CastKey(Key.J);
            yield return CastKey(Key.U);yield return CastKey(Key.U);
            Require(stone.phase==SkipPhase.Flight&&stone.count==0,"quick cast splash");
            for(int j=0;j<550&&stone.phase==SkipPhase.Flight;j++)yield return null;
            Require(RecordAt(skipRecords,0)>=5,"stone best retained");
            Debug.Log("AMHERST pond skip tour passed at "+player+" south record "+RecordAt(skipRecords,0));
        }
    }
}
