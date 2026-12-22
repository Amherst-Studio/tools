"""Verify 117144_905893 against the signed Ridgewalk package and TOA09 geometry.
Run from the project root with GIS Python -IB. Reads only, no generation.
"""
import argparse,json,math,struct,sys,zlib
from pathlib import Path
import numpy as np
import shapely as sh
from shapely.ops import substring
HERE=Path(__file__).resolve().parent
BASE=Path('.source-versions/ridgewalk-release-01')
sys.path.insert(0,str(BASE/'scripts/field/ridge'))
from guard63 import (require,same,read,sha,filehash,close,exact,tile,polygon,footprint,
                     projected_surface,projected_heights,tri_union,xz,S,R)
IDENTITY="117144_905893"
LOT="705.4"
ROOFS=Path("src/loop-roofs.json")
DRIVES=Path("src/loopfront.json")
FILES={S/"index.bin", S/"world.bin", R/"Cherry.bytes", R/"LoopPlants.json", R/"LoopPackets.bytes"}
PREFIX=13594
COUNT=263803
CELL="4,-8"
SURVEY_SHA="a849594ddff28ae092cd468c35c77b8edf7abb914182978547ba6773318d79ca"
OWNER_SHA="ea413d4a346a312c0c1bd7b82821895d754234e07f1131debd959f4566955ac8"
def packet(blob):
    same(len(blob[:76]),76,'Cherry header')
    same(struct.unpack_from('<I',blob)[0],9,'nine anchor positions')
    a=np.frombuffer(blob,offset=4,count=18,dtype='<f4').reshape(9,2).astype(float)
    return np.vstack([a,[681.45,-1073.5]]),tile(blob[76:])

