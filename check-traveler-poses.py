from pathlib import Path
import struct, numpy as np, re, json
folder=Path("Unity/Assets/Resources/Afterhours/People")
def frames(i):
    with (folder/f'poses{i}.bytes').open("rb") as f:
        count=struct.unpack("<i",f.read(4))[0]
        names=[f.read(f.read(1)[0]).decode() for _ in range(count)]
        assert len(set(names))==count
        clips={}
        for clip in ('idle','walk','run','sit'):
            n,duration=struct.unpack("<if",f.read(8))
            assert abs(n-(10 if clip=='sit' else 30)*duration)<.51
            p=np.frombuffer(f.read(28*count*n),'<f4').reshape(n,count,7)
            assert np.isfinite(p).all()
            assert np.max(np.abs(np.linalg.norm(p[:,:,3:],axis=2)-1))<1e-4
            clips[clip]=(duration,p)
        assert not f.read()
    return names,clips
def vector3(s,field):
    m=re.search(field+r': \{x: ([^,]+), y: ([^,]+), z: ([^}]+)\}',s)
    return np.array([float(x) for x in m.groups()])
def rig(i,names):
    prefab=(folder/f'Traveler{i}.prefab').read_text()
    transforms={}; objs={}
    for block in prefab.split('--- !u!')[1:]:
        tag,gid=block.splitlines()[0].split()
        if tag=='1':
            objs[int(gid[1:])]=re.search(r'  m_Name: (.*)',block).group(1)
        if tag=='4':
            g=int(re.search(r'm_GameObject: \{fileID: (-?\d+)\}',block)[1])
            parent=int(re.search(r'm_Father: \{fileID: (-?\d+)\}',block)[1])
            transforms[int(gid[1:])]=(g,parent,vector3(block,'m_LocalScale'))
    lookup={p:objs[x[0]] for p,x in transforms.items()}
    byname={lookup[k]:v for k,v in transforms.items()}
    ids=[];scale=[]
    for i,n in enumerate(names):
        g,parent,s=byname[n];scale.append(s)
        target=lookup[parent]
        if target not in names:
            assert n=='Bip01' and 'Traveler' in target,target
            ids.append(-1)
        else:
            assert names.index(target)<i
            ids.append(names.index(target))
    return ids,np.array(scale)
def solve(p,parents,scale):
    x,y,z,w=p[:,:,3:].transpose(2,0,1)
    mat=np.stack([1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),
        2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),
        2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)],axis=2)
    mat=mat.reshape(*x.shape,3,3)*scale[None,:,None,:]
    loc=p[:,:,:3].copy()
    for i,par in enumerate(parents):
        if par==-1:continue
        loc[:,i]=loc[:,par]+np.einsum('ijk,ik->ij',mat[:,par],loc[:,i])
        mat[:,i]=mat[:,par]@mat[:,i]
    return loc
stats=[]
for i in range(3):
    names,clips=frames(i)
    ids,scale=rig(i,names)
    for key,(duration,poses) in clips.items():
        xyz=solve(poses,ids,scale)
        select=lambda b:xyz[:,names.index("Bip01 "+b)]
        def extent(b):
            loc=select(b)
            return [[round(float(n),4) for n in a] for a in [loc.min(axis=0),loc.max(axis=0)]]
        pelvis=select('Pelvis')
        err=float(np.max(np.linalg.norm(pelvis[:,[0,2]],axis=1)))
        foot=np.minimum(select('L Toe0')[:,1],select('R Toe0')[:,1])
        stats.append(dict(id=i,name=key,frames=len(poses),duration=duration,bones=len(names),root_drift=round(err,3),
            hip=extent('Pelvis'),head=extent('Head'),left_hand=extent('L Hand'),right_hand=extent('R Hand'),left_foot=extent('L Foot'),right_foot=extent('R Foot'),
            min_toe_height=round(float(foot.min()),4),max_toe_height=round(float(foot.max()),4)))
        print(i,key,len(poses),len(names),'drift',round(err,3),'hip',extent('Pelvis'),'L wrist',extent('L Hand'))
        assert err<.23
        if key=='sit':assert np.abs(pelvis[:,1]).max()<.002
        else:assert np.max(select('Head')[:,1])>1.32 and np.min(select('Head')[:,1])<1.76
Path('output/afterhours-study/measurements.json').write_text(json.dumps(stats,indent=2)+'\n')
