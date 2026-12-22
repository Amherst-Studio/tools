"""Run from the game root. Read-only analytic Pine and native Eastman checks."""
import argparse,cmath,csv,hashlib,json,math
from pathlib import Path

control=Path("output/linden-release-traffic")
name,kind,p=json.loads(Path("src/map.json").read_bytes())["roads"][729][:3]
oneway,nlanes,limit,width=json.loads(Path("Unity/Assets/Resources/RoadRules.json").read_bytes())["profile"][729]
assert name=="Pine Street" and (kind,oneway,nlanes,limit)==(3,0,2,25)
assert p[:6]==[494.2,-2567.1,501.3,-2562.2,522.6,-2560.2]
points=[complex(*p[i:i+2]) for i in (0,2,4)]
assert width[:3]==[7.0104,6.7056,6.7056]
unit=lambda v:v/abs(v)
turn=lambda u,v:abs(math.degrees(cmath.phase(u/v)))
pair=lambda a:zip(a,a[1:])
def read(path,header,n):
    with path.open() as stream:
        reader=csv.reader(stream)
        assert next(reader)==header.split(),path
        data=[list(map(float,row)) for row in reader]
    assert len(data)==n and all(len(r)==len(header.split()) and all(map(math.isfinite,r)) for r in data)
    return data

def model(step,reach):
    # Closed form for a single isolated corner. Integrating the two
    # tangents over a symmetric window gives a quadratic displacement.
    middle=points[1]
    u=unit(middle-points[1-step])
    v=unit(points[1+step]-middle)
    axis=lambda t:middle+t*(u if t<0 else v)
    def width_at(pos):
        options=[]
        for j,(a,b) in enumerate(pair(points)):
            t=max(0,min(1,((pos-a)/(b-a)).real))
            options.append((abs(pos-(a+t*(b-a))),width[j]+t*(width[j+1]-width[j])))
        return min(options)[1]
    s=-5.8
    out=[]
    for i in range(36):
        direction=unit(axis(s+reach)-axis(s-reach))
        drift=(v-u)*max(0,reach-abs(s))**2/(4*reach)
        center=axis(s)+(unit(drift)*.32 if abs(drift)>.32 else drift)
        speed=min(8+.1*(i+1),limit*.44704)
        out.append((center+1j*direction*width_at(center)*.22,direction,speed))
        s+=speed/30
    return out

def metrics(centers,heads):
    moves=[b-a for a,b in pair(centers)]
    # Travel tangent is independent of the body heading. The signed
    # displacement across the midpoint normal exposes sideways jumps.
    tangent=max(turn(a,b) for a,b in pair(moves))
    side=max(abs((move/unit(u+v)).imag) for move,(u,v) in zip(moves,pair(heads)))
    dv=max(abs(abs(b)-abs(a))*30 for a,b in pair(moves))
    return tangent,side*1000,dv

def pine(folder,reach):
    path=folder/"linden-traffic.csv"
    if folder==control:
        assert hashlib.sha256(path.read_bytes()).hexdigest()=="9b1be28fbe2f3bc5af0f61d21c5ed0e64f210701075709396629470394349d86"
    log=(folder/"game.log").read_text()
    assert "AMHERST Pine Street traffic passed in both directions" in log and "AMHERST failed" not in log
    rows=read(path,"step frame x z step_m yaw_delta_deg side_m wheel_m velocity station_error_m",72)
    for step in [1,-1]:
        predicted,heads,speed=zip(*model(step,reach))
        path=[r for r in rows if r[0]==step]
        assert [r[1] for r in path]==list(range(36))
        positions=[complex(r[2],r[3]) for r in path]
        roll=0
        error=max(abs(a-b) for a,b in zip(positions,predicted))
        assert error<.002,("wrong path m",step,error)
        for i,(_,_,x,z,d,angle,side,wheel,vel,err) in enumerate(path):
            assert 0<=d<.46 and 0<=angle<2.2 and 1.04<side<1.89 and 0<=err<.009
            assert abs(vel-speed[i])<.001
            if i:
                delta=positions[i]-positions[i-1]
                assert delta.real*step>.16 and abs(d-abs(delta))<.0011
                assert abs(angle-turn(heads[i],heads[i-1]))<.05
                assert abs(d-abs(predicted[i]-predicted[i-1]))<.0008
                roll+=abs(delta)
            assert abs(roll-wheel)<.001
        fit=metrics(predicted,heads)
        actual=metrics(positions,heads)
        # CSV precision is 1 mm at this northing. Preserve wheel travel
        # precision for the speed discontinuity check rather than round twice.
        dv=max(abs(b[4]-a[4])*30 for a,b in pair(path[1:]))
        # Each render precedes the next axis step. Compare physical motion
        # to the previous command so a fast outside lane is visible in the
        # report even if side slip is low and wheel travel is consistent.
        mismatch=max(abs(b[4]*30-a[8]) for a,b in pair(path))
        ref=max(abs(abs(b-a)*30-v) for (a,b),v in zip(pair(predicted),speed))
        assert abs(mismatch-ref)<.025 and mismatch<1.95
        print(f"{folder.name} {step:+d} reach {reach:.1f} m, max error {1000*error:.2f} mm,"
              f" predicted/native peak tangent {fit[0]:.2f}/{actual[0]:.2f} deg,"
              f" lateral {fit[1]:.2f}/{actual[1]:.2f} mm, speed step {fit[2]:.3f}/{dv:.3f} m/s,"
              f" max speed mismatch {ref:.3f}/{mismatch:.3f} m/s")
        assert abs(dv-fit[2])<.025 and abs(actual[0]-fit[0])<.5
        if reach==3.2:
            assert actual[0]>14 and actual[1]>45,"lost sensitivity to previous jump"
        else:
            assert actual[0]<3.2 and fit[1]<4.5 and abs(actual[1]-fit[1])<1.2,"lateral movement discontinuity"
            assert dv<1.05,"wheel path acceleration spike"

def queue(folder):
    rows=read(folder/"eastman-queue.csv","frame aspect front_to_line rear_to_line gap front_mps rear_mps rear_decel rear_brake",322)
    assert "AMHERST Eastman queue passed" in (folder/"game.log").read_text()
    last,first,stopped=12,None,0
    for i,(frame,lamp,nose,tail,gap,a,b,brake,lit) in enumerate(rows):
        assert i==frame and lamp==(0 if i<210 else 2)
        assert abs(tail-nose-gap)<.0002 and a>=0 and b>=0 and lit in (0,1)
        assert abs(30*(last-b)-brake)<.0032
        if brake>.25:
            assert lit==1
            if first is None:first=gap
        if not lamp:
            assert 2.7<nose<3.2 and a==0
            stopped+=b==0 and lit==1
        last=b
    peak=max(r[7] for r in rows)
    assert first>29 and peak<4.3 and min(r[4] for r in rows)>7 and rows[209][4]<7.6
    assert stopped>=10 and tail<-4 and last>7
    print(f"Eastman first brake {first:.2f} m, peak {peak:.2f} m/s², hold {stopped} frames, departure {-tail:.2f} m")

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder",nargs="?",type=Path,default=Path("output/brook-release-traffic"))
    parser.add_argument("--control-only",action="store_true")
    args=parser.parse_args()
    pine(control,3.2)
    if not args.control_only:
        pine(args.folder,2.5)
        queue(args.folder)
