using UnityEngine;
using System.Collections.Generic;
using static Amherst.WorldData;

namespace Amherst
{
    public sealed partial class Homecoming
    {
        // Background traffic stays on long through streets and yields locally.
        class Neighbor {
            public int type,color;
            public float traveled;
            public Vector2 previousLane;
            public bool onLane;
            // Snapshot all lane poses before advancing any car in this tick.
            public Vector2 lane,forward;
            public Overpasses.Deck deck;
            public float startSpeed;
            // Previous lane pose at a confirmed same-street OSM split.
            public int joinTarget=-1;
            public Vector2 joinOffset,joinSlope;
            public Road road;
            public int to,step;
            public Vector2 position;
            public float speed;
            public readonly Streets.Driver driver=new Streets.Driver();
        }
        readonly List<Neighbor> traffic=new List<Neighbor>();
        float nextTraffic;
        void ResetTraffic(){
            traffic.Clear();town.passing.Clear();nextTraffic=0;
        }
        void SpawnTraffic(){
            if(traffic.Count>=6)return;
            Road road=null;int to=0;
            foreach(var tile in town.VisibleTiles())foreach(var id in tile.roadIds){
                var r=data.roads[id];
                if(r.type<2||r.points.Length<4||traffic.Exists(o=>o.road==r))continue;
                for(int j=1;j<r.points.Length-1;j++){
                    float d=(r.points[j]-player).sqrMagnitude;
                    if(d<10000||d>185*185)continue;
                    road=r;to=j;break;
                }
                if(road!=null)break;
            }
            if(road==null)return;
            int step=Vector2.Dot(road.points[to+1]-road.points[to-1],player-road.points[to])>0?1:-1;
            if(data.controls.direction[road.id]!=0)step=data.controls.direction[road.id];
            int seed=unchecked(road.id*8317+to*2381)&int.MaxValue;
            traffic.Add(new Neighbor{type=seed%6,color=(seed/23)%12,road=road,to=to+step,step=step,position=road.points[to],speed=8});
        }
        // OSM often splits a continuous road at each signal or change of
        // speed limit. Follow the best legal continuation at the shared node.
        bool ContinueRoad(Neighbor car,Vector2 incoming){
            Road best=null;int next=0,step=0;
            float score=.48f;
            foreach(var tile in town.VisibleTiles())foreach(int id in tile.roadIds){
                var r=data.roads[id];
                if(r==car.road||r.type<2)continue;
                for(int i=0;i<r.points.Length;i++){
                    if((r.points[i]-car.position).sqrMagnitude>.0025f)continue;
                    for(int s=-1;s<=1;s+=2){
                        if(i+s<0||i+s>=r.points.Length||data.controls.direction[id]==-s)continue;
                        var dir=(r.points[i+s]-r.points[i]).normalized;
                        float alignment=Vector2.Dot(incoming,dir);
                        if(alignment<.45f)continue;
                        float match=alignment+(r.name==car.road.name?.23f:0);
                        if(match<=score)continue;
                        best=r;score=match;step=s;next=i+s;
                    }
                }
            }
            if(best==null)return false;
            // Keep continuation selection unchanged. A small change in bearing
            // at a way boundary otherwise teleports the offset lane sideways.
            car.joinTarget=-1;
            Vector2 straight=best.points[next]-car.position;
            if(car.step!=0&&best.name==car.road.name&&straight.sqrMagnitude>64&&
               !WorldData.OnMain(best.id)&&!WorldData.OnMain(car.road.id)&&
               Vector2.Dot(incoming,straight.normalized)>.94f){
                Vector2 outgoing=straight.normalized;
                car.joinOffset=data.LanePoint(car.road.id,car.position,incoming)
                              -data.LanePoint(best.id,car.position,outgoing);
                car.joinSlope=incoming-outgoing;
                if(car.joinOffset.sqrMagnitude<.64f)car.joinTarget=next;
            }
            car.road=best;car.to=next;car.step=step;return true;
        }
        // Integrate a short length of the actual polyline on either side of
        // the axle. Work relative to the axle for precision far from the origin.
        // At the end of a way extend the last tangent, never guess a turn.
        // Keep the 29-degree Pine Street arc below the .32 m lane-offset
        // cap so the direction of travel remains continuous at the apex.
        const float TrafficReach=2.5f;
        static Vector2 TrafficProbe(Vector2[] points,Vector2 p,int target,int step,
                                    Vector2 tangent,ref Vector2 integral){
            Vector2 at=Vector2.zero;
            float left=TrafficReach;
            for(int i=target;i>=0&&i<points.Length&&left>0;i+=step){
                Vector2 delta=(points[i]-p)-at;
                float length=delta.magnitude;
                if(length<.0001f)continue;
                tangent=delta/length;
                float d=Mathf.Min(left,length);
                Vector2 next=at+tangent*d;
                integral+=(at+next)*(.5f*d);
                at=next;left-=d;
            }
            integral+=(at+tangent*(.5f*left))*left;
            return at+tangent*left;
        }
        const float JoinLength=5;
        Vector2 TrafficLane(Neighbor car,Vector2 p,int to,out Vector2 dir){
            Road road=car.road;
            int step=car.step;
            var points=road.points;
            int id=road.id,from=to-step;
            dir=(points[to]-p).normalized;
            // Keep the surveyed Main Street guide, including its turn bays.
            if(WorldData.OnMain(id)){
                var lane=data.LanePoint(id,p,dir);
                dir=(data.LanePoint(id,p+dir*.65f,dir)-data.LanePoint(id,p-dir*.65f,dir)).normalized;
                return lane;
            }
            if(from>=0&&from<points.Length&&step!=0&&
               ((points[to]-p).sqrMagnitude<TrafficReach*TrafficReach||
                (points[from]-p).sqrMagnitude<TrafficReach*TrafficReach)){
                // The derivative of the window average is the chord between
                // its ends. Use that same direction for the lane and body.
                Vector2 integral=Vector2.zero;
                var ahead=TrafficProbe(points,p,to,step,dir,ref integral);
                var behind=TrafficProbe(points,p,from,-step,-dir,ref integral);
                Vector2 chord=ahead-behind;
                if(chord.sqrMagnitude>1){
                    dir=chord.normalized;
                    p+=Vector2.ClampMagnitude(integral/(2*TrafficReach),.32f);
                }
            }
            var result=data.LanePoint(id,p,dir);
            if(to==car.joinTarget){
                float t=Vector2.Distance(p,points[from])/JoinLength;
                if(t<1){
                    // Cubic Hermite end correction with zero offset and
                    // slope when it rejoins the mapped straight.
                    float tail=1-t;
                    result+=tail*tail*((1+2*t)*car.joinOffset+(t*JoinLength)*car.joinSlope);
                    dir=(dir-(6*t*tail/JoinLength)*car.joinOffset+tail*(1-3*t)*car.joinSlope).normalized;
                }
            }
            return result;
        }
        // For the moving-average curve, slope at the midpoint is cos(a/2)
        // and the second derivative is sin(a/2)/reach. Apply the actual
        // right-lane offset to this radius. Brake before an inside bend
        // rather than demanding the outside lane's speed through it.
        float CornerLimit(Neighbor car,int node,float approach){
            var points=car.road.points;
            if(node<=0||node>=points.Length-1||approach>24)return float.PositiveInfinity;
            Vector2 a=(points[node]-points[node-car.step]).normalized;
            Vector2 b=(points[node+car.step]-points[node]).normalized;
            float sine=.5f*(a-b).magnitude;
            if(sine<.09f)return float.PositiveInfinity;
            float offset=data.RightLane(car.road.id,car.position,car.forward.x);
            float radius=TrafficReach*(1-sine*sine)/sine-Mathf.Sign(a.x*b.y-a.y*b.x)*offset;
            // 7.5 m/s² lateral ceiling, 3.4 m/s² braking on the approach.
            return Mathf.Sqrt(7.5f*Mathf.Max(1.5f,radius)+6.8f*Mathf.Max(0,approach));
        }
        float BendLimit(Neighbor car){
            if(WorldData.OnMain(car.road.id))return float.PositiveInfinity;
            var points=car.road.points;
            float limit=CornerLimit(car,car.to,Vector2.Distance(car.position,points[car.to])-TrafficReach);
            int from=car.to-car.step;
            if(from>=0&&from<points.Length&&(points[from]-car.position).sqrMagnitude<TrafficReach*TrafficReach)
                limit=Mathf.Min(limit,CornerLimit(car,from,0));
            return limit;
        }
        // The path of the axle on the lane is longer or shorter than the
        // road axis through a bend. Solve for centreline progress matching
        // one tick of wheel travel. Probe only this way, leaving continuation
        // and stop controls in their normal single-commit code paths.
        float LaneProgress(Neighbor car,Vector2 start,float meters){
            if(meters<.001f||WorldData.OnMain(car.road.id))return meters;
            var points=car.road.points;
            int from=car.to-car.step;
            float reach=TrafficReach+1.5f*meters;
            float behind=car.to==car.joinTarget?JoinLength:TrafficReach;
            if(from<0||from>=points.Length||((points[car.to]-car.position).sqrMagnitude>reach*reach&&
               (points[from]-car.position).sqrMagnitude>behind*behind))return meters;
            float guess=meters,best=meters,error=float.PositiveInfinity;
            for(int i=0;i<5;i++){
                int to=car.to;
                Vector2 p=car.position;
                float left=guess;
                while(true){
                    Vector2 delta=points[to]-p;
                    float length=delta.magnitude;
                    if(length>left){
                        p+=delta*(left/length);
                        break;
                    }
                    p=points[to];left-=length;to+=car.step;
                    if(to<0||to>=points.Length)return best;
                }
                Vector2 lane=TrafficLane(car,p,to,out _);
                float actual=Vector2.Distance(start,lane);
                float residual=Mathf.Abs(actual-meters);
                if(residual>=error||actual<.0001f)break;
                error=residual;best=guess;
                if(residual<.00015f)break;
                guess=Mathf.Clamp(guess*meters/actual,.65f*meters,1.5f*meters);
            }
            return best;
        }
        // Spend the entire step across short map segments. A node reached
        // halfway through a tick must not pin the vehicle there for a frame.
        bool AdvanceTraffic(Neighbor car,float meters,Vector2 incoming){
            while(true){
                var points=car.road.points;
                Vector2 end=points[car.to],delta=end-car.position;
                float length=delta.magnitude;
                if(length>meters){
                    car.position+=delta*(meters/length);
                    return true;
                }
                if(length>.0001f)incoming=delta/length;
                car.position=end;meters-=length;
                car.to+=car.step;
                if(car.to<0||car.to>=points.Length){
                    if(!ContinueRoad(car,incoming))return false;
                    if(meters>0&&car.to==car.joinTarget)
                        meters=LaneProgress(car,TrafficLane(car,car.position,car.to,out _),meters);
                }
                if(meters<=0)return true;
            }
        }
        // Solve v*t + v²/(2a) <= gap - standOff + u²/(2a) for following
        // speed v, given lead speed u. The 7.25 m centre spacing leaves
        // 2.19 m between the largest 5.06 m fleet envelopes at rest.
        static float QueueSpeed(float gap,float lead){
            const float standOff=7.25f,deceleration=3.4f,lag=.45f*deceleration;
            float headroom=lead*lead+2*deceleration*(gap-standOff);
            float speed=Mathf.Sqrt(lag*lag+Mathf.Max(0,headroom))-lag;
            // Settle once below walking pace instead of creeping forever.
            return speed<.05f?0:speed;
        }
        void UpdateTraffic(float dt){
            town.passing.Clear();
            if(Time.time>nextTraffic){SpawnTraffic();nextTraffic=Time.time+.75f;}
            for(int i=traffic.Count-1;i>=0;i--){
                var item=traffic[i];
                if(item.to<0||item.to>=item.road.points.Length){traffic.RemoveAt(i);continue;}
                item.lane=TrafficLane(item,item.position,item.to,out item.forward);
                if((item.lane-player).sqrMagnitude>245*245){traffic.RemoveAt(i);continue;}
                item.deck=data.spans.ForRoad(item.lane,item.road.id);
                item.startSpeed=item.speed;
            }
            for(int i=traffic.Count-1;i>=0;i--){
                var item=traffic[i];
                Vector2 lane=item.lane,dir=item.forward;
                var level=item.deck;
                bool wait=level==floor&&(lane-player).sqrMagnitude<9*9&&Vector2.Dot(player-lane,dir)>0&&Mathf.Abs(Vector2.Dot(player-lane,new Vector2(dir.y,-dir.x)))<1.85f;
                float following=float.PositiveInfinity;
                foreach(var other in traffic){
                    if(item==other||other.deck!=level)continue;
                    Vector2 delta=other.lane-lane;
                    // 12 m/s speed cap gives a 33.83 m queue braking horizon.
                    float gap=Vector2.Dot(delta,dir);
                    if(gap<=.01f||gap>36||Mathf.Abs(delta.x*dir.y-delta.y*dir.x)>=1.9f)continue;
                    float facing=Vector2.Dot(dir,other.forward);
                    if(facing<=.75f)continue;
                    float lead=other.startSpeed*facing;
                    following=Mathf.Min(following,QueueSpeed(gap,lead));
                    // Keep the existing emergency response for sudden cut-ins
                    // if normal braking cannot maintain body clearance.
                    if(gap<11&&item.speed*item.speed>lead*lead+14*Mathf.Max(0,gap-5.6f))wait=true;
                }
                float cap=item.driver.Limit(data.controls,lane,dir,item.speed,town.RoadTime,dt,
                    walking&&level==floor?(Vector2?)player:null);
                int mph=data.controls.Speed(item.road.id,lane,dir);
                float desired=wait?0:Mathf.Min(cap,mph>0?Mathf.Min(12,mph*.44704f):12);
                float pace=Mathf.Min(following,BendLimit(item));
                desired=Mathf.Min(desired,pace);
                bool braking=desired<item.speed-.31f||desired<.1f||pace<item.speed-.005f;
                item.speed=Mathf.MoveTowards(item.speed,desired,dt*(wait?16:desired<item.speed?7:3));
                // Wheel rotation follows the distance covered on the offset
                // lane, which differs from centreline travel around the bend.
                if(item.onLane)item.traveled+=Vector2.Distance(item.previousLane,lane);
                item.previousLane=lane;item.onLane=true;
                var vehicle=new Neighborhood.PassingCar{type=item.type,paint=item.color,travel=item.traveled,braking=braking,
                    pose=Matrix4x4.TRS(data.spans.Position(lane,level,.012f),data.spans.Rotation(lane,Heading(dir),level),Vector3.one)};
                if(!AdvanceTraffic(item,LaneProgress(item,lane,dt*item.speed),dir))continue;
                town.passing.Add(vehicle);
            }
        }
    }
}
