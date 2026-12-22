using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using UnityEngine;
using static Amherst.WorldData;

namespace Amherst
{
    public sealed partial class Homecoming
    {
        readonly int[] tour={1,2,3,4,5,9,10,11,12,13,14,15,0};
        readonly string[] chapters={"A day at Puffer’s","School days","West on Route 9","Still waters","Home again"};
        readonly int[] ends={1,4,7,12,13};
        static readonly Vector2 Beach=new Vector2(-179,-2921);
        int chapter;
        int Act{get{for(int i=0;i<ends.Length;i++)if(chapter<ends[i])return i;return ends.Length;}}
        bool Near(int id,float meters)=>(Destination(id).position-player).sqrMagnitude<meters*meters;
        bool AtBeach=>Vector2.Distance(player,Beach)<10||town.OnSand(player);
        int SuggestedStop(){
            if(chapter<tour.Length&&!Near(tour[chapter],18))return tour[chapter];
            for(int i=0;i<data.stops.Length;i++)if((visited&(1<<i))==0)return i;
            return Near(0,20)?1:0;
        }
        string Objective(){
            if(chapter==0&&walking&&AtBeach)
                return onFootView?"C   Third person    /    P   Photo":"C   First person    /    P   Photo";
            if(chapter==0&&town.NearShore(player)=="North Beach")
                return walking?"Follow the path to the sand":"Stop and press F to step out";
            if(chapter==0&&Near(1,102)){
                if(!walking)return "Stop and press F to step out";
                return "Walk north to South Beach";
            }
            return chapter==tour.Length?"All five trips complete":"Visit "+data.stops[tour[chapter]].name;
        }
        void CompleteStep(){
            int before=Act;
            chapter++;
            if(chapter<tour.Length){
                Navigate(tour[chapter]);
                Tell((before!=Act?chapters[before]+" complete":"Next stop")+"    /    "+data.stops[target].name,5);
            }else{
                Navigate(-1);Tell("Home again    /    Five trips complete. Stay a while.",7);
            }
            Save();
        }
        void Discover(int id){
            if(id==PinId)return;
            visited|=1<<id;
            if(chapter>0&&chapter<tour.Length&&tour[chapter]==id)CompleteStep();
        }
        void Arrive(){
            if(target<0)return;
            int id=target;Navigate(-1);
            if(id==PinId&&Mathf.Abs(speed)<.1f)FaceFront(pin.name);
            if(id==PinId&&pin.name==HallName&&Mathf.Abs(speed)<.1f)FaceTownHall();
            if(id==PinId&&pin.name==Waterfall&&Mathf.Abs(speed)<.1f)FaceWaterfall();
            Tell(id==1&&chapter==0?"Puffer’s Pond    /    F to step out, then walk north to the beach":Destination(id).name+"    /    "+Destination(id).area,6);
            Discover(id);
        }
        void Track(){
            TickPondSkips();
            if(!cruise&&target>=0&&Near(target,12))Arrive();
            for(int i=0;i<data.stops.Length;i++){
                if(i==target||!Near(i,12))continue;
                if((visited&(1<<i))==0||(chapter>0&&chapter<tour.Length&&tour[chapter]==i))Discover(i);
            }
            if(cruise||target<0||Time.time<recheck)return;
            Navigate(target);
        }
        string PhotoFolder=>Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyPictures),"Amherst");
        IEnumerator Postcard(){
            cleanFrame=true;
            yield return new WaitForEndOfFrame();
            string dir=testing?TestFolder:PhotoFolder;
            bool taken=false;
            try{
                Directory.CreateDirectory(dir);
                var image=CaptureView();
                File.WriteAllBytes(Path.Combine(dir,DateTime.Now.ToString("yyyy-MM-dd_HH-mm-ss-fff")+".png"),image.EncodeToPNG());
                Destroy(image);taken=true;
            }catch(Exception e){Tell("Could not save postcard    /    "+e.Message,6);}
            cleanFrame=false;
            if(!taken)yield break;
            Tell("Postcard saved    /    Pictures → Amherst",4);
            for(int i=0;i<data.stops.Length;i++)if(Near(i,100)||i==1&&AtBeach)photos|=1<<i;
            if(chapter==0&&walking&&AtBeach){Discover(1);CompleteStep();}
            Save();
        }
    }
}