def check_packets(anchors,mesh,data):
    # Use the actual geometric centroids. Distances must use double precision,
    # including the island position, or boundary triangles can change owners.
    pts=xz(mesh[0]).mean(axis=1)
    best=np.full(len(pts),np.inf)
    ids=np.zeros(len(pts),dtype=int)
    for j,pos in enumerate(anchors):
        gap=((pts-pos)**2).sum(axis=1)
        use=gap<best
        best[use]=gap[use]
        ids[use]=j
    joins=np.r_[0,np.flatnonzero(ids[1:]!=ids[:-1])+1,len(ids)]
    words=[0x3148434c,len(ids),10]
    counts=[]
    for j,pos in enumerate(anchors):
        mask=ids==j
        require(mask.any() and mask.sum()<len(ids)//2,'packet imbalance')
        require(np.max(np.linalg.norm(xz(mesh[0,mask])-pos,axis=2))<44,'packet outlier')
        counts.append(int(mask.sum()))
        active=ids[joins[:-1]]==j
        words.append(int(active.sum()))
        words.extend(np.column_stack([joins[:-1][active],np.diff(joins)[active]]).reshape(-1))
    same(data,np.asarray(words,dtype='<u4').tobytes(),'loop packet ownership, runs or order')
    return counts

def cell(root):
    i=read(root/S/'index.bin')
    pos,n,k=i[CELL]
    with (root/S/'world.bin').open('rb')as f:
        f.seek(pos);d=zlib.decompress(f.read(n))
    same(len(d),k,'cell length')
    h=4+int.from_bytes(d[:4],'little')
    return json.loads(d[4:h]),d[h:]

class Lot:
    def __init__(self,base):
        raw=HERE/'signed-survey.json'
        same(filehash(raw),SURVEY_SHA,'review registered survey')
        pkt=read(raw);r=pkt['survey']
        self.origin=np.array(pkt['origin']); self.yaw=pkt['yaw']; self.y=pkt['datum']
        a,b=math.cos(self.yaw),math.sin(self.yaw)
        self.rot=np.array([[a,-b],[b,a]])
        self.house=sh.Polygon(r["4571"]["xz"])
        self.deck=sh.Polygon(r["6009"]["xz"])
        self.walk=sh.Polygon(r["2427"]["xz"])
        self.path=sh.LineString(r["4285"]["xz"])
        self.wall=sh.LineString(r["1294"]["xz"])
        self.axis=float(self.local(self.path.coords[-1])[0])
        self.road=sh.Polygon(read(base/DRIVES)[LOT]["ring"])
        town=sh.Polygon(r["1078"]["xz"])
        self.patch=sh.Polygon(self.world([[1,0],[11,0],[11,6.2],[1,6.2]]))
        self.drive=self.road.difference(self.patch).union(town.intersection(self.patch))
        self.grade=projected_heights(base)
        # Preserve 42 mm of shared boundary at the apron seam.
        ring=self.local(r["2427"]["xz"]);ring[ring[:,0]>2.5,0]+=.042
        self.seam=sh.Polygon(self.world(ring))
    def world(self,uv):return np.asarray(uv)@self.rot.T+self.origin
    def local(self,pts):return (np.asarray(pts)-self.origin)@self.rot
    def zone(self,xz):return self.world(np.array(xz))
    def source(self,base,root):
        a,b=[read(r/ROOFS)for r in (base,root)]
        prior=a["homes"][6];new=b["homes"][6]
        same(prior['record'],IDENTITY,'catalog ID')
        for name in ('record','x','z','base','road','near','imagery'):
            same(prior[name],new[name],'4571 registration '+name)
        same(new["townStructure"],4571,'survey reference')
        close(new["yaw"],self.yaw,1e-7,'bearing')
        footprint(sh.Polygon(self.world(new['outline'])),self.house,.0001,'surveyed source outline')
        b["homes"][6]=prior
        same(a,b,'unrelated source property')
        a,b=[read(r/DRIVES)for r in (base,root)]
        d=b[LOT];same((d["id"],d['walk']['source']),(1078,[2427]),'drive or walk reference')
        close([d['u'],d['v'],d['width'],d['side']],[5.92,3.130272,4.90,0],.0001,'garage alignment')
        close(d['walk']['step'],self.world([self.axis,4.897]),.0005,'entry toe')
        for name,record,target in [('1078',d,self.drive),('2427',d['walk'],self.seam)]:
            footprint(sh.Polygon(record['ring']),target,.001,name+' source boundary')
            footprint(tri_union(np.asarray(record['triangles'])),target,.003,name+' source triangles')
        b[LOT]=a[LOT]
        same(a,b,'unrelated source drive')
    def cell(self,original,current):
        (m0,b0),(m1,b1)=original,current
        same(m0[0],m1[0],'cell models')
        same(m0[2:],m1[2:],'sign or road')
        same(b0,b1,'ground or unrelated world geometry')
        a,b=m0[1],m1[1]
        same((len(a),len(b)),(32,33),'cell contact count')
        same(a[2:],b[3:],'175 garage or another property contact')
        same(len(b[0][5]),18,'9-corner ring')
        close(b[0][4],self.yaw,.000001,'wall orientation')
        raw=np.asarray(b[0][5]).reshape(9,2)
        close(raw,sh.get_coordinates(self.house)[:-1],.0002,'4571 surveyed corners')
        house=polygon(b[0])
        footprint(house,self.house,.002,'4571 wall')
        rails=sorted(b[1:3],key=lambda p:self.local(p[:2])[0])
        for contact,s in zip(rails,(-1,1)):
            close(self.local(contact[:2]),[self.axis+s*.59,4.255],.001,'front railing')
            close(contact[2:5],[.138,1.010,self.yaw],.001,'front rail profile')
            require(not contact[5],'rail format')
        others=[polygon(q) for q in b[1:]]
        route=substring(self.path,.26,self.path.length-.28)
        clearance=min(g.distance(route)for g in [house,*others])
        require(clearance>=.24,'body blocked on 4285')
        require(house.intersection(self.path).length<.0003,'4285 enters house')
        require(house.intersection(self.walk).area<.001,'2427 enters house')
        require(house.intersection(self.drive).area<.001,'1078 enters house')
        require(house.intersection(self.deck).area<.002,'deck under wall')
        return round(clearance,4)

def catalog_lock(base,root,partial=False):
    for name,id in read(HERE/'ridge-pins.json').items():
        p=Path(name)
        same(filehash(base/p),id,'baseline '+name)
        if not root or p in FILES|{ROOFS,DRIVES,R/'YardSurface.bytes'}:continue
        if not partial or (root/p).is_file():same(filehash(root/p),id,'unrelated '+name)

def control(base,lot):
    a,m=packet((base/R/'Cherry.bytes').read_bytes())
    same(m.shape,(2,COUNT,3,3),'signed face count')
    same(sha(m[:,:PREFIX].tobytes()),OWNER_SHA,'historical owner ranges')
    close(a[0],lot.origin,.0001,'historical origin')
    check_packets(a,m,(base/R/'LoopPackets.bytes').read_bytes())
    walls=sh.union_all([polygon(p)for p in cell(base)[0][1][:2]])
    close(walls.intersection(lot.path).length,.9055,.001,'old path conflict')
    close(walls.intersection(lot.walk).area,2.2415,.001,'old walk conflict')
    same(np.where(m[1,:PREFIX,0,0]==-2)[0].tolist(),list(range(2588,2697)),'old 1078 span')
    same(np.where(m[1,:PREFIX,0,0]==-17)[0].tolist(),list(range(4577,4629)),'old 2427 span')
    return a,m

def changed(old,now):
    anchors,a=old;new,b=now
    exact(anchors,new,'Cherry anchors')
    end=b.shape[1]-(COUNT-PREFIX)
    require(0<end<len(b[0]),'owner length')
    exact(a[:,PREFIX:],b[:,end:],'other eight homes, curb, planting, 1294 or island changed')
    return b[:,:end]

def candidate(root):
    from subprocess import check_output
    reply=check_output(['node',str(HERE/'replay4571.mjs'),str(root)])
    header,mesh=reply.split(b'\n',1)
    p=json.loads(header)
    faces=tile(mesh)
    same(faces.shape[1],p['ranges'][-1],'owner length in generator')
    return p,faces

def plant_checks(lot,old,now,source):
    # The ordinary packing pass omits the last four authored shrubs here
    # because their original centres lie inside the drive/walk margin.
    same(list(now),list(old),'LoopPlants keys')
    for k in old:
        if k not in ('lots','plantings'):same(old[k],now[k],'unchanged '+k)
    a,b=old['plantings'],now['plantings']
    same(a[:3]+a[4:],b[:3]+b[4:],'other plantings')
    same(a[3][:1]+a[3][4:],b[3][:1]+b[3][4:],'plant 3 model/scale/yaw')
    start=lot.local([a[3][1],a[3][3]])
    x,y,z=b[3][1:4]
    close(lot.local([x,z]),start+[0,.46],1e-6,'plant 3 measured shift')
    close(y,lot.grade(x,z)-.075,.00001,'plant 3 ground')
    same(source['plants'][:4],b[:4],'front planting emission')
    car=[q for q in now['cars']if q[0]==46]
    same(len(car),1,'car 46')
    _,x,z,yaw=car[0]
    hull=polygon([x,z,1.72,4.72,yaw,[]])
    require(lot.drive.contains(hull) and hull.distance(lot.walk)>3,'car 46 driveway/entry')
    a,b=old['lots'],now['lots']
    same(list(a),list(b),'lot keys')
    record=read(Path('scripts/field/east/pins.json'))
    for k in a:
        if k not in record:same(a[k],b[k],'unchanged lot '+k)
    for key,n,m in [('floors',3,5),('rails',6,8),('stairs',1,1)]:
        A,B=a[key],b[key]
        same(A[n:],B[m:],'another deck '+key)
        same(len(record[key]),m,'6009 count '+key)
        same(B[:m],record[key],'6009 contacts '+key)
        same(B[:m],source['lots'][key],'6009 generator '+key)
        if key!='stairs':same([i for i,p in enumerate(B)if p[-1]==6009],list(range(m)),'6009 id '+key)
    return b['floors'][:5]

def deck_checks(lot,mesh,floors):
    for j,(x,z,w,d,a,y,ref)in enumerate(floors):
        same(ref,6009,'deck reference')
        box=polygon([x,z,2*w,2*d,a,[]])
        if j==0:footprint(box,lot.deck,.002,'6009 deck bounds')
        close(y,lot.y+.55-.16272797058478689*j,.0001,'6009 deck level')
        plane=mesh[np.max(abs(mesh[:,:,1]-y),axis=1)<.0001]
        require(len(plane)>0,'6009 missing stair or boards')
        cover=tri_union(xz(plane))
        ratio=cover.intersection(box).area/box.area
        require(ratio>(.999 if j else .96),'6009 support is absent')
        require(cover.difference(box).area<(.037 if j else .15),'6009 outside floor bounds')

def paving(lot,owner):
    rows=[]
    for slot,target,lift,n in [(-2,lot.drive,.026,117),(-17,lot.seam,.036,29)]:
        q=owner[0,owner[1,:,0,0]==slot]
        same(len(q),n,'surface facet count '+str(slot))
        surf=projected_surface(q,target,'surface '+str(slot),.001)
        rows.append(surf)
        rise=[y-lot.grade(x,z)for x,y,z in q.reshape(-1,3).astype(float)]
        close(rise,lift,.00005,'surface grade '+str(slot))
    drive,walk=rows
    require(lot.path.difference(walk.buffer(.001)).length<.001,'4285 path discontinuity')
    require(lot.walk.difference(walk).area<.001,'2427 uncovered')
    require(lot.house.intersection(walk).area<.001,'2427 crosses 4571')
    require(lot.house.intersection(drive).area<.001,'1078 crosses 4571')
    close(drive.intersection(walk).area,.0510652,.0004,'1078 joint')
    lip=sh.LineString(lot.world([[3.47,3.36],[8.37,3.36]]))
    require(drive.covers(lip),'1078 misses garage')
    steps=owner[0,owner[1,:,0,0]==-30]
    same(len(steps),8,'entry step count')
    lo,hi=lot.axis-.66,lot.axis+.66
    for v0,v1,y in [(4.657,4.897,.085),(4.417,4.657,.216),(4.177,4.417,.348),(3.7324042,4.177,.480)]:
        part=steps[np.max(abs(steps[:,:,1]-lot.y-y),axis=1)<.00005]
        same(len(part),2,'entry step level')
        box=sh.Polygon(lot.world([[lo,v0],[lo,v1],[hi,v1],[hi,v0]]))
        projected_surface(part,box,'entry step profile',.0003)
    return [round(q.area,5)for q in rows]

def roof(lot,owner):
    roof=owner[0,owner[1,:,0,0]==-10]
    same(len(roof),8,'four measured roof planes')
    for i,(L,R,T,B,V,Y,k0,k1)in enumerate([
         (-11.9076402,2.5442904,-5.6871956,3.9673884,-.84833911,8.6969006,.588758356,-.586558237),
         (2.2918754,9.8874143,-5.2795084,3.365272,-.8710672,5.25800664,.57477159,-.572973871)]):
        for j,(top,bottom,k)in enumerate([(T,V,k0),(V,B,k1)]):
            at=i*4+j*2
            q=roof[at:at+2]
            box=sh.Polygon(lot.world([[L,top],[L,bottom],[R,bottom],[R,top]]))
            projected_surface(q,box,'roof extent',.001)
            close(q[:,:,1],lot.y+Y+k*(lot.local(xz(q))[:,:,1]-V),.00008,'lidar slope')

def glazing(lot,shell,plan):
    # The pane perimeter is the outer clearance of the authored opening,
    # recessed 67 mm behind each of four wall orientations.
    panes=shell[0,shell[1,:,0,0]==-8]
    same(len(panes),56,'28 separate window sheets')
    smoked=shell[0,np.all(shell[1]==[1,1,0],axis=(1,2))]
    same(len(smoked),18,'door and eight garage lights')
    centers=[]
    for p in panes.reshape(-1,6,3):
        centers.append([*lot.local(xz(p)).mean(axis=0),p[:,1].mean()-lot.y])
    for o in plan['openings']:
        if o['type']!='window':continue
        target=[o['u']+.067*math.sin(o['a']),o['v']-.067*math.cos(o['a']),o['y']+o['h']/2]
        gap=np.linalg.norm(np.asarray(centers)-target,axis=1)
        same(int((gap<.0001).sum()),1,'missing or duplicate window '+str(target[:2]))

def gardens(old,owner,spans):
    shell,deck,fringe,weather,end=spans
    first=deck-11664
    require(first>shell,'front yard absent')
    exact(old[:,4679:6635],owner[:,first:first+1956],'unrelated border')
    # This kit refines just three transplanted plants along 2427.
    # Retain all 162 original edging faces and 72 stem faces. Check exact
    # colours against Ridgewalk, and their rigid placements against the
    # first verified fit before changing the leaf and flower geometry.
    rows=[]
    def kept(new,prior,n):
        q=owner[:,first+new:first+new+n]
        exact(q[1],old[1,prior:prior+n],'stone or stem palette')
        rows.append(q)
    for stop,oldEnd in [(2922,6917),(8394,7745),(9360,8027)]:
        kept(stop-54,oldEnd-54,54)
    for k in range(9):kept(2922+k*602,6917+k*86,8)
    same(sha(np.concatenate(rows,axis=1).tobytes()),
         '862bb4147095a27b071323de69f16fc3abf541225a3926fa6441fbaec7a37e22',
         'stone or stem placement')
    same(sha(owner[:,deck-2304:deck].tobytes()),
         '88be23fd982092c0532457cb90f678ec70928121d25f1ae77d86a7ad6827c899',
         'other foundation shrubs')
    exact(old[1,12187:12723],owner[1,fringe:weather],'grass blades')
    moved=np.flatnonzero(np.any(old[0,12187:12723]!=owner[0,fringe:weather],axis=(1,2)))+12187
    groups=[12243,12263,12271,12303,*range(12391,12515,4),12547,12559]
    same(moved.tolist(),[i+d for i in groups for d in range(4)],'changed grass clumps')
    for i in groups:
        j=i-12187+fringe
        delta=owner[0,j:j+4]-old[0,i:i+4]
        close(delta,delta[0,0],.00013,'deformed clump')
    exact(old[:,12723:13594],owner[:,weather:end],'edge repairs or autumn leaves')

def arguments():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--before',type=Path,default=BASE)
    q=p.add_mutually_exclusive_group()
    q.add_argument('--partial',type=Path)
    q.add_argument('--after',type=Path)
    q.add_argument('--baseline',action='store_true')
    return p.parse_args()

def audit(args):
    base=args.before
    root=None if args.baseline else args.partial or args.after or Path('.')
    lot=Lot(base)
    catalog_lock(base,root,bool(args.partial))
    old=control(base,lot)
    if root is None:
        print('Ridgewalk controls. Stable 263803 faces, 9 homes and all 10 packets. Reproduced previous 2.2415 m² entry overlap.')
        return
    src=Path('.') if args.partial else root
    lot.source(base,src)
    plan=read(src/'scripts/field/east/record.json')
    same(plan['record'],read(src/ROOFS)['homes'][6],'4571 missing registered source')
    same(plan['lot'],read(src/DRIVES)[LOT],'4571 missing registered drive')
    c0,c1=cell(base),cell(root)
    clear=lot.cell(c0,c1)
    current=packet((root/R/'Cherry.bytes').read_bytes())
    owner=changed(old,current)
    runs=(root/R/'LoopPackets.bytes').read_bytes()
    counts=check_packets(*current,runs)
    meta,fresh=candidate(src)
    exact(owner,fresh,'replay of 4571, deck or frontage')
    same(c1[0][1][:3],meta['solids'],'registered collision replay')
    a,b=[read(r/R/'LoopPlants.json') for r in [base,root]]
    floors=plant_checks(lot,a,b,meta)
    start,deck,end,_,_=meta['ranges']
    deck_checks(lot,owner[0,deck:end],floors)
    gardens(old[1],owner,meta['ranges'])
    require(np.isfinite(owner).all(),'nonfinite geometry')
    p=owner[0].astype(float)
    area=np.linalg.norm(np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0]),axis=1)
    require(np.all(area>1e-9),'degenerate geometry')
    drive,walk=paving(lot,owner)
    roof(lot,owner)
    glazing(lot,owner[:,:start],plan)
    print(f'East Cherry 4571. Validated {owner.shape[1]} owner faces and {COUNT-PREFIX} preserved, {sum(counts)} across 10 groups. Drive {drive} m², walk {walk} m², path clearance {clear} m. Four roof planes, 28 sash, 9 uncurtained lights, 4 entry treads and 6009 deck with 4 treads.')
    return lot,old,current,c0,c1,a,b,meta,owner,runs

if __name__=='__main__':audit(arguments())
