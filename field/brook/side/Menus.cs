using UnityEngine;
using System.Collections.Generic;
using static Amherst.WorldData;

namespace Amherst
{
    public sealed partial class Homecoming
    {
        int selection;
        Vector2 mapCenter;
        float zoom,tripLength;
        List<Vector2> preview;
        void OpenMap(){
            page=1;CloseSearch();previewPin=pin;Select(target>=0?target:SuggestedStop(),true);
        }
        void Select(int id,bool fit){
            selection=id;preview=data.Route(player,id==PinId?previewPin:data.stops[id],floor);tripLength=Length(preview,player);
            if(!fit)return;
            var low=player;var high=player;
            foreach(var p in preview){low=Vector2.Min(low,p);high=Vector2.Max(high,p);}
            mapCenter=(low+high)*.5f;
            zoom=Mathf.Clamp(Mathf.Min(720/(high.x-low.x+580),450/(high.y-low.y+580)),.019f,.39f);
        }
        void DrawMap(){
            Fill(0,0,W,H,Ink);
            var region=new Rect(383,0,W-383,H);
            var e=Event.current;
            if(region.Contains(e.mousePosition)){
                if(e.type==EventType.MouseDown&&e.button==1){
                    previewPin=data.Pin(mapCenter+(e.mousePosition-region.center)/zoom,"Custom stop");
                    Select(PinId,false);CloseSearch();e.Use();
                }
                if(e.type==EventType.ScrollWheel){
                    float old=zoom;
                    zoom=Mathf.Clamp(zoom*Mathf.Pow(1.11f,-e.delta.y),.019f,1.25f);
                    mapCenter+=(e.mousePosition-region.center)*(1/old-1/zoom);e.Use();
                }
                if(e.type==EventType.MouseDrag){mapCenter-=e.delta/zoom;e.Use();}
                mapCenter.x=Mathf.Clamp(mapCenter.x,-10600,21200);mapCenter.y=Mathf.Clamp(mapCenter.y,-9200,13600);
            }
            Chart(region,mapCenter,zoom,preview,0,false);
            Fill(0,0,383,H,Ink);
            Text("Places",28,10,260,72,52,Gold,script);
            Right("M   CLOSE",230,34,123,25,14,Muted,bold);
            float step=(H-153)/16;
            for(int i=0;i<data.stops.Length&&query.Length==0;i++){
                var r=new Rect(18,114+step*i,347,step-2);
                bool chosen=selection==i;
                if(chosen||r.Contains(e.mousePosition))Fill(r.x,r.y,r.width,r.height,chosen?Gold:Glass);
                Text((i+1).ToString("00"),31,r.y,35,r.height,15,chosen?Ink:Muted,bold);
                Text(data.stops[i].name,73,r.y,260,r.height,19,chosen?Ink:Milk,chosen?bold:normal);
                if((visited&(1<<i))!=0)Circle(new Vector2(346,r.center.y),4,chosen?Ink:Mint,dot);
                if(GUI.Button(r,GUIContent.none,GUIStyle.none))Select(i,true);
            }
            SearchBox();
            Text("© OpenStreetMap contributors  ·  ODbL",28,H-39,345,30,13,Muted);
            if(Button("−",new Rect(W-131,22,44,42)))zoom=Mathf.Max(.019f,zoom/1.45f);
            if(Button("+",new Rect(W-79,22,44,42)))zoom=Mathf.Min(1.25f,zoom*1.45f);
            if(Button("FIT ROUTE",new Rect(W-267,22,128,42)))Select(selection,true);
            Fill(414,22,422,42,Glass);Center("Drag to pan    /    Scroll to zoom    /    Right-click to pin",414,22,422,42,16,Milk);
            var s=selection==PinId?previewPin:data.stops[selection];
            float left=414,top=H-166,width=W-left-32;
            Fill(left,top,width,136,Ink);
            Text(s.area.ToUpperInvariant()+"    /    "+DistanceText(tripLength),left+22,top+9,width-387,28,15,Mint,bold);
            Text(s.name,left+22,top+30,width-387,44,s.name.Length>31?21:29,Milk,bold);
            Text(s.note,left+22,top+70,width-393,57,17,Muted,normal,TextAnchor.MiddleLeft,true);
            if(Button("SET ROUTE",new Rect(W-380,top+20,154,43),true)){pin=previewPin;Navigate(selection);page=0;}
            if(Button("GO THERE",new Rect(W-215,top+20,160,43))){pin=previewPin;Jump(selection);Save();}
            if(Button("GUIDED RIDE",new Rect(W-380,top+73,325,42))){
                if(walking){player=parked;heading=parkedHeading;walking=false;town.Stream(player,true);}
                pin=previewPin;Navigate(selection);GuidedRide();page=0;
            }
        }
        static int Count(int mask){
            int n=0;for(;mask>0;mask>>=1)n+=mask&1;return n;
        }
        void Journal(){
            Fill(0,0,W,H,Glass);
            float left=(W-980)*.5f,top=(H-591)*.5f;
            Fill(left,top,980,591,Ink);
            Text("The long way home",left+40,top+12,590,78,54,Gold,script);
            Right("J    CLOSE",left+710,top+42,226,31,16,Muted,bold);
            Fill(left+40,top+100,896,1,Muted);
            Text("YOUR TRIPS",left+44,top+119,400,34,15,Mint,bold);
            for(int i=0;i<chapters.Length;i++){
                float y=top+161+62*i;
                if(Act==i)Fill(left+38,y,414,56,Gold);
                Text((i+1).ToString("00"),left+53,y,43,54,16,Act==i?Ink:Muted,bold);
                Text(chapters[i],left+108,y,249,54,23,Act==i?Ink:Milk,bold);
                Right(Act>i?"DONE":Act==i?"NOW":"",left+334,y,100,54,15,Act==i?Ink:Mint,bold);
            }
            Text("NEXT MEMORY",left+497,top+119,400,33,15,Mint,bold);
            Text(Objective(),left+497,top+157,420,65,26,Milk,bold,TextAnchor.MiddleLeft,true);
            string copy=chapter==0&&walking&&AtBeach?
                "Frame the pond and press P to keep a postcard. Skipping stones is optional. Your postcard unlocks School days.":
                chapter==0?"Head north to State Street. Park near the Puffer’s Pond sign. Walk to the water, then press P to keep a postcard.":chapter==tour.Length?
                "Try a photo tour. Take a picture within 100 m of every stop. Your postcards are in Pictures / Amherst.":data.stops[tour[chapter]].note;
            Text(copy,left+497,top+225,401,110,21,Muted,normal,TextAnchor.UpperLeft,true);
            if(Button("SHOW ON MAP",new Rect(left+497,top+355,402,48),true)){
                page=1;Select(chapter<tour.Length?tour[chapter]:SuggestedStop(),true);
            }
            if(Button("FREE ROAM",new Rect(left+497,top+416,402,48))){Navigate(-1);page=0;}
            Fill(left+40,top+491,896,1,Muted);
            DrawSkipJournal(left,top);
            Text($"{Count(visited)} / 16    PLACES VISITED       {Count(photos)} / 16    PLACES PHOTOGRAPHED",left+44,top+513,659,55,16,Milk,bold);
            if(Button("BACK TO TOWN",new Rect(left+695,top+516,203,45)))page=0;
        }
        void PauseMenu(){
            Fill(0,0,W,H,Glass);
            float left=(W-788)/2,top=(H-594)/2;
            Fill(left,top,788,594,Ink);
            Text("Amherst",left+42,top+8,440,95,65,Gold,script);
            Right("PAUSED   /   ESC TO RESUME",left+354,top+40,393,37,17,Muted,bold);
            var keys=new[]{"W A S D   /   ARROWS","SPACE   /   SHIFT","F   /   G","DRAG   /   Q E","M   /   J","P   /   C","R   /   T   /   Y","V   /   F3","TAB   /   N   /   B   /   K"};
            var labels=new[]{"Drive or walk","Brake or run","Get in or out / toggle guided ride","Look around / turn on foot","Map / journal","Save postcard / switch camera","Return to road / time / weather","Sound / performance display","Inspect / traveler / car / paint"};
            for(int i=0;i<keys.Length;i++){
                float y=top+101+i*41;
                Fill(left+42,y,705,1,new Color(.4f,.5f,.6f,.27f));
                Text(keys[i],left+45,y,288,41,17,Mint,bold);
                Text(labels[i],left+333,y,418,41,20,Milk);
            }
            if(Button("RESUME",new Rect(left+44,top+485,209,48),true))page=0;
            if(Button("JOURNAL",new Rect(left+270,top+485,235,48)))page=2;
            if(Button("SAVE AND QUIT",new Rect(left+522,top+485,223,48))){Save();Application.Quit();}
            Center("© OpenStreetMap contributors   /   ODbL     •     Elevation USGS 3DEP     •     Sky and materials Poly Haven",left+18,top+539,752,24,13,Muted);
            Center("People   Microsoft Rocketbox     •     Cars   vicent091036, Eric Chadwick and vinish.dev    /    CC BY 4.0",left+18,top+561,752,23,12,Muted);
        }
    }
}
