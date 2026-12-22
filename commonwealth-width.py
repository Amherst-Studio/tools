"""Sample both sides of the town's paved edge. Treat flared junctions,
median noses, drive entrances and divided approaches separately."""
from amherst_2009 import *
import json,math
allroads=[r for r in json.loads(Path('src/map.json').read_bytes())['roads']if r[1]>=0]
way=json.loads(Path('src/road-survey.json').read_bytes())['wayIds']
area=s.union_all([g.buffer(0) for i,t,g in read('ROAD',(-1750,600,-1060,-450)) if t=='RD-PAV'])
routes=[];survey=[]
# Interior ranges for the ordinary through sections. Stop at the transition
# to the divided road on either end of each four-lane section.
for i in [2647,5190]:
    p=np.reshape(allroads[i][2],(-1,2))
    line=s.LineString(p)
    for station in range(12,int(line.length)-12,3):
        x,z=line.interpolate(station).coords[0]
        dx,dz=np.diff([line.interpolate(station+a).coords[0]for a in [-3,3]],axis=0)[0]
        length=math.hypot(dx,dz)
        a,b=-dz/length,dx/length
        cross=s.LineString([(x-a*19,z-b*19),(x+a*19,z+b*19)])
        for span in s.get_parts(area.intersection(cross)):
            if span.distance(s.Point(x,z))>.01:continue
            left=19-cross.project(s.Point(span.coords[0]))
            right=cross.project(s.Point(span.coords[-1]))-19
            if not 5.72<min(left,right) or max(left,right)>7.59:continue
            survey.append([i,station,*[round(v,3)for v in (x,z,left,right)]])
    probes=[(t,l+r)for k,t,_,_,l,r in survey if k==i]
    assert len(probes)>45
    def estimate(t):
        vals=[w for s,w in probes if abs(s-t)<28]
        if not vals:vals=[min(probes,key=lambda r:abs(t-r[0]))[1]]
        return round(float(np.median(vals)),3)
    run=[estimate(line.project(s.Point(q)))for q in p]
    print(i,len(probes),'normal sections',run)
    routes.append([i,way[i],run])
# The adjoining short ribbons end on flares. Continue the normal width
# instead of taking a section through an intersection or a hatched median.
for i,start,end in [(728,13.68,routes[1][2][0]),(3483,routes[1][2][-1],13.3),(5061,13.3,13.3)]:
    p=np.reshape(allroads[i][2],(-1,2))
    routes.append([i,way[i],np.round(np.linspace(start,end,len(p)),3).tolist()])
out=Path('src/commonwealth.json')
out.write_text(json.dumps(dict(routes=routes,samples=survey),separators=(',',':')))
