using System.Collections.Generic;
using UnityEngine;
using static Amherst.WorldData;

namespace Amherst
{
    public sealed partial class Homecoming
    {
        Font normal,bold,script;
        Texture2D atlas,central,dot;
        Texture2D[] arrows=new Texture2D[72];
        GUIStyle label;
        float W,H,scale;
        static readonly Color Ink=new Color(.045f,.092f,.136f,.95f),Milk=new Color(1,.956f,.838f),Gold=new Color(1,.745f,.234f),
            Mint=new Color(.34f,.906f,.814f),Muted=new Color(.68f,.765f,.77f),Glass=new Color(.025f,.055f,.082f,.82f);
        void PrepareUI(){
            normal=Resources.Load<Font>("barlow600");bold=Resources.Load<Font>("barlow800");script=Resources.Load<Font>("yellowtail400");
            atlas=Resources.Load<Texture2D>("PioneerValley");central=Resources.Load<Texture2D>("Central");
            dot=Icon(false);for(int i=0;i<arrows.Length;i++)arrows[i]=Icon(true,i*5*Mathf.Deg2Rad);
        }
        static Texture2D Icon(bool pointer,float angle=0){
            var tex=new Texture2D(64,64,TextureFormat.RGBA32,false);
            for(int x=0;x<64;x++)for(int y=0;y<64;y++){
                float dx=Mathf.Abs((x-31.5f)*Mathf.Cos(angle)-(y-31.5f)*Mathf.Sin(angle));
                float v=(x-31.5f)*Mathf.Sin(angle)+(y-31.5f)*Mathf.Cos(angle)+31.5f;
                bool draw=pointer?dx<(63-v)*.432f&&v>14-dx*.46f:dx*dx+(y-31.5f)*(y-31.5f)<966;
                tex.SetPixel(x,y,draw?Color.white:Color.clear);
            }
            tex.Apply();return tex;
        }
        string DistanceText(float meters)=>meters<152?Mathf.RoundToInt(meters*3.28084f)+" ft":(meters/1609.344f).ToString(meters>16000?"0.0":"0.00")+" mi";
        static void Fill(float x,float y,float w,float h,Color c,Texture2D texture=null){
            GUI.color=c;GUI.DrawTexture(new Rect(x,y,w,h),texture!=null?texture:Texture2D.whiteTexture);GUI.color=Color.white;
        }
        static void Circle(Vector2 p,float r,Color c,Texture2D texture){Fill(p.x-r,p.y-r,r*2,r*2,c,texture);}
        void Text(string s,float x,float y,float w,float h,int size,Color color,Font font=null,TextAnchor align=TextAnchor.MiddleLeft,bool wrap=false){
            label.font=font??normal;label.fontSize=size;label.alignment=align;label.normal.textColor=color;label.wordWrap=wrap;
            GUI.Label(new Rect(x,y,w,h),s,label);
        }
        void Center(string s,float x,float y,float w,float h,int size,Color color,Font font=null)=>Text(s,x,y,w,h,size,color,font,TextAnchor.MiddleCenter);
        void Right(string s,float x,float y,float w,float h,int size,Color color,Font font=null)=>Text(s,x,y,w,h,size,color,font,TextAnchor.MiddleRight);
        bool Button(string s,Rect r,bool bright=false){
            bool hover=r.Contains(Event.current.mousePosition);
            Fill(r.x,r.y,r.width,r.height,hover?Milk:bright?Gold:new Color(.16f,.232f,.26f));
            Center(s,r.x,r.y,r.width,r.height,16,hover||bright?Ink:Milk,bold);
            return GUI.Button(r,GUIContent.none,GUIStyle.none);
        }
        void OnGUI(){
            if(auditTarget!=null)return;
            if(cleanFrame||normal==null||(testing&&Event.current.isMouse))return;
            if(label==null)label=new GUIStyle{clipping=TextClipping.Clip,padding=new RectOffset()};
            scale=Mathf.Min(Screen.width/1280f,Screen.height/720f);
            W=Screen.width/scale;H=Screen.height/scale;
            GUI.matrix=Matrix4x4.Scale(new Vector3(scale,scale,1));
            if(!ready){
                Fill(0,0,W,H,Ink);
                Center("Amherst",0,H*.5f-109,W,118,92,Gold,script);
                Center(status.ToUpperInvariant(),0,H*.5f+18,W,33,15,Milk,bold);
                Fill(W*.5f-100,H*.5f+70,200,3,Muted);Fill(W*.5f-100,H*.5f+70,200*Mathf.PingPong(Time.unscaledTime*.6f,1),3,Mint);
                return;
            }
            if(page==1)DrawMap();
            else if(page==2)Journal();
            else if(page==3)PauseMenu();
            else if(inspecting)InspectPanel();
            else Dashboard();
            if(showStats&&page==0)TimingPanel();
        }
        string StreetName(){
            string shore=town.NearShore(player);
            if(shore!=null)return shore;
            if(AtBeach)return "South Beach";
            if(street.distance<22&&!string.IsNullOrEmpty(street.name))return street.name;
            int nearest=0;
            for(int i=1;i<data.stops.Length;i++)if((player-data.stops[i].position).sqrMagnitude<(player-data.stops[nearest].position).sqrMagnitude)nearest=i;
            // The journal stop for the whole pond is on State Street.
            // Use a neutral label away from either actual beach.
            return nearest==1?"Puffer’s Pond":data.stops[nearest].area;
        }
        void Dashboard(){
            if(Event.current.type!=EventType.Repaint)return;
            var shade=new Color(.018f,.03f,.044f,.88f);
            Fill(26,23,280,59,shade);Fill(26,23,3,59,Gold);
            Text(Act<5?$"{Act+1:00}   /   "+chapters[Act].ToUpperInvariant():"FREE ROAM",42,26,256,22,12,Gold,bold);
            Text(Objective(),42,43,260,30,17,Milk,bold);
            if(!showStats){
                Right("Amherst",W-240,17,213,51,39,Ink,script);Right("Amherst",W-242,15,213,51,39,Milk,script);
            }
            var mini=new Rect(28,H-184,208,128);
            Fill(25,H-187,214,165,shade);
            Chart(mini,player,.405f,route,next,true);
            Center("N",208,H-183,24,20,12,Milk,bold);
            Text(StreetName(),36,H-55,194,28,16,Milk,bold);
            Text("© OpenStreetMap contributors  ·  ODbL",27,H-21,287,16,11,Milk);
            if(target>=0){
                var to=Destination(target);
                Fill(25,H-238,214,49,shade);
                Text(to.name,36,H-238,194,25,16,Milk,bold);
                Text(DistanceText(remaining),36,H-217,89,23,15,Gold,bold);
                Right(cruise?"G   TAKE OVER":"G   GUIDED RIDE",119,H-217,108,23,11,Mint,bold);
            }
            if(!walking){
                int speedTag=data.controls.Speed(street.id,player,WorldData.Direction(heading));
                if(speedTag>0&&street.distance<street.width+.7f){
                    Fill(W-192,H-100,43,54,Milk);Fill(W-190,H-98,39,50,Ink);Fill(W-189,H-97,37,48,Milk);
                    Center("SPEED",W-191,H-97,41,13,10,Ink,bold);
                    Center("LIMIT",W-191,H-87,41,13,10,Ink,bold);
                    Center(speedTag.ToString(),W-191,H-77,41,28,24,Ink,bold);
                }
                string mph=Mathf.RoundToInt(Mathf.Abs(speed)*2.23694f).ToString("00");
                Right(mph,W-173,H-112,98,78,57,Ink,bold);Right(mph,W-175,H-114,98,78,57,Milk,bold);
                Text("MPH",W-70,H-90,48,31,16,Gold,bold);
                Fill(W-144,H-45,115,3,Ink);Fill(W-144,H-45,115*Mathf.Clamp01(Mathf.Abs(speed)/38),3,Gold);
            }
            else WalkPrompt();
            DrawPondSkips();
            string hint=walking?"F   CAR     N   TRAVELER     TAB   INSPECT     C   VIEW     M   MAP":
                !cruise&&Mathf.Abs(speed)<.2f?"F   WALK     N   TRAVELER     B   CAR     K   PAINT     TAB   INSPECT     M   MAP":
                "F   WALK     C   VIEW     M   MAP     J   JOURNAL     ESC   MENU";
            Right(hint,W-593,H-34,565,22,12,Milk,bold);
            if(Time.unscaledTime<toastUntil){
                float width=Mathf.Clamp(9*toast.Length+46,285,646);
                Fill((W-width)/2,24,width,35,shade);Center(toast,0,23,W,36,15,Milk);
            }
            if(chapter==0&&walking&&Near(1,102)&&!AtBeach){
                var pt=lens.WorldToScreenPoint(data.World(Beach,2));
                if(pt.z>0){
                    var p=new Vector2(pt.x/scale,H-pt.y/scale);
                    Circle(p,8,Gold,dot);Fill(p.x-66,p.y-38,132,26,Ink);Center("South Beach",p.x-66,p.y-38,132,26,16,Milk);
                }
            }
        }
        void Line(Vector2 a,Vector2 b,float width,Color c){
            int n=Mathf.Max(1,Mathf.CeilToInt((b-a).magnitude/(width*.45f)));
            for(int i=0;i<=n;i++)Circle(Vector2.Lerp(a,b,(float)i/n),width*.55f,c,dot);
        }
        void Chart(Rect area,Vector2 center,float zoom,List<Vector2> path,int begin,bool small){
            GUI.BeginGroup(area);
            float w=area.width,h=area.height;
            var mid=new Vector2(w,h)*.5f;
            Vector2 Project(Vector2 p)=>mid+(p-center)*zoom;
            Vector2 min=center-mid/zoom,max=center+mid/zoom;
            bool detail=min.x>=-4608&&min.y>=-5184&&max.x<=5632&&max.y<=5056;
            var image=detail?central:atlas;
            Vector2 origin=detail?new Vector2(-4608,-5184):new Vector2(-10800,-9300);
            Vector2 size=detail?new Vector2(10240,10240):new Vector2(32768,23440);
            Fill(0,0,w,h,Ink);
            var topLeft=Project(origin);var bottomRight=Project(origin+size);
            GUI.DrawTexture(Rect.MinMaxRect(topLeft.x,topLeft.y,bottomRight.x,bottomRight.y),image);
            if(Event.current.type==EventType.Repaint){
                var a=Project(player);
                for(int i=begin;i<path.Count;i++){
                    var b=Project(path[i]);
                    if(Mathf.Min(a.x,b.x)<=w&&Mathf.Min(a.y,b.y)<=h&&Mathf.Max(a.x,b.x)>=0&&Mathf.Max(a.y,b.y)>=0)
                        Line(a,b,small?4:3,Gold);
                    a=b;
                }
                if(small&&walking)Circle(Project(parked),5,Milk,dot);
                if(small&&walking&&chapter==0)Circle(Project(Beach),6,Gold,dot);
            }
            for(int i=0;i<data.stops.Length;i++){
                var p=Project(data.stops[i].position);
                if(p.x<0||p.y<0||p.x>w||p.y>h)continue;
                bool chosen=i==(small?target:selection);
                float radius=small?5:chosen?16:11;
                Circle(p,radius+2,Ink,dot);Circle(p,radius,chosen?Gold:(visited&(1<<i))!=0?Mint:Milk,dot);
                if(!small){
                    Center((i+1).ToString(),p.x-15,p.y-14,30,28,13,Ink,bold);
                    if(GUI.Button(new Rect(p.x-12,p.y-12,24,24),GUIContent.none,GUIStyle.none))Select(i,false);
                }
            }
            if((small?target:selection)==PinId){
                Vector2 p=Project((small?pin:previewPin).position);
                Circle(p,9,Ink,dot);Circle(p,7,Gold,dot);
            }
            var mark=Project(player);
            if(mark.x>-12&&mark.x<w+12&&mark.y>-12&&mark.y<h+12){
                var arrow=arrows[Mathf.RoundToInt(Mathf.Repeat(heading*Mathf.Rad2Deg,360)/5)%arrows.Length];
                Circle(mark,14,Ink,arrow);Circle(mark,10,Mint,arrow);
            }
            GUI.EndGroup();
        }
    }
}
