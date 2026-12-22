"""Float32 calculation on recorded geometry. This never writes native logs."""
from pathlib import Path
import csv,json,numpy as np
v=lambda *args:np.array(args,dtype='f')
f=np.float32
norm=np.linalg.norm
unit=lambda x:x/norm(x)
J=lambda x:v(-x[1],x[0])
P=json.loads(Path("src/map.json").read_bytes())['roads']
rules=json.loads(Path("Unity/Assets/Resources/RoadRules.json").read_bytes())
class Route:
    def __init__(self,id,step=1):
        self.points=v(*P[id][2]).reshape(-1,2)
        self.width=v(*rules['profile'][id][3])
        self.step=step;self.join=None
    def offset(self,p):
        t=self.points[:-1];d=self.points[1:]-t
        g=np.clip(((p-t)*d).sum(1)/(d*d).sum(1),0,1)
        i=np.argmin(((p-t-g[:,None]*d)**2).sum(1))
        return min(f(1.77),f(.22)*(self.width[i]+g[i]*(self.width[i+1]-self.width[i])))
    def pose(self,k,p):
        def probe(i,s):
            at=v(0,0);a=v(0,0);left=f(2.5)
            tangent=unit(self.points[k]-p)*(s*self.step)
            while 0<=i<len(self.points) and left>0:
                delta=(self.points[i]-p)-at;length=norm(delta)
                if length>.0001:
                    tangent=delta/length
                    d=min(left,length);after=at+tangent*d
                    a+=(at+after)*(f(.5)*d);at=after;left-=d
                i+=s
            return at+tangent*left,a+(at+tangent*(f(.5)*left))*left
        a,b=probe(k,self.step);c,d=probe(k-self.step,-self.step)
        h=unit(a-c);drift=(b+d)/f(5)
        ctr=p+(unit(drift)*f(.32) if norm(drift)>.32 else drift)
        lane=ctr+J(h)*self.offset(ctr)
        if self.join and k==1:
            t=norm(p-self.points[0])/f(5)
            if t<1:
                offset,slope=self.join;tail=f(1)-t
                lane+=tail*tail*((1+2*t)*offset+(t*5)*slope)
                h=unit(h-(6*t*tail/5)*offset+tail*(1-3*t)*slope)
        return lane,h
    def bend(self,k,p):
        cap=12
        for i in [k,k-self.step]:
            approach=norm(self.points[i]-p)-f(2.5)
            if not 0<i<len(self.points)-1 or (i!=k and approach>0) or approach>24:continue
            a=unit(self.points[i]-self.points[i-self.step]);b=unit(self.points[i+self.step]-self.points[i])
            s=f(.5)*norm(a-b)
            if s>=.09:
                r=f(2.5)*(1-s*s)/s-np.sign(J(a)@b)*self.offset(p)
                cap=min(cap,np.sqrt(f(7.5)*max(f(1.5),r)+f(6.8)*max(f(0),approach)))
        return cap
    def advance(self,k,p,m):
        def walk(left):
            i=k;q=p
            while 0<=i<len(self.points):
                d=self.points[i]-q
                if norm(d)>left:return i,q+d*(left/norm(d))
                left-=norm(d);q=self.points[i];i+=self.step
            return i,q
        if m<.001 or (norm(self.points[k]-p)>2.5+1.5*m and norm(self.points[k-self.step]-p)>(5 if self.join and k==1 else 2.5)):return walk(m)
        start=self.pose(k,p)[0];err=float('inf');g=best=m
        for _ in range(5):
            i,q=walk(g)
            if not 0<=i<len(self.points):break
            delta=norm(self.pose(i,q)[0]-start)
            if abs(delta-m)>=err or delta<.0001:break
            best=g;err=abs(delta-m)
            if err<.00015:break
            g=f(np.clip(g*m/delta,.65*m,1.5*m))
        return walk(best)
def pine(step,hz=30):
    road=Route(729,step);c=road.points[1];k=1
    inp=unit(c-road.points[1-step]);out=unit(road.points[1+step]-c)
    p=c-inp*f(5.8);vel=f(8);roll=commanded=0;rows=[]
    for i in range(round(1.2*hz)):
        lane,d=road.pose(k,p);side=J(inp if k==1 else out)@(lane-p)
        travel=norm(lane-last) if i else 0
        angle=np.degrees(np.arccos(np.clip(h@d,-1,1))) if i else 0
        roll+=travel
        if i:commanded+=vel/hz
        target=min(11.176,road.bend(k,p))
        vel=f(np.clip(target,vel-7/hz,vel+3/hz))
        k,p=road.advance(k,p,f(vel/hz))
        drift=abs(commanded-roll)
        rows.append([step,i,*lane,travel,angle,side,roll,vel,drift])
        last=lane;h=d
    assert k==1+step and (p-c)@out>4
    return rows
def eastman():
    road=Route(2508);after=Route(2529)
    assert norm(road.points[-1]-after.points[0])<.001
    bar=next(b for b in rules['bars'] if b[8]==2508 and b[9]==66764005)
    center,h=v(*bar[:2]),v(*bar[2:4])
    def start(k,gap):
        a,b=road.points[k-1:k+1]
        return a+(b-a)*((center[1]+gap-a[1])/(b[1]-a[1]))
    front=road;k=7;j=6;p=start(k,3);q=start(j,41.5);v1=f(0);v2=f(12)
    result=[];err=[]
    for i in range(322):
        a,d=front.pose(k,p);b,g=road.pose(j,q)
        if i:
            err.append([abs(norm(a-last1)*30-v1),abs(norm(b-last2)*30-v2)])
        last1=a;last2=b
        nose=(center-a)@h;tail=(center-b)@h
        gap=(a-b)@g;lead=v1*(g@d)
        limit=f(12)
        if i<210:limit=min(limit,np.sqrt(7.4*max(0,tail-3.05)))
        if .01<gap<=36 and abs(J(g)@(a-b))<1.9 and g@d>.75:
            queue=np.sqrt(1.53**2+max(0,lead**2+6.8*(gap-7.25)))-1.53
            limit=min(limit,queue if queue>=.05 else 0)
        old=v2
        v1=f(np.clip(min(12,front.bend(k,p)) if i>=210 else 0,v1-7/30,v1+.1))
        v2=f(np.clip(min(limit,road.bend(j,q)),v2-7/30,v2+.1))
        result.append([i,0 if i<210 else 2,nose,tail,tail-nose,v1,v2,(old-v2)*30,int(limit<.1 or limit<old-.005)])
        if front is road and k==8 and norm(p-road.points[-1])<v1/30:
            end=road.points[-1];remain=f(v1/30-norm(p-end));incoming=unit(end-p)
            outgoing=unit(after.points[1]-end)
            after.join=J(incoming)*road.offset(end)-J(outgoing)*after.offset(end),incoming-outgoing
            front=after;k,p=after.advance(1,end,remain)
        else:k,p=front.advance(k,p,f(v1/30))
        j,q=road.advance(j,q,f(v2/30))
    assert front is after
    print('Eastman peak front and rear errors',np.max(err,axis=0),'seam',err[316])
    assert np.max(err)<.03
    return result

if __name__=='__main__':
    eastman()
    for fps in [30,60,120]:
        for step in (1,-1):
            path=pine(step,fps)
            slips=[b[4]*fps-a[8] for a,b in zip(path,path[1:])]
            print(f"{fps}Hz {step:+d} peak mismatch {max(map(abs,slips)):.5f} m/s, yaw {max(r[5] for r in path):.3f}, drift {max(r[-1] for r in path):.5f} m")
