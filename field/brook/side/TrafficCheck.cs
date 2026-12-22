using System.Collections;
using System.IO;
using UnityEngine;

namespace Amherst {
    public sealed partial class Homecoming {
        // -amherstTest -offscreenTour -lindenTraffic. Let the normal Update
        // run each car at 30 Hz. Read back Fleet's actual transform, including
        // the wheel distance used by the renderer. This is a motion test.
        IEnumerator LindenTraffic(){
            Require(testing&&auditTarget!=null&&page==0&&!testThrottle,"traffic check needs offline gameplay");
            var pine=data.roads[729];
            Vector2 corner=pine.points[1];
            Require(pine.name=="Pine Street"&&data.controls.direction[729]==0&&
                Vector2.Distance(corner,new Vector2(501.3f,-2562.2f))<.01f,"Pine Street survey changed");
            var east=(pine.points[2]-corner).normalized;
            float saved=Time.captureDeltaTime;
            try{
                Time.captureDeltaTime=1f/30;
                mute=true;clearDay=true;LightingPreset();Navigate(-1);
                Place(data.LanePoint(729,corner+east*17,-east),WorldData.Heading(-east));
                hood=true;Pose(1);
                yield return Settle(32);
                using(var log=new StreamWriter(Path.Combine(TestFolder,"linden-traffic.csv"))){
                    log.WriteLine("step,frame,x,z,step_m,yaw_delta_deg,side_m,wheel_m,velocity,station_error_m");
                    foreach(int step in new[]{1,-1}){
                        Vector2 incoming=(corner-pine.points[1-step]).normalized;
                        Vector2 outgoing=(pine.points[1+step]-corner).normalized;
                        float oldSnap=Vector2.Distance(data.LanePoint(729,corner,incoming),
                                                      data.LanePoint(729,corner,outgoing));
                        Require(oldSnap>.70f&&Vector2.Angle(incoming,outgoing)>29,"Pine Street bend lost");
                        ResetTraffic();nextTraffic=Time.time+20;
                        var car=new Neighbor{road=pine,step=step,to=1,type=1,color=5,
                            speed=8,position=corner-incoming*5.8f};
                        traffic.Add(car);
                        Vector2 previous=default,priorDir=default;
                        float roll=0,peak=0,turn=0,station=-5.8f,error=0;
                        float commanded=0,lastVelocity=0,peakMismatch=0,peakStep=0,lastMeasured=0;
                        for(int i=0;i<36;i++){
                            Vector2 axis=car.position;
                            Vector2 tangent=station<0?incoming:outgoing;
                            yield return null;
                            Require(traffic.Count==1&&town.passing.Count==1&&car.road==pine&&
                                Mathf.Abs(Time.deltaTime-1f/30)<.0001f,"traffic fixture lost");
                            var view=town.passing[0];
                            Vector2 pos=new Vector2(view.pose.m03,-view.pose.m23);
                            Vector2 dir=new Vector2(view.pose.m02,-view.pose.m22).normalized;
                            float side=Vector2.Dot(pos-axis,new Vector2(-tangent.y,tangent.x));
                            float advance=i==0?0:Vector2.Distance(previous,pos);
                            float yawChange=i==0?0:Vector2.Angle(priorDir,dir);
                            peak=Mathf.Max(peak,advance);turn=Mathf.Max(turn,yawChange);
                            roll+=advance;
                            // Fleet displays the pose before each advance. Compare each
                            // visible step with the preceding tick's speed. Check lane
                            // odometry and mapped axle registration separately.
                            if(i>0){
                                commanded+=lastVelocity/30;
                                float measured=advance*30;
                                peakMismatch=Mathf.Max(peakMismatch,Mathf.Abs(measured-lastVelocity));
                                if(i>1)peakStep=Mathf.Max(peakStep,Mathf.Abs(measured-lastMeasured));
                                lastMeasured=measured;
                            }
                            lastVelocity=car.speed;
                            Vector2 segment=car.to==1?incoming:outgoing;
                            station=Vector2.Dot(car.position-corner,segment);
                            float offAxis=Vector2.Distance(car.position,corner+segment*station);
                            float drift=Mathf.Max(offAxis,Mathf.Abs(commanded-roll));
                            error=Mathf.Max(error,drift);
                            log.WriteLine(System.FormattableString.Invariant($"{step},{i},{pos.x:F5},{pos.y:F5},{advance:F5},{yawChange:F4},{side:F4},{view.travel:F5},{car.speed:F4},{drift:F6}"));
                            Require(side>1.04f&&side<1.89f&&Mathf.Abs(roll-view.travel)<.001f&&
                                (i==0||Vector2.Dot(pos-previous,dir)>.16f),"lane or wheel discontinuity at Pine "+i);
                            previous=pos;priorDir=dir;
                        }
                        Require(car.to==1+step&&station>4&&peak<.46f&&turn<2.2f&&error<.009f,
                            $"Pine bend {step} peak {peak:F4} yaw {turn:F3} error {error:F4}");
                        Require(peakMismatch<.03f&&peakStep<.16f,
                            $"Pine lane arclength {step} mismatch={peakMismatch:F4} step={peakStep:F4}");
                        Debug.Log($"AMHERST Pine lane speed {step} mismatch={peakMismatch:F4}m/s step={peakStep:F4}m/s");
                        Debug.Log($"AMHERST Pine 729 step={step} rawLaneJump={oldSnap:F3}m maxStep={peak:F3}m maxYaw={turn:F2}deg stationError={error:F4}m");
                        // Separate capture so encoding cannot skip any measured frame.
                        ResetTraffic();nextTraffic=Time.time+20;
                        traffic.Add(new Neighbor{road=pine,step=step,to=1,type=1,color=5,
                            speed=8,position=corner-incoming*.48f});
                        yield return null;
                        yield return Shot(step>0?"linden-east":"linden-west");
                    }
                }
                Debug.Log("AMHERST Pine Street traffic passed in both directions");
                yield return EastmanQueue();
            }finally{
                ResetTraffic();Time.captureDeltaTime=saved;
            }
        }

