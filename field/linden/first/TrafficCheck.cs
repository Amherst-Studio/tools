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
                            station+=car.speed/30;
                            float drift=Vector2.Distance(car.position,corner+(station<0?incoming:outgoing)*station);
                            error=Mathf.Max(error,drift);
                            log.WriteLine(System.FormattableString.Invariant($"{step},{i},{pos.x:F5},{pos.y:F5},{advance:F5},{yawChange:F4},{side:F4},{view.travel:F5},{car.speed:F4},{drift:F6}"));
                            Require(side>1.04f&&side<1.89f&&Mathf.Abs(roll-view.travel)<.001f&&
                                (i==0||Vector2.Dot(pos-previous,dir)>.16f),"lane or wheel discontinuity at Pine "+i);
                            previous=pos;priorDir=dir;
                        }
                        Require(car.to==1+step&&station>4&&peak<.46f&&turn<2.2f&&error<.009f,
                            $"Pine bend {step} peak {peak:F4} yaw {turn:F3} error {error:F4}");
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
            }finally{
                ResetTraffic();Time.captureDeltaTime=saved;
            }
        }
    }
}
