"""Run at the game root. Brook and Linden stay immutable controls.
No argument runs the NumPy trial. Supply a capture directory for native proof.
"""
from pathlib import Path
import hashlib, math, re, sys
sys.path.insert(0,"scripts/field/brook")
import motion as old

brook=Path("output/brook-release-traffic")
pinefile="linden-traffic.csv"
eastfile="eastman-queue.csv"
pf="step frame x z step_m yaw_delta_deg side_m wheel_m velocity station_error_m"
ef="frame aspect front_to_line rear_to_line gap front_mps rear_mps rear_decel rear_brake"

def controls():
    for file,digest in ((pinefile,"b3fc1af6a29091dc181af6dea5fe9a254567ceed1566951fc8a4cccba6e84f80"),
                        (eastfile,"f19df2da41f4156a4aead8d83f2379d1a79686dfb677b6a87af4c0117c1b455e")):
        assert hashlib.sha256((brook/file).read_bytes()).hexdigest()==digest
    old.pine(old.control,3.2)
    old.pine(brook,2.5)
    old.queue(brook)
    rows=old.read(brook/pinefile,pf,72)
    for step in (1,-1):
        curve=[r for r in rows if r[0]==step]
        assert max(abs(b[4]*30-a[8]) for a,b in old.pair(curve))>1.4
    east=old.read(brook/eastfile,ef,322)
    assert (east[316][2]-east[317][2])*30-east[316][5]>4.4

def pine(path,step):
    # Independent inverse of the single-corner convolution. Use the road
    # survey and bisection, not the runtime's incremental ratio correction.
    assert len(path)==36
    c=old.points[1]
    u=old.unit(c-old.points[1-step]);v=old.unit(old.points[1+step]-c)
    def axis(s):return c+s*(u if s<0 else v)
    def offset(p):
        # Only the west segment has a taper on this length of Pine.
        t=max(0,min(1,((p-c)/(old.points[0]-c)).real))
        return .22*(old.width[1]+t*(old.width[0]-old.width[1]))
    def lane(s):
        h=old.unit(axis(s+2.5)-axis(s-2.5))
        center=axis(s)+(v-u)*max(0,2.5-abs(s))**2/10
        return center+1j*h*offset(center),h
    s=-5.8;roll=commanded=0;velocity=8
    positions=[];heads=[]
    err=0
    sine=abs(u-v)/2
    for i,(sign,frame,x,z,d,angle,side,wheel,vel,drift) in enumerate(path):
        assert (sign,frame)==(step,i) and 1.04<side<1.89 and 0<=drift<.009
        assert 0<=d<.46 and 0<=angle<2.2
        p,h=lane(s);heads.append(h);positions.append(complex(x,z))
        err=max(err,abs(p-positions[-1]))
        assert err<.009,("lane reference mismatch",step,i,err)
        if i:
            diff=positions[-1]-positions[-2]
            assert abs(d-abs(diff))<.0011 and diff.real*step>.16
            roll+=abs(diff);commanded+=path[i-1][8]/30
            assert abs(angle-old.turn(heads[-2],h))<.09
        assert abs(roll-wheel)<.001 and abs(wheel-commanded)<.009
        radius=2.5*(1-sine**2)/sine+step*offset(axis(s))
        cap=min(11.176,math.sqrt(7.5*radius+6.8*max(0,-s-2.5))) if s<2.5 else 11.176
        velocity=max(velocity-7/30,min(velocity+.1,cap))
        assert abs(vel-velocity)<.015,("curve limit",i,velocity,vel)
        lo=s;hi=s+.8
        for _ in range(24):
            mid=(lo+hi)/2
            if abs(lane(mid)[0]-p)<vel/30:lo=mid
            else:hi=mid
        s=(lo+hi)/2
    tangent,lateral,_=old.metrics(positions,heads)
    mismatch=max(abs(30*b[4]-a[8]) for a,b in old.pair(path))
    stepV=max(abs(30*(b[4]-a[4])) for a,b in old.pair(path[1:]))
    assert s>4 and tangent<3.2 and lateral<5.7 and mismatch<.03 and stepV<.16
    print(f"Pine {step:+} lane error {1000*err:.2f} mm, maximum tangent {tangent:.3f} deg, lateral {lateral:.3f} mm, speed error {mismatch:.4f} m/s, speed step {stepV:.4f} m/s")
    return positions

def check(queries,east):
    a,b=(pine(queries(step),step) for step in (1,-1))
    assert 2.75<min(abs(q-r) for q in a for r in b)<3.35
    # Distances to the stripe are longitudinal projections. Bound any
    # excess and check through the same actual OSM way transition.
    excess=max(30*(a[2]-b[2])-a[5] for a,b in old.pair(east))
    assert excess<.04 and east[316][2]>-16.1 and east[317][2]<-16
    print(f"Eastman excess projected speed {excess:.4f} m/s, split held")
if __name__=="__main__":
    controls()
    if len(sys.argv)>1:
        folder=Path(sys.argv[1])
        log=(folder/"game.log").read_text()
        assert "AMHERST Pine Street traffic passed in both directions" in log and "AMHERST failed" not in log
        for k in ["Pine lane speed 1","Pine lane speed -1","Eastman lane speed"]:
            match=re.search(k+r" mismatch=([\d.]+)m/s",log)
            assert match and 0<=float(match[1])<.03
        old.queue(folder)
        rows=old.read(folder/pinefile,pf,72)
        check(lambda s:[r for r in rows if r[0]==s],old.read(folder/eastfile,ef,322))
        print("Native lane motion verified",folder)
    else:
        import replay
        print("Float32 rehearsal only")
        check(replay.pine,replay.eastman())