        // Follow an ordinary car stopped on red at 66764005. Both cars
        // use the normal queue, stop-line logic, map and fleet submissions.
        IEnumerator EastmanQueue(){
            var node=data.controls.Get(WorldData.Cell(new Vector2(-54,-944)));
            var bar=node.bars.Find(b=>b.source==66764005&&b.forward.y<-.9f);
            Require(bar!=null&&bar.kind==3&&bar.road==2508,"Eastman signal registration");
            var road=data.roads[bar.road];
            Vector2 At(int to,float south){
                var a=road.points[to-1];var b=road.points[to];
                float t=(bar.point.y+south-a.y)/(b.y-a.y);
                Require(t>0&&t<1,"East Pleasant queue station");
                return Vector2.Lerp(a,b,t);
            }
            var view=At(6,26)+Vector2.left*3.4f;
            Place(view,WorldData.Heading(bar.point-view));hood=true;Pose(1);
            yield return Settle(24);
            ResetTraffic();nextTraffic=Time.time+30;
            var front=new Neighbor{road=road,step=1,to=7,position=At(7,3),type=1,color=5};
            var rear=new Neighbor{road=road,step=1,to=6,position=At(6,41.5f),type=2,color=3,speed=12};
            traffic.Add(rear);traffic.Add(front);
            float green=Mathf.Repeat(3-bar.group*4.71f+bar.phase*19,38);
            town.TickRoads(Mathf.Repeat(green+22-town.RoadTime,38));
            float peak=0,firstBrake=0,minGap=100,heldGap=0,departure=0;
            int stopped=0;
            Vector2 lastLead=default,lastRear=default;
            float signalMismatch=0;
            const int redTicks=210;
            using(var log=new StreamWriter(Path.Combine(TestFolder,"eastman-queue.csv"))){
                log.WriteLine("frame,aspect,front_to_line,rear_to_line,gap,front_mps,rear_mps,rear_decel,rear_brake");
                for(int i=0;i<redTicks+112;i++){
                    if(i==redTicks){
                        yield return Shot("eastman-queue");
                        town.TickRoads(Mathf.Repeat(green-town.RoadTime,38));
                    }
                    bool red=i<redTicks;
                    float last=rear.speed,leadSpeed=front.speed;
                    yield return null;
                    int aspect=bar.Aspect(town.RoadTime);
                    Require(aspect==(red?0:2)&&traffic.Count==2&&town.passing.Count==2&&
                        Mathf.Abs(Time.deltaTime-1f/30)<.0001f,"Eastman phase or fleet lost "+i);
                    var a=town.passing[0];var b=town.passing[1];
                    Require(a.type==front.type&&b.type==rear.type,"queue order");
                    Vector2 leader=new Vector2(a.pose.m03,-a.pose.m23),follower=new Vector2(b.pose.m03,-b.pose.m23);
                    // Include the OSM split to 2529. Two projected distances
                    // to the stripe alone cannot reveal a lateral jump.
                    if(i>0){
                        signalMismatch=Mathf.Max(signalMismatch,Mathf.Abs(30*Vector2.Distance(leader,lastLead)-leadSpeed));
                        signalMismatch=Mathf.Max(signalMismatch,Mathf.Abs(30*Vector2.Distance(follower,lastRear)-last));
                    }
                    lastLead=leader;lastRear=follower;
                    float nose=Vector2.Dot(bar.point-leader,bar.forward);
                    float tail=Vector2.Dot(bar.point-follower,bar.forward);
                    float gap=tail-nose,brake=30*(last-rear.speed);
                    log.WriteLine(System.FormattableString.Invariant($"{i},{aspect},{nose:F4},{tail:F4},{gap:F4},{front.speed:F4},{rear.speed:F4},{brake:F4},{(b.braking?1:0)}"));
                    minGap=Mathf.Min(minGap,gap);peak=Mathf.Max(peak,brake);
                    if(brake>.25f){
                        if(firstBrake==0)firstBrake=gap;
                        Require(b.braking,"missing brake lamps "+i);
                    }
                    if(red){
                        Require(nose>2.7f&&nose<3.2f&&front.speed==0&&a.braking,"front crossed red");
                        heldGap=gap;
                        if(rear.speed==0&&b.braking)stopped++;
                    }else departure=-tail;
                }
            }
            Require(firstBrake>29&&peak<4.3f&&minGap>7&&heldGap<7.6f&&stopped>=10&&
                front.road.id==2529&&departure>4&&rear.speed>7,
                $"Eastman queue brake={firstBrake:F2} peak={peak:F2} min={minGap:F2} held={heldGap:F2} stopped={stopped} released={departure:F2}");
            Require(signalMismatch<.03f,$"Eastman lane mismatch {signalMismatch:F4}m/s");
            Debug.Log($"AMHERST Eastman lane speed mismatch={signalMismatch:F4}m/s");
            Debug.Log($"AMHERST Eastman queue passed firstBrake={firstBrake:F2}m peak={peak:F2}m/s² gap={heldGap:F2}m green={departure:F2}m past stripe");
        }
    }
}
